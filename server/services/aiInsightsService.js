import AIInsight from '../models/AIInsight.js';
import mongoose from 'mongoose';
import DailyTask from '../models/DailyTask.js';
import GameProgress from '../models/GameProgress.js';
import GameSession from '../models/GameSession.js';
import Patient from '../models/Patient.js';
import { COGNITIVE_GAMES } from '../constants/games.js';
import { getInsightCopy, getLocalizedGame, supportedInsightLanguages } from './aiInsightCopy.js';
import { getAIProviderConfig, requestStructuredAI } from './aiProvider.js';
import {
  aggregateAIData,
  buildAIInput,
  buildFallbackOutput,
  buildPatientQueries,
  buildStructuredOutputSchema,
  getPeriodRange,
  makeCacheKey,
  validateAIOutput
} from './aiInsightsAnalytics.js';

const PROMPT_VERSION = 'yaadra-insights-v2';
const generationInFlight = new Map();

function reportTypeToArtifactType(type) {
  if (type === 'weekly') return 'weekly_report';
  if (type === 'monthly') return 'monthly_report';
  if (type === 'custom') return 'custom_report';
  if (['analysis', 'recommendations', 'weekly_report', 'monthly_report', 'custom_report'].includes(type)) return type;
  throw new Error('Choose analysis, recommendations, weekly, monthly, or custom.');
}

function createSystemInstructions(language) {
  const languageNames = { English: 'English', Hindi: 'Hindi', Assamese: 'Assamese' };
  return [
    'You are the YAADRA activity insight writer. You summarize game activity for caregivers, never diagnose or assess a medical condition.',
    'Use only the supplied computed metrics and fact IDs. Do not calculate or change official scores. Do not infer missing fields, patient preferences, reasons for errors, abandonment, hints, or response-level mistakes.',
    'Return plain, supportive language with no numeric claims; YAADRA displays verified numbers separately. Do not label a patient or their cognition as improving, deteriorating, declining, worsening, or regressing.',
    'Every observation and recommendation must cite one exact supplied evidenceId. Do not invent games, game IDs, scores, trends, or activity names.',
    'Recommendations may only refer to game IDs in availableGames. Never change difficulty; suggest keeping current caregiver-selected difficulty or asking the caregiver to review it.',
    'If the data is sparse, state that there is not enough recorded activity for a conclusion.',
    `Write every user-facing text field in ${languageNames[language] || 'English'}. Keep game IDs and evidence IDs unchanged.`
  ].join(' ');
}

function addLocalRoutineSuggestion(recommendations, metrics, facts, language) {
  const copy = getInsightCopy(language);
  const pending = metrics.routineSummary.activities.find((activity) => !activity.completed);
  if (!pending || recommendations.some((item) => item.targetType === 'routine' && item.targetId === pending.id)) return recommendations;
  const fact = facts.find((item) => item.id === 'routine_pending');
  if (!fact) return recommendations;
  return [...recommendations, {
    targetType: 'routine',
    targetId: pending.id,
    targetName: pending.title,
    recommendationType: 'daily_activity',
    reason: fact.statement,
    action: copy.routineAction({ title: pending.title }),
    evidenceIds: [fact.id],
    supportingData: [fact.statement],
    source: 'data',
    status: 'pending'
  }];
}

function normalizeLegacyProviderCopy(insight) {
  if (insight?.fallbackReason && /openai/i.test(insight.fallbackReason)) {
    insight.fallbackReason = getInsightCopy(insight.language).providerUnavailable;
  }
  return insight;
}

async function gatherPatientData(patientId, reportType, request, language) {
  const patient = await Patient.findById(patientId).select('_id name').lean();
  if (!patient) throw Object.assign(new Error('Patient record not found.'), { status: 404 });
  const { start, end } = getPeriodRange(reportType, request);
  const query = buildPatientQueries(patientId, start, end);
  const [sessions, allRecentSessions, progress, tasks] = await Promise.all([
    GameSession.find(query.sessions).sort({ playedAt: 1 }).lean(),
    GameSession.aggregate([
      { $match: { patientId: new mongoose.Types.ObjectId(patientId), playedAt: query.allRecentSessions.playedAt } },
      { $sort: { playedAt: -1 } },
      { $group: { _id: '$gameId', latestSession: { $first: '$$ROOT' } } },
      { $replaceRoot: { newRoot: '$latestSession' } }
    ]),
    GameProgress.find(query.gameProgress).lean(),
    DailyTask.find(query.routines).sort({ createdAt: -1 }).lean()
  ]);
  const localizedGames = COGNITIVE_GAMES.map((game) => getLocalizedGame(game, language));
  const aggregate = aggregateAIData({ patientId, sessions, allRecentSessions, progress, tasks, games: COGNITIVE_GAMES, start, end, language });
  return { start, end, sessions, localizedGames, ...aggregate };
}

