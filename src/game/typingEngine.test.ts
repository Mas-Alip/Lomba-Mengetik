import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyInputChange,
  calculateAccuracy,
  calculateProgress,
  calculateWpm,
  createTypingSession,
  getPlayerStanding,
  isTurboActive,
  splitPromptIntoTokens,
  TURBO_COMBO_THRESHOLD,
} from './typingEngine';
import { RacerState } from './types';

test('splitPromptIntoTokens keeps trailing spaces on non-final words', () => {
  const tokens = splitPromptIntoTokens('Kancil   lari cepat.');
  assert.deepEqual(tokens, ['Kancil ', 'lari ', 'cepat.']);
});

test('applyInputChange advances word on exact token match and finishes on final word', () => {
  let session = createTypingSession('Lari cepat.');
  assert.equal(session.words.length, 2);

  // Type first word character by character
  const word1 = 'Lari ';
  for (let i = 1; i <= word1.length; i++) {
    const res = applyInputChange(session, word1.slice(0, i), 1000 + i * 100);
    session = res.nextState;
    if (i < word1.length) {
      assert.equal(res.event, 'correct');
    } else {
      assert.equal(res.event, 'word_complete');
    }
  }

  assert.equal(session.wordIndex, 1);
  assert.equal(session.currentInput, '');
  assert.equal(session.completedChars, 5);

  // Type typo then fix with backspace
  const typoRes = applyInputChange(session, 'x', 2000);
  session = typoRes.nextState;
  assert.equal(typoRes.event, 'error');
  assert.equal(session.combo, 0);
  assert.equal(session.errorCount, 1);

  const backRes = applyInputChange(session, '', 2100);
  session = backRes.nextState;
  assert.equal(backRes.event, 'backspace');

  // Complete final word
  const finishRes = applyInputChange(session, 'cepat.', 3000);
  session = finishRes.nextState;
  assert.equal(finishRes.event, 'race_complete');
  assert.equal(calculateProgress(session), 1);
  assert.equal(session.finishedAtMs, 3000);
});

test('calculateWpm and calculateAccuracy compute deterministic values', () => {
  // 50 chars = 10 standard words in 30s (0.5 min) => 20 WPM
  assert.equal(calculateWpm(50, 30000), 20);
  assert.equal(calculateWpm(0, 10000), 0);
  assert.equal(calculateAccuracy(95, 100), 95);
  assert.equal(calculateAccuracy(0, 0), 100);
});

test('isTurboActive activates at combo threshold', () => {
  assert.equal(isTurboActive(TURBO_COMBO_THRESHOLD - 1), false);
  assert.equal(isTurboActive(TURBO_COMBO_THRESHOLD), true);
});

test('getPlayerStanding ranks finished racers ahead of in-progress racers', () => {
  const racers: RacerState[] = [
    {
      id: 'p1',
      name: 'Pemain',
      animal: 'kancil',
      isBot: false,
      isHost: true,
      connected: true,
      progress: 0.9,
      wpm: 50,
      accuracy: 98,
      combo: 5,
      turbo: false,
      finishedRank: null,
      finishTimeMs: null,
    },
    {
      id: 'bot1',
      name: 'Cheetah',
      animal: 'cheetah',
      isBot: true,
      isHost: false,
      connected: true,
      progress: 1,
      wpm: 65,
      accuracy: 99,
      combo: 14,
      turbo: true,
      finishedRank: 1,
      finishTimeMs: 12000,
    },
  ];
  assert.equal(getPlayerStanding(racers, 'bot1'), 1);
  assert.equal(getPlayerStanding(racers, 'p1'), 2);
});
