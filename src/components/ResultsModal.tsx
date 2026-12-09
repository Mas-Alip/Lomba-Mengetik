import { Trophy, RotateCcw, Home } from 'lucide-react';
import { sortRacersByStanding } from '../game/typingEngine';
import { PersonalRecord, RacerState } from '../game/types';
import { AnimalPortrait } from './AnimalPortrait';

interface ResultsModalProps {
  racers: RacerState[];
  localPlayerId: string | null;
  record: PersonalRecord;
  onRematch: () => void;
  onBackToMenu: () => void;
}

export function ResultsModal({
  racers,
  localPlayerId,
  record,
  onRematch,
  onBackToMenu,
}: ResultsModalProps) {
  const standings = sortRacersByStanding(racers);
  const myIndex = standings.findIndex((r) => r.id === localPlayerId);
  const myRacer = myIndex >= 0 ? standings[myIndex] : standings[0];
  const myRank = myRacer?.finishedRank ?? (myIndex >= 0 ? myIndex + 1 : 1);
  const won = myRank === 1;
  const timeSec =
    myRacer?.finishTimeMs !== null && myRacer?.finishTimeMs !== undefined
      ? (myRacer.finishTimeMs / 1000).toFixed(1)
      : '—';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="results-title"
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#0B2415]/75"
    >
      <div className="w-full max-w-xl bg-[#FAF6EE] text-[#17201B] rounded-2xl border-2 border-[#164229] shadow-2xl p-5 sm:p-7">
        <div className="flex items-center gap-4 pb-4 border-b border-[#DED4C2]">
          <div
            className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 ${
              won ? 'bg-[#FDE68A] text-[#92400E]' : 'bg-[#E3EDE7] text-[#174D2E]'
            }`}
          >
            <Trophy className="w-7 h-7" />
          </div>
          <div>
            <h2 id="results-title" className="font-display text-2xl sm:text-3xl font-extrabold">
              {won ? 'Juara Pertama!' : `Finis di Posisi #${myRank}`}
            </h2>
            <p className="text-xs sm:text-sm text-[#526258] mt-0.5">
              Rekor pribadi terbaik Anda: <strong className="tabular-nums">{record.bestWpm} KPM</strong>
            </p>
          </div>
        </div>

        {/* 3 Mastery Stat Tiles */}
        <div className="grid grid-cols-3 gap-3 my-4 tabular-nums">
          <div className="bg-white rounded-xl border border-[#DDD3C1] p-3 text-center">
            <div className="text-[11px] uppercase tracking-wider text-[#5A6B61] font-semibold">
              Kecepatan
            </div>
            <div className="font-display text-2xl font-extrabold text-[#174D2E] mt-0.5">
              {myRacer?.wpm ?? 0} <span className="text-xs font-semibold">KPM</span>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-[#DDD3C1] p-3 text-center">
            <div className="text-[11px] uppercase tracking-wider text-[#5A6B61] font-semibold">
              Akurasi
            </div>
            <div className="font-display text-2xl font-extrabold text-[#17201B] mt-0.5">
              {myRacer?.accuracy ?? 100}%
            </div>
          </div>
          <div className="bg-white rounded-xl border border-[#DDD3C1] p-3 text-center">
            <div className="text-[11px] uppercase tracking-wider text-[#5A6B61] font-semibold">
              Waktu
            </div>
            <div className="font-display text-2xl font-extrabold text-[#17201B] mt-0.5">
              {timeSec}d
            </div>
          </div>
        </div>

        {/* Podium Standings List */}
        <div className="space-y-2 mb-5">
          {standings.map((racer, idx) => {
            const isMe = racer.id === localPlayerId;
            const rankNum = racer.finishedRank ?? idx + 1;
            return (
              <div
                key={racer.id}
                className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border text-sm tabular-nums ${
                  isMe
                    ? 'bg-[#E9F5EE] border-[#1E663D] font-semibold'
                    : 'bg-white border-[#E4DBCB]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-display font-bold w-6 text-center text-[#174D2E]">
                    #{rankNum}
                  </span>
                  <AnimalPortrait animal={racer.animal} className="w-8 h-8 shrink-0" />
                  <span className="truncate">
                    {racer.name} {isMe ? '(Anda)' : ''}
                  </span>
                </div>
                <div className="text-xs sm:text-sm text-[#4B5B51] shrink-0">
                  {racer.wpm} KPM · {racer.accuracy}%
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onRematch}
            className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-[#E59A1A] hover:bg-[#D18810] text-[#17201B] font-display text-base font-extrabold transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Balap Lagi</span>
          </button>

          <button
            type="button"
            onClick={onBackToMenu}
            className="inline-flex items-center justify-center gap-2 py-3 px-5 rounded-xl border border-[#CFC5B2] bg-white hover:bg-[#F3ECE0] text-sm font-semibold text-[#17201B] transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>Menu Utama</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onBackToMenu: () => void;
}

export function PauseModal({ onResume, onRestart, onBackToMenu }: PauseModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#0B2415]/75"
    >
      <div className="w-full max-w-sm bg-[#FAF6EE] text-[#17201B] rounded-2xl border-2 border-[#164229] shadow-2xl p-6 text-center">
        <h2 id="pause-title" className="font-display text-2xl font-extrabold mb-1">
          Balapan Dijeda
        </h2>
        <p className="text-sm text-[#526258] mb-5">
          Tarik napas sejenak sebelum kembali memacu jari.
        </p>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3 px-5 rounded-xl bg-[#E59A1A] hover:bg-[#D18810] text-[#17201B] font-display font-extrabold transition-colors cursor-pointer"
          >
            Lanjutkan
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2.5 px-5 rounded-xl bg-white border border-[#CFC5B2] hover:bg-[#F3ECE0] text-sm font-semibold transition-colors cursor-pointer"
          >
            Ulangi Balapan
          </button>
          <button
            type="button"
            onClick={onBackToMenu}
            className="w-full py-2.5 px-5 rounded-xl bg-white border border-[#CFC5B2] hover:bg-[#F3ECE0] text-sm font-semibold text-[#526258] transition-colors cursor-pointer"
          >
            Kembali ke Menu
          </button>
        </div>
      </div>
    </div>
  );
}
