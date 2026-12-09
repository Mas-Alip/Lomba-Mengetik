import test from 'node:test';
import assert from 'node:assert/strict';
import { computeBotRacers, mergeAndRankRacers } from './botSimulation';
import { RacerState } from './types';

test('computeBotRacers fills remaining lanes deterministically without overlap', () => {
  const human: RacerState = {
    id: 'uid-1',
    name: 'Alif',
    animal: 'kancil',
    isBot: false,
    isHost: true,
    connected: true,
    progress: 0.4,
    wpm: 55,
    accuracy: 99,
    combo: 12,
    turbo: true,
    finishedRank: null,
    finishTimeMs: null,
  };

  const botsAtStart = computeBotRacers({
    roomCode: 'GARUDA-123',
    humanRacers: [human],
    promptLength: 100,
    raceStartAtMs: 1000,
    nowMs: 1000,
  });
  assert.equal(botsAtStart.length, 3);
  assert.ok(botsAtStart.every((b) => b.progress === 0));
  assert.ok(botsAtStart.every((b) => b.animal !== 'kancil'));

  const botsMid = computeBotRacers({
    roomCode: 'GARUDA-123',
    humanRacers: [human],
    promptLength: 100,
    raceStartAtMs: 1000,
    nowMs: 5000,
  });
  assert.ok(botsMid.every((b) => b.progress > 0 && b.wpm > 0));
});

test('mergeAndRankRacers assigns finish ranks ordered by finishTimeMs', () => {
  const human: RacerState = {
    id: 'uid-1',
    name: 'Alif',
    animal: 'kancil',
    isBot: false,
    isHost: true,
    connected: true,
    progress: 1,
    wpm: 72,
    accuracy: 100,
    combo: 20,
    turbo: false,
    finishedRank: null,
    finishTimeMs: 4200,
  };
  const bot: RacerState = {
    id: 'bot-1',
    name: 'Cheetah',
    animal: 'cheetah',
    isBot: true,
    isHost: false,
    connected: true,
    progress: 1,
    wpm: 50,
    accuracy: 97,
    combo: 0,
    turbo: false,
    finishedRank: null,
    finishTimeMs: 6500,
  };

  const merged = mergeAndRankRacers([human], [bot]);
  assert.equal(merged[0].finishedRank, 1);
  assert.equal(merged[1].finishedRank, 2);
});
