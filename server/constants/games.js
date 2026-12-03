export const COGNITIVE_GAMES = [
  {
    gameId: 'basket',
    gameName: 'Basket Game',
    cognitiveDomain: 'Working Memory & Recall',
    icon: 'shopping_basket',
    targetSessions: 3
  },
  {
    gameId: 'sequence',
    gameName: 'What Comes Next?',
    cognitiveDomain: 'Pattern & Sequencing',
    icon: 'pattern',
    targetSessions: 3
  },
  {
    gameId: 'missing',
    gameName: "What's Missing?",
    cognitiveDomain: 'Visual Short-Term Memory',
    icon: 'visibility_off',
    targetSessions: 3
  },
  {
    gameId: 'recognition',
    gameName: 'What Is This?',
    cognitiveDomain: 'Object Recognition',
    icon: 'psychology',
    targetSessions: 3
  },
  {
    gameId: 'difference',
    gameName: 'What Changed?',
    cognitiveDomain: 'Attention & Visual Change',
    icon: 'difference',
    targetSessions: 3
  }
];

export const GAME_MAP = Object.fromEntries(
  COGNITIVE_GAMES.map((g) => [g.gameId, g])
);
