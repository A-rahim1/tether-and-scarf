export const CHAPTER_STORY = {
  1: {
    opening: ['marketPromise', 'marketReply', 'marketKnot'],
    clue: ['marketClue'],
    closing: ['marketVoice', 'marketDiscovery'],
    decision: { id: 'market', options: ['stall', 'bell'] },
  },
  2: {
    opening: ['roofLookout', 'roofPower'],
    clue: ['roofClue'],
    closing: ['roofDiscovery', 'roofReply'],
    decision: { id: 'power', options: ['shortcut', 'returnLine'] },
  },
  3: {
    opening: ['bridgeNoise', 'bridgeOffer'],
    clue: ['bridgeClue'],
    closing: ['bridgeDiscovery', 'bridgeReply'],
    decision: { id: 'bridge', options: ['shelter', 'together'] },
  },
};