function convertFallbackOutput(metrics, facts, providerError = null, language = 'English') {
  const copy = getInsightCopy(language);
  const providerConfig = getAIProviderConfig();
  const fallback = buildFallbackOutput(metrics, facts, COGNITIVE_GAMES, language);
  let providerMessage = copy.providerUnavailable;
  if (providerError?.statusCode === 429) {
    providerMessage = copy.credits;
  } else if (providerError?.statusCode === 401 || providerError?.code === 'invalid_api_key') {
    providerMessage = copy.unauthorized;
  } else if (providerError?.statusCode === 403) {
    providerMessage = copy.forbidden;
  } else if (providerError?.statusCode === 404) {
    providerMessage = copy.modelMissing;
  } else if (Number.isInteger(providerError?.statusCode)) {
    providerMessage = copy.httpFailure({ status: providerError.statusCode });
  }
  return {
    summary: fallback.summary,
    observations: fallback.observations,
    recommendations: fallback.recommendations,
    modelVersion: fallback.modelVersion,
    provider: fallback.provider,
    generationMode: fallback.generationMode,
    fallbackReason: !metrics.totalSessions
      ? copy.noDataReason
      : providerConfig.configured
        ? providerMessage
        : copy.noKeyReason
  };
}

async function buildInsight({ patientId, type, request = {}, force = false, language = 'English' }) {
  const reportType = reportTypeToArtifactType(type);
  const safeLanguage = supportedInsightLanguages.includes(language) ? language : 'English';
  const providerConfig = getAIProviderConfig();
  const { start, end, sessions, localizedGames, metrics, facts, sourceSessionIds, sourceRoutineIds, sourceVersion } = await gatherPatientData(patientId, reportType, request, safeLanguage);
  const configuredModel = providerConfig.configured ? providerConfig.model : 'data-template-v1';
  const modelVersion = `${configuredModel}:${PROMPT_VERSION}`;
  const cacheKey = makeCacheKey({ patientId, reportType, start, end, sourceVersion, modelVersion, language: safeLanguage });

  if (generationInFlight.has(cacheKey)) return generationInFlight.get(cacheKey);
  const promise = (async () => {
    let existing = await AIInsight.findOne({ cacheKey });
    if (existing?.generationStatus === 'ready' && !(force && existing.generationMode === 'data_fallback' && providerConfig.configured)) {
      return existing;
    }
    if (existing?.generationStatus === 'generating') {
      const age = Date.now() - new Date(existing.updatedAt).getTime();
      if (age < 60000) throw Object.assign(new Error('This report is already being generated. Please wait a moment.'), { status: 409 });
      existing.generationStatus = 'ready';
      existing.generationMode = 'data_fallback';
    }

    if (!existing) {
      try {
        existing = await AIInsight.create({
          patientId, reportType, language: safeLanguage, periodStart: start, periodEnd: end, sourceSessionIds, sourceRoutineIds,
          sourceVersion, cacheKey, generationStatus: 'generating', generationMode: 'data_fallback',
          provider: providerConfig.configured ? providerConfig.provider : 'local', modelVersion: configuredModel
        });
      } catch (err) {
        if (err.code === 11000) {
          const duplicate = await AIInsight.findOne({ cacheKey });
          if (duplicate?.generationStatus === 'ready') return duplicate;
          throw Object.assign(new Error('This report is already being generated. Please wait a moment.'), { status: 409 });
        }
        throw err;
      }
    } else {
      existing.generationStatus = 'generating';
      existing.generatedAt = new Date();
      await existing.save();
    }

    let result;
    try {
      if (providerConfig.configured && sessions.length) {
        const structuredInput = buildAIInput(metrics, COGNITIVE_GAMES);
        const aiResult = await requestStructuredAI({
          instructions: createSystemInstructions(safeLanguage),
          input: structuredInput,
          schema: buildStructuredOutputSchema(facts, COGNITIVE_GAMES),
          timeoutMs: 25000
        });
        const validated = validateAIOutput(aiResult.output, facts, localizedGames);
        result = {
          ...validated,
          provider: aiResult.provider,
          modelVersion: `${aiResult.model}:${PROMPT_VERSION}`,
          generationMode: aiResult.provider,
          fallbackReason: ''
        };
      } else {
        result = convertFallbackOutput(metrics, facts, null, safeLanguage);
      }
    } catch (err) {
      console.error('YAADRA AI insight fallback:', err.code || err.statusCode || err.message);
      result = convertFallbackOutput(metrics, facts, err, safeLanguage);
    }

    result.recommendations = addLocalRoutineSuggestion(result.recommendations || [], metrics, facts, safeLanguage);
    existing.reportType = reportType;
    existing.language = safeLanguage;
    existing.periodStart = start;
    existing.periodEnd = end;
    existing.sourceSessionIds = sourceSessionIds;
    existing.sourceRoutineIds = sourceRoutineIds;
    existing.sourceVersion = sourceVersion;
    existing.generationStatus = 'ready';
    existing.generationMode = result.generationMode;
    existing.provider = result.provider;
    existing.modelVersion = result.modelVersion;
    existing.fallbackReason = result.fallbackReason || '';
    existing.summary = result.summary || (sessions.length
      ? getInsightCopy(safeLanguage).summary(metrics)
      : getInsightCopy(safeLanguage).emptySummary);
    existing.observations = result.observations || [];
    existing.metrics = metrics;
    existing.unavailableMetrics = metrics.unavailableMetrics;
    existing.recommendations = result.recommendations || [];
    existing.generatedAt = new Date();
    await existing.save();
    return existing;
  })();
  generationInFlight.set(cacheKey, promise);
  try {
    return await promise;
  } finally {
    generationInFlight.delete(cacheKey);
  }
}

