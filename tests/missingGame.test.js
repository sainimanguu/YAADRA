import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MISSING_GAME_LEVELS,
  canTransitionMissingGame,
  createMissingGameRound,
  isCorrectMissingAnswer,
  isValidMissingGameRound
} from '../src/components/games/missingGameLogic.js';

function seededRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x1_0000_0000;
  };
}

test('50 consecutive rounds across all configured levels have complete, unique objects and choices', () => {
  const random = seededRandom(240526);
  for (let index = 0; index < 50; index += 1) {
    const level = (index % MISSING_GAME_LEVELS.length) + 1;
    const config = MISSING_GAME_LEVELS[level - 1];
    const round = createMissingGameRound(level, random);

    assert.equal(isValidMissingGameRound(round), true, 'round ' + (index + 1) + ' should be valid');
    assert.equal(round.objects.length, config.objectCount);
    assert.equal(round.visibleObjects.length, config.objectCount - 1);
    assert.equal(round.options.length, config.distractorCount + 1);
    assert.equal(new Set(round.objects.map((object) => object.objectId)).size, round.objects.length);
    assert.equal(new Set(round.options.map((object) => object.objectId)).size, round.options.length);
    assert.ok(round.objects.some((object) => object.objectId === round.missingObject.objectId));
    assert.ok(round.options.some((object) => object.objectId === round.missingObject.objectId));
    assert.equal(round.visibleObjects.some((object) => object.objectId === round.missingObject.objectId), false);
    assert.ok(round.objects.every((object) => object.emoji && object.label && object.objectId));
    assert.equal(isCorrectMissingAnswer(round, round.missingObject.objectId), true);
    assert.equal(isCorrectMissingAnswer(round, round.options.find((option) => option.objectId !== round.missingObject.objectId).objectId), false);
  }
});

test('configured level object counts, observation times and distractor counts remain unchanged', () => {
  assert.deepEqual(MISSING_GAME_LEVELS.map(({ objectCount, observationSeconds, distractorCount }) => [objectCount, observationSeconds, distractorCount]), [
    [3, 10, 2],
    [4, 9, 3],
    [5, 8, 3],
    [7, 7, 4],
    [9, 6, 5]
  ]);
});

test('round transitions are ordered and cannot skip observation or answer phases', () => {
  assert.equal(canTransitionMissingGame('preparing', 'observing'), true);
  assert.equal(canTransitionMissingGame('observing', 'showMissing'), true);
  assert.equal(canTransitionMissingGame('showMissing', 'answering'), true);
  assert.equal(canTransitionMissingGame('answering', 'result'), true);
  assert.equal(canTransitionMissingGame('observing', 'answering'), false);
  assert.equal(canTransitionMissingGame('preparing', 'result'), false);
  assert.equal(canTransitionMissingGame('result', 'showMissing'), false);
});
