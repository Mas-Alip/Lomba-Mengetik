import { User } from 'firebase/auth';
import { LogIn, LogOut, Trophy } from 'lucide-react';
import { ANIMALS } from '../game/prompts';
import { AnimalId, PersonalRecord, RaceDistance, RaceLanguage } from '../game/types';
import { AnimalPortrait } from './AnimalPortrait';

export type StartMode = 'quick' | 'create' | 'join';

interface TitleScreenProps {
  user: User | null;
  authReady: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenLeaderboard: () => void;
  playerName: string;
  onPlayerNameChange: (val: string) => void;
  selectedAnimal: AnimalId;
  onSelectAnimal: (animal: AnimalId) => void;
  mode: StartMode;
  onModeChange: (mode: StartMode) => void;
  roomCodeInput: string;
  onRoomCodeInputChange: (val: string) => void;
  language: RaceLanguage;
  onLanguageChange: (lang: RaceLanguage) => void;
  distance: RaceDistance;
  onDistanceChange: (dist: RaceDistance) => void;
  errorMessage: string | null;
  connecting: boolean;
  record: PersonalRecord;
  onStart: () => void;
}

export function TitleScreen({
  user,
  authReady,
  onSignIn,
  onSignOut,
  onOpenLeaderboard,
  playerName,
  onPlayerNameChange,
  selectedAnimal,
  onSelectAnimal,
  mode,
  onModeChange,
  roomCodeInput,
  onRoomCodeInputChange,
  language,
  onLanguageChange,
  distance,
  onDistanceChange,
  errorMessage,
  connecting,
  record,
  onStart,
}: TitleScreenProps) {
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onStart();
  };

  const needsLoginForMode = (mode === 'create' || mode === 'join') && !user;

  return (
    <div className="relative z-10 flex flex-col justify-between min-h-screen w-full px-4 py-5 sm:px-8 sm:py-6 pointer-events-none">
      {/* Top Negative-Space Title Emblem & Auth Controls */}
      <div className="max-w-5xl w-full mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
        <div className="pointer-events-auto">
          <div className="inline-flex items-center gap-3 bg-[#102E1C]/90 px-4 py-2.5 rounded-2xl border border-white/15 shadow-lg">
            <svg viewBox="0 0 44 44" className="w-10 h-10 shrink-0" aria-hidden="true">
              <circle cx="22" cy="22" r="20" fill="#E59A1A" />
              <path
                d="M14 27 L17 15 L22 20 L27 15 L30 27 Z"
                fill="#FAF6EE"
                stroke="#17201B"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <rect x="13" y="28" width="18" height="4" rx="2" fill="#17201B" />
            </svg>
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#FAF6EE] leading-none">
                Lomba Ketik Satwa
              </h1>
              <p className="text-xs sm:text-sm text-[#D2E8D9] mt-1">
                Balapan mengetik online real-time bersama pelari rimba
              </p>
            </div>
          </div>
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {record.racesCompleted > 0 && (
            <div className="bg-[#102E1C]/90 px-3.5 py-2 rounded-xl border border-white/15 text-[#FAF6EE] text-xs sm:text-sm tabular-nums flex items-center gap-2.5">
              <span>
                Rekor: <strong className="text-[#FBBF24]">{record.bestWpm} KPM</strong>
              </span>
              <span aria-hidden="true" className="text-white/40">
                ·
              </span>
              <span>
                Menang: <strong>{record.wins}</strong>/{record.racesCompleted}
              </span>
            </div>
          )}

          {authReady && user ? (
            <>
              <button
                type="button"
                onClick={onOpenLeaderboard}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FAF6EE] hover:bg-[#EFE7D6] text-[#17201B] text-xs sm:text-sm font-semibold border border-[#164229] shadow-sm cursor-pointer whitespace-nowrap shrink-0"
              >
                <Trophy className="w-4 h-4 text-[#D97706]" aria-hidden="true" />
                <span>Papan Skor</span>
              </button>
              <button
                type="button"
                onClick={onSignOut}
                aria-label="Keluar akun Google"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#102E1C]/90 hover:bg-[#1A442B] text-[#FAF6EE] text-xs sm:text-sm font-medium border border-white/15 cursor-pointer whitespace-nowrap shrink-0"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span>Keluar</span>
              </button>
            </>
          ) : authReady ? (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FAF6EE] hover:bg-[#EFE7D6] text-[#17201B] text-xs sm:text-sm font-bold border border-[#164229] shadow-sm cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogIn className="w-4 h-4 text-[#174D2E]" aria-hidden="true" />
              <span>Masuk dengan Google</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* Main Setup Card */}
      <div className="max-w-3xl w-full mx-auto my-auto py-4">
        <form
          onSubmit={handleSubmit}
          className="pointer-events-auto bg-[#FAF6EE] text-[#17201B] rounded-2xl border-2 border-[#164229] shadow-2xl p-5 sm:p-6"
        >
          {/* Mode Segmented Tabs */}
          <div
            role="tablist"
            aria-label="Mode Balapan"
            className="grid grid-cols-3 gap-1.5 p-1 bg-[#EAE2D2] rounded-xl mb-5"
          >
            {(
              [
                { id: 'quick', label: user ? 'Balap Online' : 'Balap Cepat' },
                { id: 'create', label: 'Buat Ruang' },
                { id: 'join', label: 'Gabung Ruang' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={mode === item.id}
                onClick={() => onModeChange(item.id)}
                className={`py-2 px-2 sm:px-3 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === item.id
                    ? 'bg-[#174D2E] text-[#FAF6EE] shadow-sm'
                    : 'text-[#37473E] hover:text-[#17201B]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Player Name & Room Code Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
            <div>
              <label
                htmlFor="player-name-input"
                className="block text-xs font-semibold text-[#47574E] mb-1.5"
              >
                Nama Pembalap
              </label>
              <input
                id="player-name-input"
                type="text"
                maxLength={20}
                value={playerName}
                onChange={(e) => onPlayerNameChange(e.target.value)}
                placeholder="Masukkan nama Anda"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#CFC5B2] text-sm font-medium text-[#17201B] focus:outline-none focus:ring-2 focus:ring-[#1E663D]"
              />
            </div>

            {mode === 'join' ? (
              <div>
                <label
                  htmlFor="room-code-input"
                  className="block text-xs font-semibold text-[#47574E] mb-1.5"
                >
                  Kode Ruang Teman
                </label>
                <input
                  id="room-code-input"
                  type="text"
                  maxLength={16}
                  value={roomCodeInput}
                  onChange={(e) => onRoomCodeInputChange(e.target.value.toUpperCase())}
                  placeholder="Contoh: KANCIL-412"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#CFC5B2] text-sm font-mono-code font-semibold uppercase text-[#17201B] focus:outline-none focus:ring-2 focus:ring-[#1E663D]"
                />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="block text-xs font-semibold text-[#47574E] mb-1.5">
                    Bahasa Teks
                  </span>
                  <div className="grid grid-cols-2 gap-1 p-1 bg-[#EAE2D2] rounded-xl">
                    {(
                      [
                        { id: 'id', label: 'ID' },
                        { id: 'en', label: 'EN' },
                      ] as const
                    ).map((lang) => (
                      <button
                        key={lang.id}
                        type="button"
                        onClick={() => onLanguageChange(lang.id)}
                        className={`py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          language === lang.id
                            ? 'bg-white text-[#17201B] shadow-sm'
                            : 'text-[#47574E]'
                        }`}
                      >
                        {lang.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-[#47574E] mb-1.5">
                    Jarak Lomba
                  </span>
                  <select
                    aria-label="Jarak Lomba"
                    value={distance}
                    onChange={(e) => onDistanceChange(e.target.value as RaceDistance)}
                    className="w-full px-2.5 py-2.5 rounded-xl bg-white border border-[#CFC5B2] text-xs font-semibold text-[#17201B] focus:outline-none focus:ring-2 focus:ring-[#1E663D]"
                  >
                    <option value="pendek">Pendek</option>
                    <option value="standar">Standar</option>
                    <option value="maraton">Maraton</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* Animal Picker */}
          <div className="mb-5">
            <span className="block text-xs font-semibold text-[#47574E] mb-2">
              Pilih Satwa Pembalap
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {ANIMALS.map((animal) => {
                const selected = selectedAnimal === animal.id;
                return (
                  <button
                    key={animal.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onSelectAnimal(animal.id)}
                    className={`flex flex-col items-center text-center p-3 rounded-xl border-2 transition-transform cursor-pointer ${
                      selected
                        ? 'bg-[#E9F5EE] border-[#1E663D] shadow-sm scale-[1.01]'
                        : 'bg-white border-[#DDD3C1] hover:border-[#9EB8A8]'
                    }`}
                  >
                    <AnimalPortrait animal={animal.id} className="w-12 h-12 mb-2" />
                    <span className="font-display text-sm font-bold text-[#17201B] leading-tight">
                      {animal.name}
                    </span>
                    <span className="text-[11px] text-[#56665D] mt-1 leading-snug">
                      {animal.tagline}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {needsLoginForMode && (
            <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-[#FEF3C7] border border-[#F59E0B] text-xs sm:text-sm font-medium text-[#92400E]">
              Mode Ruang Online membutuhkan akun Google agar balapan Anda tersinkronisasi antar perangkat.
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="mb-4 px-3.5 py-2.5 rounded-xl bg-[#FEE2E2] border border-[#F87171] text-xs sm:text-sm font-medium text-[#991B1B]"
            >
              {errorMessage}
            </div>
          )}

          {/* Primary Start CTA */}
          <button
            type="submit"
            data-start="true"
            disabled={connecting}
            className="w-full py-3.5 px-6 rounded-xl bg-[#E59A1A] hover:bg-[#D18810] active:translate-y-px text-[#17201B] font-display text-base sm:text-lg font-extrabold tracking-tight shadow-md transition-colors cursor-pointer disabled:opacity-60"
          >
            {connecting
              ? 'Menghubungkan ke Arena...'
              : needsLoginForMode
                ? 'Masuk Google & Lanjutkan'
                : mode === 'create'
                  ? 'Buat Ruang Balapan'
                  : mode === 'join'
                    ? 'Gabung ke Ruang'
                    : user
                      ? 'Cari Lawan Online'
                      : 'Mulai Balapan Sekarang'}
          </button>
        </form>
      </div>

      {/* Bottom Safe-Margin Control Hint */}
      <div className="text-center text-xs text-[#E5F2EA]/90 font-medium pb-1">
        Ketik Kata · Spasi Lanjut Kata · Esc Jeda · Masuk Google untuk Ruang Online
      </div>
    </div>
  );
}
