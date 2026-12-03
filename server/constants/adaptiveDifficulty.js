export const LEVEL_NAMES = ['Beginner', 'Easy', 'Intermediate', 'Advanced', 'Expert'];

// Game-specific thresholds can be tuned here without changing the engine.
export const ADAPTATION_CONFIG = {
  basket: { promoteAccuracy: 85, lowerAccuracy: 45, promoteAfter: 3, lowerAfter: 2, maxAttemptsToPromote: 9, maxSecondsToPromote: 150 },
  sequence: { promoteAccuracy: 85, lowerAccuracy: 40, promoteAfter: 3, lowerAfter: 2, maxAttemptsToPromote: 2, maxSecondsToPromote: 120 },
  missing: { promoteAccuracy: 85, lowerAccuracy: 40, promoteAfter: 3, lowerAfter: 2, maxAttemptsToPromote: 2, maxSecondsToPromote: 120 },
  recognition: { promoteAccuracy: 85, lowerAccuracy: 40, promoteAfter: 3, lowerAfter: 2, maxAttemptsToPromote: 2, maxSecondsToPromote: 120 },
  difference: { promoteAccuracy: 85, lowerAccuracy: 40, promoteAfter: 3, lowerAfter: 2, maxAttemptsToPromote: 2, maxSecondsToPromote: 150 }
};

export function assessSession({ gameId, accuracy, correctAnswers, incorrectAnswers, attempts, responseTime }) {
  const config = ADAPTATION_CONFIG[gameId];
  const high = accuracy >= config.promoteAccuracy
    && incorrectAnswers <= 1
    && attempts <= config.maxAttemptsToPromote
    && responseTime <= config.maxSecondsToPromote;
  const low = accuracy <= config.lowerAccuracy
    || (accuracy < 65 && incorrectAnswers >= 2)
    || (accuracy < 75 && responseTime > config.maxSecondsToPromote * 1.5);

  if (high) {
    return {
      performance: 'steady',
      reason: `Session accuracy was ${Math.round(accuracy)}% with ${incorrectAnswers} incorrect ${incorrectAnswers === 1 ? 'response' : 'responses'} in ${Math.round(responseTime)} seconds.`
    };
  }
  if (low) {
    return {
      performance: 'challenging',
      reason: `This session had ${Math.round(accuracy)}% accuracy, ${incorrectAnswers} incorrect ${incorrectAnswers === 1 ? 'response' : 'responses'}, and ${Math.round(responseTime)} seconds of activity.`
    };
  }
  return {
    performance: 'inconsistent',
    reason: `This session was mixed (${Math.round(accuracy)}% accuracy, ${correctAnswers} correct and ${incorrectAnswers} incorrect). Keeping the current level while more sessions are collected.`
  };
}
