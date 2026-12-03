export function levelCompletionReached(successfulSessions, requiredSuccessfulSessions) {
  const required = Number(requiredSuccessfulSessions);
  const successful = Number(successfulSessions);
  return Number.isFinite(required) && required > 0 && Number.isFinite(successful) && successful >= required;
}

export function levelProgressPercentage({ successfulSessions, requiredSuccessfulSessions, alreadyCompleted = false }) {
  if (alreadyCompleted) return 100;
  const required = Number(requiredSuccessfulSessions);
  const successful = Number(successfulSessions);
  if (!Number.isFinite(required) || required <= 0 || !Number.isFinite(successful) || successful <= 0) return 0;
  return Math.min(100, Math.round((successful / required) * 100));
}
