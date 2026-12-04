const OBJECTS = [
  ['apple', '🍎'], ['banana', '🍌'], ['grapes', '🍇'], ['watermelon', '🍉'],
  ['car', '🚗'], ['bus', '🚌'], ['bicycle', '🚲'], ['dog', '🐶'], ['cat', '🐱'],
  ['rabbit', '🐰'], ['star', '⭐'], ['moon', '🌙'], ['sun', '☀️'], ['flower', '🌼']
].map(([objectId, visual]) => ({ objectId, visual }));

const POSITIONS = [['up', '⬆️'], ['right', '➡️'], ['down', '⬇️'], ['left', '⬅️']]
  .map(([objectId, visual], sequenceValue) => ({ objectId, visual, family: 'position', sequenceValue }));
const SHAPES = [
  ['red-circle', '🔴'], ['blue-square', '🟦'], ['yellow-triangle', '🔺'],
  ['green-circle', '🟢'], ['purple-square', '🟪'], ['orange-diamond', '🔶']
].map(([objectId, visual]) => ({ objectId, visual, family: 'shape-color' }));

const LEVEL_PATTERN_TYPES = [
  ['alternate', 'aab', 'objects'],
  ['alternate', 'aab', 'abb', 'ascending'],
  ['alternate', 'abb', 'abc', 'ascending', 'positions'],
  ['aab', 'abb', 'abc', 'ascending', 'descending', 'colors', 'positions'],
  ['alternate', 'aab', 'abb', 'abc', 'ascending', 'descending', 'colors', 'positions']
];

function boundedLevel(level) {
  return Math.max(1, Math.min(5, Math.floor(Number(level) || 1)));
}

function randomIndex(length, random) {
  return Math.min(length - 1, Math.floor(random() * length));
}

export function fisherYatesShuffle(items, random = Math.random) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const target = randomIndex(index + 1, random);
    [shuffled[index], shuffled[target]] = [shuffled[target], shuffled[index]];
  }
  return shuffled;
}

function chooseDistinct(pool, count, random) {
  return fisherYatesShuffle(pool, random).slice(0, count);
}

function asFamily(items, family) {
  return items.map((item) => ({ ...item, family }));
}

function buildRule(type, level, random) {
  const sequenceLength = level >= 4 ? 6 : 4;
  if (type === 'ascending' || type === 'descending') {
    const offset = randomIndex(3, random);
    const values = type === 'ascending'
      ? [1 + offset, 2 + offset, 3 + offset, 4 + offset, 5 + offset, 6 + offset, 7 + offset]
      : [7 + offset, 6 + offset, 5 + offset, 4 + offset, 3 + offset, 2 + offset, 1 + offset];
    const items = values.map((value) => ({ objectId: `number-${value}`, visual: String(value), family: 'number', sequenceValue: value }));
    return { sequence: items.slice(0, sequenceLength), correct: items[sequenceLength], distractorPool: items, type };
  }

  if (type === 'positions') {
    const start = randomIndex(POSITIONS.length, random);
    const sequence = Array.from({ length: sequenceLength }, (_, index) => POSITIONS[(start + index) % POSITIONS.length]);
    return { sequence, correct: POSITIONS[(start + sequenceLength) % POSITIONS.length], distractorPool: POSITIONS, type };
  }

  if (type === 'colors') {
    const [a, b, c] = chooseDistinct(SHAPES, 3, random);
    return { sequence: [a, b, c, a, b, c, a, b], correct: c, distractorPool: SHAPES, type };
  }

  const [a, b, c] = asFamily(chooseDistinct(OBJECTS, 3, random), 'object');
  if (type === 'alternate') {
    return { sequence: Array.from({ length: sequenceLength }, (_, index) => index % 2 ? b : a), correct: a, distractorPool: asFamily(OBJECTS, 'object'), type };
  }
  if (type === 'aab') return { sequence: [a, a, b, a, a], correct: b, distractorPool: asFamily(OBJECTS, 'object'), type };
  if (type === 'abb') return { sequence: [a, b, b, a, b], correct: b, distractorPool: asFamily(OBJECTS, 'object'), type };
  if (type === 'abc') return { sequence: [a, b, c, a, b, c, a, b], correct: c, distractorPool: asFamily(OBJECTS, 'object'), type };

  const families = [
    { family: 'fruit', items: OBJECTS.slice(0, 4) },
    { family: 'vehicle', items: OBJECTS.slice(4, 7) },
    { family: 'animal', items: OBJECTS.slice(7, 10) },
    { family: 'sky', items: OBJECTS.slice(10, 13) }
  ];
  const [first, second] = fisherYatesShuffle(families, random).slice(0, 2);
  const aItem = { ...chooseDistinct(first.items, 1, random)[0], family: first.family };
  const bItem = { ...chooseDistinct(second.items, 1, random)[0], family: second.family };
  return { sequence: [aItem, bItem, aItem, bItem], correct: aItem, distractorPool: asFamily(OBJECTS, 'object'), type };
}

