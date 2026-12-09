import { useEffect, useRef } from 'react';
import { Volume2, VolumeX, Pause, LogOut, Flame } from 'lucide-react';
import {
  getMatchedPrefixLength,
  isTurboActive,
  TypingSessionState,
} from '../game/typingEngine';
import { RoomPhase } from '../game/types';

interface TypingArenaProps {
  session: TypingSessionState;
  phase: RoomPhase;
  countdownSeconds: number;
  wpm: number;
  accuracy: number;
  standing: number;
  totalRacers: number;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onLeave: () => void;
  onInputChange: (nextValue: string) => void;
}

export function TypingArena({
  session,
  phase,
  countdownSeconds,
  wpm,
  accuracy,
  standing,
  totalRacers,
  muted,
  onToggleMute,
  onPause,
  onLeave,
  onInputChange,
}: TypingArenaProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (phase === 'racing') {
      inputRef.current?.focus();
    }
  }, [phase, session.wordIndex]);

  const targetWord = session.words[session.wordIndex] ?? '';
  const matchedLen = getMatchedPrefixLength(session.currentInput, targetWord);
  const hasTypo = session.currentInput.length > matchedLen;
  const turbo = isTurboActive(session.combo);

  const focusInput = () => {
    if (phase === 'racing') {
      inputRef.current?.focus();
    }
  };

  return (
    <div className="w-full max-w-5xl mx-auto px-3 sm:px-6 pb-4 pt-2 flex flex-col gap-3">
      {/* Compact Perimeter HUD Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#102E1C] text-[#FAF6EE] px-4 py-2.5 rounded-xl border border-white/15 shadow-md">
        <div className="flex items-center gap-5 sm:gap-7 tabular-nums">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-[#A9C9B6] font-semibold">
              Kecepatan
            </div>
            <div className="font-display text-xl sm:text-2xl font-extrabold leading-tight">
              <span data-testid="hud-wpm">{wpm}</span>{' '}
              <span className="text-xs font-semibold text-[#D2E8D9]">KPM</span>
            </div>
          </div>

          <div>
            <div className="text-[11px] uppercase tracking-wider text-[#A9C9B6] font-semibold">
              Akurasi
            </div>
            <div className="font-display text-xl sm:text-2xl font-extrabold leading-tight">
              <span data-testid="hud-accuracy">{accuracy}</span>%
            </div>
          </div>

          <div>
            <div className="text-[11px] uppercase tracking-wider text-[#A9C9B6] font-semibold">
              Kombo
            </div>
            <div
              className={`font-display text-xl sm:text-2xl font-extrabold leading-tight flex items-center gap-1 ${
                turbo ? 'text-[#FBBF24]' : 'text-[#FAF6EE]'
              }`}
            >
              <span data-testid="hud-combo">{session.combo}</span>
              {turbo && <Flame className="w-4 h-4 text-[#FBBF24]" aria-hidden="true" />}
            </div>
          </div>

          <div>
            <div className="text-[11px] uppercase tracking-wider text-[#A9C9B6] font-semibold">
              Posisi
            </div>
            <div className="font-display text-xl sm:text-2xl font-extrabold leading-tight">
              #{standing}
              <span className="text-xs font-semibold text-[#A9C9B6]">/{totalRacers}</span>
            </div>
          </div>
        </div>

        {/* Utility Buttons */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            tabIndex={-1}
            aria-label={muted ? 'Nyalakan suara' : 'Bisukan suara'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="w-10 h-10 inline-flex items-center justify-center rounded-lg bg-[#1A442B] hover:bg-[#235838] text-[#FAF6EE] transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Jeda balapan"
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            className="w-10 h-10 inline-flex items-center justify-center rounded-lg bg-[#1A442B] hover:bg-[#235838] text-[#FAF6EE] transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Kembali ke menu utama"
            onClick={(e) => {
              e.currentTarget.blur();
              onLeave();
            }}
            className="h-10 px-3 inline-flex items-center gap-1.5 rounded-lg bg-[#1A442B] hover:bg-[#235838] text-xs font-semibold text-[#FAF6EE] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Menu</span>
          </button>
        </div>
      </div>

      {/* Typing Prompt Paper Deck */}
      <div
        onClick={focusInput}
        className="relative bg-[#FAF6EE] text-[#17201B] rounded-2xl border-2 border-[#164229] shadow-xl p-4 sm:p-6 cursor-text"
      >
        {/* Countdown Notice */}
        {phase === 'countdown' && (
          <div
            data-testid="countdown-banner"
            className="mb-3 px-4 py-2 rounded-xl bg-[#FEF3C7] border border-[#F59E0B] text-center font-display text-base sm:text-lg font-extrabold text-[#92400E]"
          >
            Bersiap di Garis Awal... {countdownSeconds > 0 ? countdownSeconds : 'LARI!'}
          </div>
        )}

        {/* Word-by-Word Prompt Display */}
        <div
          data-testid="typing-prompt"
          className="font-mono-code text-lg sm:text-xl leading-relaxed tracking-tight select-none mb-4 break-words"
        >
          {session.words.map((word, idx) => {
            if (idx < session.wordIndex || session.finishedAtMs !== null) {
              return (
                <span key={idx} className="text-[#15803D]">
                  {word}
                </span>
              );
            }

            if (idx === session.wordIndex) {
              const matchedPart = word.slice(0, matchedLen);
              const wrongOverlay = hasTypo
                ? session.currentInput.slice(matchedLen)
                : '';
              const remainingPart = word.slice(matchedLen);

              return (
                <span
                  key={idx}
                  className="bg-[#EFE7D6] rounded px-0.5 underline decoration-2 decoration-[#E59A1A] underline-offset-4"
                >
                  <span className="text-[#15803D]">{matchedPart}</span>
                  {wrongOverlay && (
                    <span className="bg-[#FEE2E2] text-[#B91C1C] rounded-sm">
                      {wrongOverlay}
                    </span>
                  )}
                  <span className="inline-block w-[2px] h-[1.15em] align-middle bg-[#17201B] animate-caret mx-[1px]" />
                  <span className="text-[#17201B]">{remainingPart}</span>
                </span>
              );
            }

            return (
              <span key={idx} className="text-[#627067]">
                {word}
              </span>
            );
          })}
        </div>

        {/* Active Word Input Box */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex-1">
            <label htmlFor="typing-race-input" className="sr-only">
              Ketik kata aktif di sini
            </label>
            <input
              ref={inputRef}
              id="typing-race-input"
              data-testid="typing-input"
              type="text"
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              disabled={phase !== 'racing' || session.finishedAtMs !== null}
              value={session.currentInput}
              onChange={(e) => onInputChange(e.target.value)}
              placeholder={
                phase === 'countdown'
                  ? 'Tunggu aba-aba mulai...'
                  : `Ketik: "${targetWord.trim()}"`
              }
              className={`w-full px-4 py-3 rounded-xl font-mono-code text-base sm:text-lg border-2 transition-colors focus:outline-none ${
                hasTypo
                  ? 'bg-[#FEF2F2] border-[#DC2626] text-[#991B1B]'
                  : 'bg-white border-[#CFC5B2] focus:border-[#1E663D] text-[#17201B]'
              }`}
            />
          </div>

          <div className="text-xs font-medium text-[#55665C] shrink-0 sm:w-44">
            {hasTypo
              ? 'Perbaiki huruf yang salah dengan Backspace'
              : turbo
                ? 'Kombo Turbo aktif! Satwa melaju lebih kencang.'
                : 'Ketik tepat termasuk spasi antar kata.'}
          </div>
        </div>
      </div>
    </div>
  );
}
