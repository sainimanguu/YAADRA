import { requestStructuredAI } from './aiProvider.js';

const LANGUAGES = ['English', 'Hindi', 'Assamese'];
const OBSERVATIONS = {
  planned_activities: {
    English: 'Planned activities were completed and recorded for this day.',
    Hindi: 'इस दिन नियोजित गतिविधियाँ पूरी हुईं और रिकॉर्ड की गईं।',
    Assamese: 'এই দিনটোত পৰিকল্পিত কাৰ্যকলাপ সম্পূৰ্ণ কৰি লিপিবদ্ধ কৰা হৈছিল।'
  },
  game_sessions: {
    English: 'Cognitive game sessions were completed and recorded for this day.',
    Hindi: 'इस दिन संज्ञानात्मक खेल सत्र पूरे हुए और रिकॉर्ड किए गए।',
    Assamese: 'এই দিনটোত চিন্তাশক্তিৰ খেলৰ অধিৱেশন সম্পূৰ্ণ কৰি লিপিবদ্ধ কৰা হৈছিল।'
  },
  mixed_activity: {
    English: 'Planned activities and cognitive game sessions were recorded for this day.',
    Hindi: 'इस दिन नियोजित गतिविधियाँ और संज्ञानात्मक खेल सत्र रिकॉर्ड किए गए।',
    Assamese: 'এই দিনটোত পৰিকল্পিত কাৰ্যকলাপ আৰু চিন্তাশক্তিৰ খেলৰ অধিৱেশন লিপিবদ্ধ হৈছিল।'
  },
  no_recorded_activity: {
    English: 'No completed planned activity or game session was recorded for this day.',
    Hindi: 'इस दिन पूरी की गई नियोजित गतिविधि या खेल सत्र रिकॉर्ड नहीं हुआ।',
    Assamese: 'এই দিনটোত সম্পূৰ্ণ কৰা কোনো পৰিকল্পিত কাৰ্যকলাপ বা খেলৰ অধিৱেশন লিপিবদ্ধ হোৱা নাছিল।'
  }
};

function observationInput(summary) {
  return {
    activityDate: summary.activityDate,
    plannedActivities: summary.plannedActivitiesCount,
    completedActivities: summary.completedActivitiesCount,
    dailyProgressPercentage: summary.dailyProgressPercentage,
    gamesPlayed: summary.gamesPlayed,
    completedGameSessions: summary.completedGameSessions,
    gamePerformance: (summary.gamePerformanceSummary || []).map(({ gameId, sessions, completedSessions, averageAccuracy, averageResponseTime }) => ({
      gameId, sessions, completedSessions, averageAccuracy, averageResponseTime
    })),
    // Do not send caregiver-entered activity names to the AI provider. The
    // verified counts and per-game metrics are enough for a short observation.
    highlightCount: (summary.mainHighlights || []).length
  };
}

export async function generateDailyObservation(summary) {
  const allowedTypes = summary.completedActivitiesCount > 0 && summary.gamesPlayed > 0
    ? ['mixed_activity']
    : summary.completedActivitiesCount > 0
      ? ['planned_activities']
      : summary.gamesPlayed > 0
        ? ['game_sessions']
        : ['no_recorded_activity'];
  const result = await requestStructuredAI({
    instructions: [
      'Select the one observation type that exactly matches the verified activity counts.',
      'Return only one of the allowed structured type values. Do not write free text.',
      'Do not make medical claims or describe cognitive improvement, decline, diagnosis, or ability.'
    ].join(' '),
    input: observationInput(summary),
    schema: {
      type: 'object', additionalProperties: false,
      required: ['type'],
      properties: { type: { type: 'string', enum: allowedTypes } }
    },
    timeoutMs: 20000
  });
  const output = result.output;
  if (!allowedTypes.includes(output.type) || !OBSERVATIONS[output.type]) throw new Error('AI daily observation failed validation.');
  const translations = Object.fromEntries(LANGUAGES.map((language) => [language, OBSERVATIONS[output.type][language]]));
  return { translations, model: result.model, provider: result.provider };
}
