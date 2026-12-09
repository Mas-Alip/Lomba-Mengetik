import { RacerState } from './types';

export const TURBO_COMBO_THRESHOLD = 12;

export interface TypingSessionState {
  prompt: string;
  words: string[]; // Each word includes trailing space except the final word
  wordIndex: number;
  currentInput: string;
  completedChars: number;
  totalKeystrokes: number;
  correctKeystrokes: number;
  errorCount: number;
  combo: number;
  maxCombo: number;
  startedAtMs: number | null;
  finishedAtMs: number | null;
}

/**
 * Splits a prompt into word tokens where every non-final word retains its trailing space.
 * Example: "Kancil lari cepat." -> ["Kancil ", "lari ", "cepat."]
 */
export function splitPromptIntoTokens(prompt: string): string[] {
  const trimmed = prompt.trim();
  if (!trimmed) return [];
  const rawWords = trimmed.split(/\s+/);
  return rawWords.map((word, index) =>
    index < rawWords.length - 1 ? `${word} ` : word,
  );
}

export function createTypingSession(prompt: string): TypingSessionState {
  const tokens = splitPromptIntoTokens(prompt);
  return {
    prompt: tokens.join(''),
    words: tokens,
    wordIndex: 0,
    currentInput: '',
    completedChars: 0,
    totalKeystrokes: 0,
    correctKeystrokes: 0,
    errorCount: 0,
    combo: 0,
    maxCombo: 0,
    startedAtMs: null,
    finishedAtMs: null,
  };
}

export interface TypingStepResult {
  nextState: TypingSessionState;
  event: 'none' | 'correct' | 'error' | 'word_complete' | 'race_complete' | 'backspace';
}

/**
 * Processes an updated input string for the currently active word token.
 * Designed to work seamlessly with desktop physical keyboards, mobile virtual keyboards,
 * and automated test input.
 */
export function applyInputChange(
  state: TypingSessionState,
  rawNextInput: string,
  nowMs: number,
): TypingStepResult {
  if (state.finishedAtMs !== null || state.words.length === 0) {
    return { nextState: state, event: 'none' };
  }

  const targetWord = state.words[state.wordIndex];
  if (!targetWord) {
    return { nextState: state, event: 'none' };
  }

  const startedAtMs = state.startedAtMs ?? nowMs;
  const prevInput = state.currentInput;
  // Cap runaway wrong input to keep UI readable
  const maxLen = targetWord.length + 6;
  const nextInput = rawNextInput.slice(0, maxLen);

  if (nextInput === prevInput) {
    return { nextState: state, event: 'none' };
  }

  // Exact word match!
  if (nextInput === targetWord) {
    const isFinalWord = state.wordIndex >= state.words.length - 1;
    const addedChars = Math.max(0, nextInput.length - prevInput.length);
    const nextCombo = state.combo + Math.max(1, addedChars);
    const nextCompleted = state.completedChars + targetWord.length;

    const nextState: TypingSessionState = {
      ...state,
      wordIndex: isFinalWord ? state.wordIndex : state.wordIndex + 1,
      currentInput: isFinalWord ? targetWord : '',
      completedChars: nextCompleted,
      totalKeystrokes: state.totalKeystrokes + Math.max(1, addedChars),
      correctKeystrokes: state.correctKeystrokes + Math.max(1, addedChars),
      combo: nextCombo,
      maxCombo: Math.max(state.maxCombo, nextCombo),
      startedAtMs,
      finishedAtMs: isFinalWord ? nowMs : null,
    };

    return {
      nextState,
      event: isFinalWord ? 'race_complete' : 'word_complete',
    };
  }

  // Backspace / deletion
  if (nextInput.length < prevInput.length) {
    return {
      nextState: {
        ...state,
        currentInput: nextInput,
        startedAtMs,
      },
      event: 'backspace',
    };
  }

  // Character addition (supports single key or rapid paste/IME delta)
  const deltaLen = nextInput.length - prevInput.length;
  const isPrefixValid = targetWord.startsWith(nextInput);

  if (isPrefixValid) {
    const nextCombo = state.combo + deltaLen;
    return {
      nextState: {
        ...state,
        currentInput: nextInput,
        totalKeystrokes: state.totalKeystrokes + deltaLen,
        correctKeystrokes: state.correctKeystrokes + deltaLen,
        combo: nextCombo,
        maxCombo: Math.max(state.maxCombo, nextCombo),
        startedAtMs,
      },
      event: 'correct',
    };
  }

  // Typo occurred
  return {
    nextState: {
      ...state,
      currentInput: nextInput,
      totalKeystrokes: state.totalKeystrokes + deltaLen,
      errorCount: state.errorCount + deltaLen,
      combo: 0,
      startedAtMs,
    },
    event: 'error',
  };
}

/**
 * Computes how many characters in currentInput cleanly match the start of targetWord.
 */
export function getMatchedPrefixLength(currentInput: string, targetWord: string): number {
  let matched = 0;
  const limit = Math.min(currentInput.length, targetWord.length);
  for (let i = 0; i < limit; i++) {
    if (currentInput[i] === targetWord[i]) {
      matched++;
    } else {
      break;
    }
  }
  return matched;
}

export function getEffectiveCompletedChars(state: TypingSessionState): number {
  if (state.finishedAtMs !== null) {
    return state.prompt.length;
  }
  const targetWord = state.words[state.wordIndex] ?? '';
  const matchedInCurrent = getMatchedPrefixLength(state.currentInput, targetWord);
  return Math.min(state.prompt.length, state.completedChars + matchedInCurrent);
}

export function calculateProgress(state: TypingSessionState): number {
  if (state.prompt.length === 0) return 0;
  if (state.finishedAtMs !== null) return 1;
  return Math.min(1, Math.max(0, getEffectiveCompletedChars(state) / state.prompt.length));
}

export function calculateWpm(
  effectiveChars: number,
  elapsedMs: number,
): number {
  if (effectiveChars <= 0 || elapsedMs <= 250) return 0;
  const minutes = elapsedMs / 60000;
  const words = effectiveChars / 5;
  return Math.min(260, Math.round(words / minutes));
}

export function calculateAccuracy(
  correctKeystrokes: number,
  totalKeystrokes: number,
): number {
  if (totalKeystrokes <= 0) return 100;
  return Math.max(0, Math.min(100, Math.round((correctKeystrokes / totalKeystrokes) * 100)));
}

export function isTurboActive(combo: number): boolean {
  return combo >= TURBO_COMBO_THRESHOLD;
}

/**
 * Ranks racers by finish order first, then by current progress descending.
 */
export function sortRacersByStanding(racers: RacerState[]): RacerState[] {
  return [...racers].sort((a, b) => {
    if (a.finishedRank !== null && b.finishedRank !== null) {
      return a.finishedRank - b.finishedRank;
    }
    if (a.finishedRank !== null) return -1;
    if (b.finishedRank !== null) return 1;
    return b.progress - a.progress;
  });
}

export function getPlayerStanding(racers: RacerState[], playerId: string): number {
  const sorted = sortRacersByStanding(racers);
  const idx = sorted.findIndex((r) => r.id === playerId);
  return idx >= 0 ? idx + 1 : 1;
}