export async function listPatientInsights(patientId, language = 'English') {
  const safeLanguage = supportedInsightLanguages.includes(language) ? language : 'English';
  const languageScope = safeLanguage === 'English'
    ? { $or: [{ language: 'English' }, { language: { $exists: false } }] }
    : { language: safeLanguage };
  const insights = await AIInsight.find({ patientId, generationStatus: 'ready', ...languageScope })
    .select('reportType language periodStart periodEnd summary generationMode provider modelVersion fallbackReason recommendations generatedAt sourceSessionIds sourceVersion')
    .sort({ generatedAt: -1 })
    .limit(50)
    .lean();
  return insights.map(normalizeLegacyProviderCopy);
}

export async function getPatientInsight(patientId, insightId) {
  return normalizeLegacyProviderCopy(await AIInsight.findOne({ _id: insightId, patientId, generationStatus: 'ready' }).lean());
}

export async function generatePatientInsight(patientId, request) {
  return buildInsight({
    patientId,
    type: request.reportType || 'analysis',
    request: { startDate: request.startDate, endDate: request.endDate },
    force: Boolean(request.force),
    language: request.language
  });
}

export async function updateRecommendationStatus({ patientId, insightId, recommendationId, status }) {
  if (!['accepted', 'rejected', 'dismissed'].includes(status)) {
    throw Object.assign(new Error('Choose accept, reject, or dismiss.'), { status: 400 });
  }
  const insight = await AIInsight.findOne({ _id: insightId, patientId, generationStatus: 'ready' });
  if (!insight) throw Object.assign(new Error('AI insight not found.'), { status: 404 });
  const recommendation = insight.recommendations.id(recommendationId);
  if (!recommendation) throw Object.assign(new Error('Recommendation not found.'), { status: 404 });
  recommendation.status = status;
  recommendation.reviewedAt = new Date();

  let assignedTask = null;
  if (status === 'accepted' && recommendation.targetType === 'game') {
    assignedTask = await DailyTask.findOne({ patientId, sourceAIRecommendationId: String(recommendation._id) });
    if (!assignedTask) {
      assignedTask = await DailyTask.create({
        patientId,
        type: 'game_suggestion',
        title: `Try ${recommendation.targetName}`,
        time: 'Any time',
        desc: recommendation.action,
        tag: 'Suggested Activity',
        icon: 'sports_esports',
        completed: false,
        recommendedGameId: recommendation.targetId,
        sourceAIRecommendationId: String(recommendation._id)
      });
    }
  }
  await insight.save();
  return { insight, assignedTask };
}

export { reportTypeToArtifactType };
