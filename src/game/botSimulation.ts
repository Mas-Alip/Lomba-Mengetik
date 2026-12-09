import { BOT_NAMES } from './prompts';
import { isTurboActive } from './typingEngine';
import { AnimalId, RacerState } from './types';

const ALL_ANIMALS: AnimalId[] = ['kancil', 'cheetah', 'kelinci', 'kurakura'];

const ANIMAL_WPM_MAP: Record<AnimalId, number> = {
  cheetah: 50,
  kelinci: 41,
  kancil: 34,
  kurakura: 27,
};

/**
 * Deterministically computes AI bot racer states from room start timestamp and prompt length.
 * This ensures every connected client in the same Firestore room sees identical bot motion
 * without wasting Firestore write quota on bot ticks.
 */
export function computeBotRacers(options: {
  roomCode: string;
  humanRacers: RacerState[];
  promptLength: number;
  raceStartAtMs: number | null;
  nowMs: number;
  sprintTest?: boolean;
}): RacerState[] {
  const { roomCode, humanRacers, promptLength, raceStartAtMs, nowMs, sprintTest } = options;
  const usedAnimals = new Set(humanRacers.map((r) => r.animal));
  const openAnimals = ALL_ANIMALS.filter((a) => !usedAnimals.has(a));
  const needed = Math.max(0, 4 - humanRacers.length);
  const safePromptLen = Math.max(15, promptLength);

  const bots: RacerState[] = [];
  for (let i = 0; i < needed; i++) {
    const animal = openAnimals[i] ?? ALL_ANIMALS[i % ALL_ANIMALS.length];
    const baseWpm = ANIMAL_WPM_MAP[animal] ?? 35;
    const targetWpm = sprintTest ? Math.round(baseWpm * 0.55) : baseWpm;
    const phaseOffset = i * 1.7;
    const burstFreq = 0.9 + i * 0.35;

    let progress = 0;
    let wpm = 0;
    let combo = 0;
    let turbo = false;
    let finishTimeMs: number | null = null;

    if (raceStartAtMs !== null && raceStartAtMs > 0 && nowMs > raceStartAtMs) {
      const elapsedMs = nowMs - raceStartAtMs;
      const elapsedSec = elapsedMs / 1000;
      const wave =
        Math.sin(elapsedSec * burstFreq + phaseOffset) * 0.12 +
        Math.cos(elapsedSec * 0.45 + phaseOffset) * 0.05;
      const effectiveWpm = Math.max(16, targetWpm * (1 + wave));
      const charsPerSec = (effectiveWpm * 5) / 60;
      const expectedChars = charsPerSec * elapsedSec;
      progress = Math.min(1, expectedChars / safePromptLen);
      wpm = Math.round(effectiveWpm);
      combo = Math.floor(elapsedSec * 3.1) % 18;
      turbo = progress < 1 && (isTurboActive(combo) || wave > 0.1);

      if (progress >= 1) {
        progress = 1;
        // Deterministic finish time based on average targetWpm
        const avgCharsPerSec = (targetWpm * 5) / 60;
        finishTimeMs = Math.round((safePromptLen / avgCharsPerSec) * 1000);
        wpm = targetWpm;
      }
    }

    bots.push({
      id: `bot-${roomCode}-${i + 1}`,
      name: BOT_NAMES[animal] ?? `Satwa Bot ${i + 1}`,
      animal,
      isBot: true,
      isHost: false,
      connected: true,
      progress,
      wpm,
      accuracy: 96 + (i % 4),
      combo,
      turbo,
      finishedRank: null,
      finishTimeMs,
    });
  }

  return bots;
}

/**
 * Merges human racers and deterministic bots, assigning consistent finish ranks
 * based on finishTimeMs when racers cross 100%.
 */
export function mergeAndRankRacers(
  humanRacers: RacerState[],
  botRacers: RacerState[],
): RacerState[] {
  const combined = [...humanRacers.map((h) => ({ ...h })), ...botRacers];
  const finishers = combined
    .filter((r) => r.progress >= 1)
    .sort((a, b) => {
      if (a.finishedRank !== null && b.finishedRank !== null) {
        return a.finishedRank - b.finishedRank;
      }
      const ta = a.finishTimeMs ?? Number.MAX_SAFE_INTEGER;
      const tb = b.finishTimeMs ?? Number.MAX_SAFE_INTEGER;
      return ta - tb;
    });

  finishers.forEach((racer, idx) => {
    if (racer.finishedRank === null) {
      racer.finishedRank = idx + 1;
    }
  });

  return combined;
}
