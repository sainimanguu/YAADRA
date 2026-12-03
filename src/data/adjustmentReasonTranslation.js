import { formatTranslation } from './translations.js';

const LEVEL_NAMES = (t) => [t.levelName1, t.levelName2, t.levelName3, t.levelName4, t.levelName5];

export function translateAdjustmentReason(reason, t) {
  const value = String(reason || '').trim();
  if (!value) return t.beginGentle;
  if (/automatic adjustment is paused/i.test(value)) return t.automaticPaused;
  if (/current level is being held|keeping the current level while more sessions/i.test(value)) return t.continueLevel;
  if (/already at expert/i.test(value)) return t.expertKeep;
  if (/already at beginner/i.test(value)) return t.beginGentle;

  const manual = value.match(/caregiver selected level (\d+)/i);
  if (manual) {
    const level = Number(manual[1]);
    return formatTranslation(t.manualLevelReason, {
      level,
      name: LEVEL_NAMES(t)[level - 1] || LEVEL_NAMES(t)[0]
    });
  }

  const steady = value.match(/^(\d+) consecutive steady sessions?/i);
  if (steady) return formatTranslation(t.steadySessionsReason, { count: steady[1] });
  const challenging = value.match(/^(\d+) consecutive challenging sessions?/i);
  if (challenging) return formatTranslation(t.challengingSessionsReason, { count: challenging[1] });

  const mixed = value.match(/(\d+)% accuracy,\s*(\d+) correct and (\d+) incorrect/i);
  if (mixed) {
    return formatTranslation(t.mixedSessionReason, {
      accuracy: mixed[1], correct: mixed[2], incorrect: mixed[3]
    });
  }

  const session = value.match(/(?:session accuracy was|this session had)\s*(\d+)%.*?(\d+) incorrect.*?(\d+) seconds/i);
  if (session) {
    return formatTranslation(t.sessionPerformanceReason, {
      accuracy: session[1], incorrect: session[2], seconds: session[3]
    });
  }

  // Keep custom caregiver-entered reasons intact; these values are user content.
  return value;
}
