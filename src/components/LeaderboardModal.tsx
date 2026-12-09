import { useEffect, useState } from 'react';
import { Trophy, X } from 'lucide-react';
import { fetchTopLeaderboard, LeaderboardRow } from '../game/firestoreRaceService';
import { AnimalPortrait } from './AnimalPortrait';

interface LeaderboardModalProps {
  currentUid: string | null;
  onClose: () => void;
}

export function LeaderboardModal({ currentUid, onClose }: LeaderboardModalProps) {
  const [rows, setRows] = useState<LeaderboardRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchTopLeaderboard()
      .then((list) => {
        if (!active) return;
        setRows(list);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Gagal memuat papan skor.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="leaderboard-title"
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#0B2415]/80"
    >
      <div className="w-full max-w-lg bg-[#FAF6EE] text-[#17201B] rounded-2xl border-2 border-[#164229] shadow-2xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-[#DED4C2]">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-6 h-6 text-[#D97706]" aria-hidden="true" />
            <h2 id="leaderboard-title" className="font-display text-xl sm:text-2xl font-extrabold">
              Papan Skor Global
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup papan skor"
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg bg-white border border-[#CFC5B2] hover:bg-[#EFE7D6] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="my-4 max-h-[55vh] overflow-y-auto space-y-2">
          {loading ? (
            <div className="py-8 text-center text-sm text-[#526258]">
              Memuat peringkat tercepat...
            </div>
          ) : error ? (
            <div className="py-6 text-center text-sm text-[#991B1B]">{error}</div>
          ) : rows.length === 0 ? (
            <div className="py-8 text-center text-sm text-[#526258]">
              Belum ada rekor tersimpan. Selesaikan balapan online pertama Anda!
            </div>
          ) : (
            rows.map((row, idx) => {
              const isMe = row.uid === currentUid;
              return (
                <div
                  key={row.uid}
                  className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border text-sm tabular-nums ${
                    isMe
                      ? 'bg-[#E9F5EE] border-[#1E663D] font-semibold'
                      : 'bg-white border-[#E4DBCB]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-display font-bold w-6 text-center text-[#174D2E]">
                      #{idx + 1}
                    </span>
                    <AnimalPortrait animal={row.animal} className="w-8 h-8 shrink-0" />
                    <div className="min-w-0">
                      <div className="truncate">
                        {row.displayName} {isMe ? '(Anda)' : ''}
                      </div>
                      <div className="text-[11px] text-[#56665D]">
                        Menang {row.wins} · {row.racesCompleted} balapan
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-display font-bold text-[#174D2E]">
                      {row.bestWpm} KPM
                    </div>
                    <div className="text-[11px] text-[#56665D]">{row.bestAccuracy}%</div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
