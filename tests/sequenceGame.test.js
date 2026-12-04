import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createSequenceRound,
  getCorrectOptionIndex,
  isCorrectSequenceAnswer,
  isValidSequenceRound
} from '../src/components/games/sequenceGameLogic.js';

function seededRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x1_0000_0000;
  };
}

test('500 consecutive pattern rounds are valid and do not repeat a rule type consecutively', () => {
  const random = seededRandom(9122026);
  let previous = null;
  const types = new Set();
  for (let index = 0; index < 500; index += 1) {
    const round = createSequenceRound((index % 5) + 1, random, previous);
    assert.equal(isValidSequenceRound(round), true, `round ${index + 1} should be valid`);
    assert.notEqual(round.type, previous?.type, 'the next round should use another pattern rule');
    assert.equal(new Set(round.options.map((item) => item.objectId)).size, 4);
    assert.equal(round.options.filter((item) => item.objectId === round.correctAnswerId).length, 1);
    assert.equal(isCorrectSequenceAnswer(round, round.correctAnswerId), true);
    assert.ok(round.options.filter((item) => item.objectId !== round.correctAnswerId).every((item) => !isCorrectSequenceAnswer(round, item.objectId)));
    types.add(round.type);
    previous = round;
  }
  assert.ok(types.size >= 7, 'patterns should span the supported rule families');
});

test('correct answers are distributed across the four option positions', () => {
  const random = seededRandom(18042026);
  const counts = [0, 0, 0, 0];
  let previous = null;
  for (let index = 0; index < 800; index += 1) {
    const round = createSequenceRound(5, random, previous);
    counts[getCorrectOptionIndex(round)] += 1;
    previous = round;
  }
  assert.ok(counts.every((count) => count > 140), `each answer position should be represented: ${counts.join(', ')}`);
});
