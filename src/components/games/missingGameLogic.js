export const MISSING_GAME_LEVELS = Object.freeze([
  Object.freeze({ level: 1, objectCount: 3, observationSeconds: 10, distractorCount: 2 }),
  Object.freeze({ level: 2, objectCount: 4, observationSeconds: 9, distractorCount: 3 }),
  Object.freeze({ level: 3, objectCount: 5, observationSeconds: 8, distractorCount: 3 }),
  Object.freeze({ level: 4, objectCount: 7, observationSeconds: 7, distractorCount: 4 }),
  Object.freeze({ level: 5, objectCount: 9, observationSeconds: 6, distractorCount: 5 })
]);

export const MISSING_GAME_OBJECTS = Object.freeze([
  Object.freeze({ objectId: 'television', label: 'Television', emoji: '📺' }),
  Object.freeze({ objectId: 'radio', label: 'Radio', emoji: '📻' }),
  Object.freeze({ objectId: 'telephone', label: 'Telephone', emoji: '☎️' }),
  Object.freeze({ objectId: 'wristwatch', label: 'Wristwatch', emoji: '⌚' }),
  Object.freeze({ objectId: 'glasses', label: 'Glasses', emoji: '👓' }),
  Object.freeze({ objectId: 'chair', label: 'Chair', emoji: '🪑' }),
  Object.freeze({ objectId: 'door', label: 'Door', emoji: '🚪' }),
  Object.freeze({ objectId: 'key', label: 'Key', emoji: '🔑' }),
  Object.freeze({ objectId: 'book', label: 'Book', emoji: '📘' }),
  Object.freeze({ objectId: 'umbrella', label: 'Umbrella', emoji: '🌂' }),
  Object.freeze({ objectId: 'backpack', label: 'Backpack', emoji: '🎒' }),
  Object.freeze({ objectId: 'shoe', label: 'Shoe', emoji: '👞' }),
  Object.freeze({ objectId: 'hat', label: 'Hat', emoji: '👒' }),
  Object.freeze({ objectId: 'cup', label: 'Cup', emoji: '☕' })
]);

export function getMissingGameLevel(level = 1) {
  const normalized = Number.isFinite(Number(level)) ? Math.floor(Number(level)) : 1;
  return MISSING_GAME_LEVELS[Math.max(0, Math.min(MISSING_GAME_LEVELS.length - 1, normalized - 1))];
}

export function shuffleItems(items, random = Math.random) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const raw = Number(random());
    const bounded = Number.isFinite(raw) ? Math.max(0, Math.min(0.999999999, raw)) : 0;
    const swapIndex = Math.floor(bounded * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

export function isValidMissingGameObject(object) {
  return Boolean(
    object
    && typeof object.objectId === 'string'
    && object.objectId.trim()
    && typeof object.label === 'string'
    && object.label.trim()
    && typeof object.emoji === 'string'
    && object.emoji.trim()
  );
}

export function createMissingGameRound(level = 1, random = Math.random) {
  const config = getMissingGameLevel(level);
  const shuffled = shuffleItems(MISSING_GAME_OBJECTS, random);
  const objects = shuffled.slice(0, config.objectCount);
  const bounded = Number(random());
  const missingIndex = Math.floor((Number.isFinite(bounded) ? Math.max(0, Math.min(0.999999999, bounded)) : 0) * objects.length);
  const missingObject = objects[missingIndex];
  const distractors = shuffled.slice(config.objectCount, config.objectCount + config.distractorCount);
  const options = shuffleItems([missingObject, ...distractors], random);
  const visibleObjects = objects.filter((object) => object.objectId !== missingObject.objectId);
  const round = { ...config, objects, missingObject, visibleObjects, options };

  if (!isValidMissingGameRound(round)) throw new Error('Unable to prepare a valid missing-object round.');
  return round;
}

export function isValidMissingGameRound(round) {
  if (
    !round
    || !Number.isInteger(round.level)
    || !Array.isArray(round.objects)
    || !round.objects.length
    || round.objects.length !== round.objectCount
    || !Array.isArray(round.visibleObjects)
    || !Array.isArray(round.options)
    || !isValidMissingGameObject(round.missingObject)
  ) return false;
  const objectIds = round.objects.map((object) => object?.objectId);
  const optionIds = round.options?.map((object) => object?.objectId);
  const visibleIds = round.visibleObjects?.map((object) => object?.objectId);
  return objectIds.every(Boolean)
    && new Set(objectIds).size === objectIds.length
    && round.objects.every(isValidMissingGameObject)
    && objectIds.includes(round.missingObject.objectId)
    && visibleIds.length === round.objects.length - 1
    && new Set(visibleIds).size === visibleIds.length
    && !visibleIds.includes(round.missingObject.objectId)
    && visibleIds.every((id) => objectIds.includes(id))
    && optionIds.length === round.distractorCount + 1
    && new Set(optionIds).size === optionIds.length
    && optionIds.includes(round.missingObject.objectId)
    && round.options.every(isValidMissingGameObject);
}

export function canTransitionMissingGame(from, to) {
  if (to === 'closed' || to === 'preparing') return true;
  const transitions = {
    closed: ['preparing'],
    preparing: ['observing', 'error'],
    observing: ['showMissing'],
    showMissing: ['answering'],
    answering: ['result']
  };
  return Boolean(transitions[from]?.includes(to));
}

export function isCorrectMissingAnswer(round, selectedObjectId) {
  return Boolean(round?.missingObject?.objectId && round.missingObject.objectId === selectedObjectId);
}
