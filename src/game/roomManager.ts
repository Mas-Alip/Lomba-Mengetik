import { BOT_NAMES, getRacePrompt, SPRINT_TEST_PROMPT } from './prompts';
import { isTurboActive } from './typingEngine';
import {
  AnimalId,
  RaceDistance,
  RaceLanguage,
  RacerState,
  RoomSnapshot,
} from './types';

const ALL_ANIMALS: AnimalId[] = ['kancil', 'cheetah', 'kelinci', 'kurakura'];
const ROOM_PREFIXES = ['KANCIL', 'HARIMAU', 'GARUDA', 'KOMODO', 'ELANG', 'KELINCI'];

export interface BotBehavior {
  targetWpm: number;
  phaseOffset: number;
  burstFreq: number;
}

export interface InternalRoom {
  roomCode: string;
  isPrivate: boolean;
  phase: 'lobby' | 'countdown' | 'racing' | 'finished';
  language: RaceLanguage;
  distance: RaceDistance;
  prompt: string;
  countdownEndsAt: number | null;
  countdownSeconds: number;
  raceStartAt: number | null;
  racers: RacerState[];
  botBehaviors: Map<string, BotBehavior>;
  nextFinishRank: number;
  sprintTest: boolean;
}

export function generateRoomCode(existing: Set<string>): string {
  for (let i = 0; i < 30; i++) {
    const prefix = ROOM_PREFIXES[Math.floor(Math.random() * ROOM_PREFIXES.length)];
    const num = Math.floor(100 + Math.random() * 900);
    const code = `${prefix}-${num}`;
    if (!existing.has(code)) return code;
  }
  return `SATWA-${Date.now().toString().slice(-4)}`;
}

export function pickAvailableAnimal(racers: RacerState[], preferred?: AnimalId): AnimalId {
  const taken = new Set(racers.map((r) => r.animal));
  if (preferred && !taken.has(preferred)) return preferred;
  const open = ALL_ANIMALS.find((a) => !taken.has(a));
  return open ?? preferred ?? 'kancil';
}

export function fillBotRacers(room: InternalRoom): void {
  // Keep human racers, rebuild bots up to 4 total lanes
  const humans = room.racers.filter((r) => !r.isBot);
  const usedAnimals = new Set(humans.map((r) => r.animal));
  const openAnimals = ALL_ANIMALS.filter((a) => !usedAnimals.has(a));

  const animalWpmMap: Record<AnimalId, number> = {
    cheetah: 52,
    kelinci: 42,
    kancil: 35,
    kurakura: 28,
  };
  const bots: RacerState[] = [];
  room.botBehaviors.clear();

  const needed = Math.max(0, 4 - humans.length);
  for (let i = 0; i < needed; i++) {
    const animal = openAnimals[i] ?? ALL_ANIMALS[i % ALL_ANIMALS.length];
    const botId = `bot-${room.roomCode}-${i + 1}`;
    const baseWpm = animalWpmMap[animal] ?? 36;
    const targetWpm = room.sprintTest ? Math.round(baseWpm * 0.55) : baseWpm;
    room.botBehaviors.set(botId, {
      targetWpm,
      phaseOffset: i * 1.7,
      burstFreq: 0.9 + i * 0.35,
    });
    bots.push({
      id: botId,
      name: BOT_NAMES[animal] ?? `Satwa Bot ${i + 1}`,
      animal,
      isBot: true,
      isHost: false,
      connected: true,
      progress: 0,
      wpm: 0,
      accuracy: 96 + (i % 4),
      combo: 0,
      turbo: false,
      finishedRank: null,
      finishTimeMs: null,
    });
  }

  room.racers = [...humans, ...bots];
}

export function createRoom(options: {
  roomCode: string;
  isPrivate: boolean;
  hostId: string;
  hostName: string;
  hostAnimal: AnimalId;
  language: RaceLanguage;
  distance: RaceDistance;
  sprintTest?: boolean;
}): InternalRoom {
  const prompt = options.sprintTest
    ? SPRINT_TEST_PROMPT
    : getRacePrompt(options.language, options.distance);

  const host: RacerState = {
    id: options.hostId,
    name: options.hostName.trim().slice(0, 20) || 'Pembalap 1',
    animal: options.hostAnimal,
    isBot: false,
    isHost: true,
    connected: true,
    progress: 0,
    wpm: 0,
    accuracy: 100,
    combo: 0,
    turbo: false,
    finishedRank: null,
    finishTimeMs: null,
  };

  return {
    roomCode: options.roomCode,
    isPrivate: options.isPrivate,
    phase: 'lobby',
    language: options.language,
    distance: options.distance,
    prompt,
    countdownEndsAt: null,
    countdownSeconds: 3,
    raceStartAt: null,
    racers: [host],
    botBehaviors: new Map(),
    nextFinishRank: 1,
    sprintTest: Boolean(options.sprintTest),
  };
}