function expectedId(rule) {
  if (rule.type === 'ascending') return `number-${rule.sequence.at(-1).sequenceValue + 1}`;
  if (rule.type === 'descending') return `number-${rule.sequence.at(-1).sequenceValue - 1}`;
  if (rule.type === 'positions') {
    const index = POSITIONS.findIndex((item) => item.objectId === rule.sequence.at(-1).objectId);
    return POSITIONS[(index + 1) % POSITIONS.length].objectId;
  }
  if (rule.type === 'aab' || rule.type === 'abb' || rule.type === 'abc' || rule.type === 'colors') return rule.sequence[2].objectId;
  if (rule.type === 'alternate' || rule.type === 'objects') return rule.sequence.at(-2).objectId;
  return null;
}

function patternSignature(rule) {
  return `${rule.type}:${rule.sequence.map((item) => item.objectId).join(',')}?${rule.correct.objectId}`;
}

function makeOptions(rule, random) {
  const distractors = chooseDistinct(rule.distractorPool.filter((item) => item.objectId !== rule.correct.objectId), 3, random);
  if (distractors.length !== 3) return [];
  return fisherYatesShuffle([rule.correct, ...distractors], random);
}

export function isValidSequenceRound(round) {
  return Boolean(
    round && round.sequence?.length >= 3 && round.sequence.every((item) => item?.objectId && item?.visual)
    && round.options?.length === 4 && round.options.every((item) => item?.objectId && item?.visual)
    && new Set(round.options.map((item) => item.objectId)).size === 4
    && round.options.filter((item) => item.objectId === round.correctAnswerId).length === 1
    && round.expectedAnswerId === round.correctAnswerId
  );
}

export function createSequenceRound(level = 1, random = Math.random, previous = null) {
  const safeLevel = boundedLevel(level);
  const availableTypes = LEVEL_PATTERN_TYPES[safeLevel - 1];
  const types = previous?.type && availableTypes.length > 1
    ? availableTypes.filter((type) => type !== previous.type)
    : availableTypes;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const rule = buildRule(types[randomIndex(types.length, random)], safeLevel, random);
    const answerId = expectedId(rule);
    if (answerId !== rule.correct.objectId) continue;
    const options = makeOptions(rule, random);
    const round = {
      type: rule.type,
      patternId: patternSignature(rule),
      sequence: rule.sequence,
      options,
      correctAnswerId: answerId,
      expectedAnswerId: answerId,
      level: safeLevel
    };
    if (previous?.patternId === round.patternId || !isValidSequenceRound(round)) continue;
    return round;
  }
  throw new Error('A valid pattern round could not be generated.');
}

export function isCorrectSequenceAnswer(round, optionId) {
  return Boolean(round?.correctAnswerId && round.correctAnswerId === optionId);
}

export function getCorrectOptionIndex(round) {
  return round?.options?.findIndex((item) => item.objectId === round.correctAnswerId) ?? -1;
}
