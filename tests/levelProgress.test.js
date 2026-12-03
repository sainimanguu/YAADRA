import test from 'node:test';
import assert from 'node:assert/strict';
import { ADAPTATION_CONFIG, assessSession } from '../server/constants/adaptiveDifficulty.js';
import { levelCompletionReached, levelProgressPercentage } from '../server/constants/levelProgress.js';
import { COGNITIVE_GAMES } from '../server/constants/games.js';

test("active-level progress uses the current level's steady-session streak, not lifetime sessions", () => {
  assert.equal(levelProgressPercentage({ successfulSessions: 0, requiredSuccessfulSessions: 3 }), 0);
  assert.equal(levelProgressPercentage({ successfulSessions: 1, requiredSuccessfulSessions: 3 }), 33);
  assert.equal(levelProgressPercentage({ successfulSessions: 2, requiredSuccessfulSessions: 3 }), 67);
  assert.equal(levelProgressPercentage({ successfulSessions: 3, requiredSuccessfulSessions: 3 }), 100);
  assert.equal(levelProgressPercentage({ successfulSessions: 0, requiredSuccessfulSessions: 3 }), 0, 'the next level starts independently at zero');
});

test('level completion honors each game’s configured steady-session requirement', () => {
  for (const game of COGNITIVE_GAMES) {
    const required = ADAPTATION_CONFIG[game.gameId].promoteAfter;
    assert.ok(required > 0);
    assert.equal(levelCompletionReached(required - 1, required), false);
    assert.equal(levelCompletionReached(required, required), true);
    assert.equal(levelCompletionReached(required + 1, required), true);
  }
});

test('only sessions that meet existing adaptive criteria are steady', () => {
  const steady = assessSession({ gameId: 'sequence', accuracy: 90, correctAnswers: 9, incorrectAnswers: 0, attempts: 2, responseTime: 30 });
  const inconsistent = assessSession({ gameId: 'sequence', accuracy: 80, correctAnswers: 8, incorrectAnswers: 2, attempts: 10, responseTime: 200 });
  assert.equal(steady.performance, 'steady');
  assert.notEqual(inconsistent.performance, 'steady');
});

test('a saved level completion remains at 100% after the active level changes', () => {
  assert.equal(levelProgressPercentage({ successfulSessions: 0, requiredSuccessfulSessions: 3, alreadyCompleted: true }), 100);
  assert.equal(levelProgressPercentage({ successfulSessions: 0, requiredSuccessfulSessions: 3, alreadyCompleted: false }), 0);
});