export function startRoomCountdown(room: InternalRoom, nowMs: number, seconds = 3): void {
  fillBotRacers(room);
  room.phase = 'countdown';
  room.countdownSeconds = seconds;
  room.countdownEndsAt = nowMs + seconds * 1000;
  room.raceStartAt = null;
  room.nextFinishRank = 1;

  for (const r of room.racers) {
    r.progress = 0;
    r.wpm = 0;
    r.combo = 0;
    r.turbo = false;
    r.finishedRank = null;
    r.finishTimeMs = null;
    if (!r.isBot) {
      r.accuracy = 100;
    }
  }
}

export function tickRoom(room: InternalRoom, nowMs: number): boolean {
  let changed = false;

  if (room.phase === 'countdown' && room.countdownEndsAt !== null) {
    const remainingMs = Math.max(0, room.countdownEndsAt - nowMs);
    const nextSec = Math.ceil(remainingMs / 1000);
    if (nextSec !== room.countdownSeconds) {
      room.countdownSeconds = nextSec;
      changed = true;
    }
    if (remainingMs <= 0) {
      room.phase = 'racing';
      room.countdownSeconds = 0;
      room.raceStartAt = nowMs;
      changed = true;
    }
  }

  if (room.phase === 'racing' && room.raceStartAt !== null) {
    const elapsedMs = Math.max(0, nowMs - room.raceStartAt);
    const elapsedSec = elapsedMs / 1000;
    const promptLen = Math.max(15, room.prompt.length);

    for (const racer of room.racers) {
      if (!racer.isBot || racer.finishedRank !== null) continue;
      const behavior = room.botBehaviors.get(racer.id);
      if (!behavior) continue;

      // Smooth natural cadence oscillation (0.88x to 1.14x of targetWpm)
      const wave =
        Math.sin(elapsedSec * behavior.burstFreq + behavior.phaseOffset) * 0.13 +
        Math.cos(elapsedSec * 0.45 + behavior.phaseOffset) * 0.05;
      const effectiveWpm = Math.max(18, behavior.targetWpm * (1 + wave));
      const charsPerSec = (effectiveWpm * 5) / 60;
      const expectedChars = charsPerSec * elapsedSec;
      const nextProgress = Math.min(1, expectedChars / promptLen);

      if (Math.abs(nextProgress - racer.progress) > 0.002 || nextProgress >= 1) {
        racer.progress = nextProgress;
        racer.wpm = Math.round(effectiveWpm);
        racer.combo = Math.floor(elapsedSec * 3.2) % 18;
        racer.turbo = isTurboActive(racer.combo) || wave > 0.1;

        if (nextProgress >= 1) {
          racer.progress = 1;
          racer.finishedRank = room.nextFinishRank++;
          racer.finishTimeMs = elapsedMs;
          racer.turbo = false;
        }
        changed = true;
      }
    }

    const allFinished = room.racers.every((r) => r.finishedRank !== null);
    if (allFinished) {
      room.phase = 'finished';
      changed = true;
    }
  }

  return changed;
}

export function applyRacerProgress(
  room: InternalRoom,
  playerId: string,
  progress: number,
  wpm: number,
  accuracy: number,
  combo: number,
  nowMs: number,
): boolean {
  if (room.phase !== 'racing') return false;
  const racer = room.racers.find((r) => r.id === playerId);
  if (!racer || racer.finishedRank !== null) return false;

  const clampedProgress = Math.max(0, Math.min(1, progress));
  racer.progress = clampedProgress;
  racer.wpm = Math.max(0, Math.min(260, Math.round(wpm)));
  racer.accuracy = Math.max(0, Math.min(100, Math.round(accuracy)));
  racer.combo = Math.max(0, Math.round(combo));
  racer.turbo = isTurboActive(racer.combo);

  if (clampedProgress >= 1) {
    racer.progress = 1;
    racer.finishedRank = room.nextFinishRank++;
    racer.finishTimeMs = room.raceStartAt ? Math.max(100, nowMs - room.raceStartAt) : 1000;
    racer.turbo = false;
  }

  return true;
}

export function toRoomSnapshot(room: InternalRoom): RoomSnapshot {
  return {
    roomCode: room.roomCode,
    isPrivate: room.isPrivate,
    phase: room.phase,
    language: room.language,
    distance: room.distance,
    prompt: room.prompt,
    countdownSeconds: room.countdownSeconds,
    raceStartAt: room.raceStartAt,
    racers: room.racers.map((r) => ({ ...r })),
  };
}
