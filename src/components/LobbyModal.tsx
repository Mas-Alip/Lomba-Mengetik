import { useState } from 'react';
import { Copy, Check, Users } from 'lucide-react';
import { ANIMALS } from '../game/prompts';
import { AnimalId, RoomSnapshot } from '../game/types';
import { AnimalPortrait } from './AnimalPortrait';

interface LobbyModalProps {
  room: RoomSnapshot;
  localPlayerId: string | null;
  onChangeAnimal: (animal: AnimalId) => void;
  onStartRace: () => void;
  onLeave: () => void;
}

export function LobbyModal({
  room,
  localPlayerId,
  onChangeAnimal,
  onStartRace,
  onLeave,
}: LobbyModalProps) {
  const [copied, setCopied] = useState(false);

  const localRacer = room.racers.find((r) => r.id === localPlayerId);
  const isHost = Boolean(localRacer?.isHost);
  const openSlots = Math.max(0, 4 - room.racers.length);

  const handleCopy = () => {
    navigator.clipboard?.writeText(room.roomCode).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="max-w-3xl w-full mx-auto px-4 py-4">
      <div className="bg-[#FAF6EE] text-[#17201B] rounded-2xl border-2 border-[#164229] shadow-xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-[#DED4C2]">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#17201B]">
              Ruang Tunggu Balapan
            </h2>
            <p className="text-xs sm:text-sm text-[#526258] mt-0.5">
              Bagikan kode ruang ke teman atau langsung mulai balapan bersama pelari bot.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="px-3.5 py-2 rounded-xl bg-white border border-[#CFC5B2] font-mono-code text-base font-bold tracking-wider text-[#174D2E]">
              {room.roomCode}
            </div>
            <button
              type="button"
              onClick={handleCopy}
              aria-label="Salin kode ruang"
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#174D2E] hover:bg-[#1E663D] text-[#FAF6EE] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'Tersalin' : 'Salin'}</span>
            </button>
          </div>
        </div>

        {/* Connected Racers List */}
        <div className="my-4">
          <div className="flex items-center justify-between text-xs font-semibold text-[#526258] mb-2.5">
            <span className="inline-flex items-center gap-1.5">
              <Users className="w-4 h-4" />
              Peserta di Garis Awal ({room.racers.length}/4)
            </span>
            <span>
              Bahasa: {room.language.toUpperCase()} · Jarak: {room.distance}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {room.racers.map((racer) => {
              const isMe = racer.id === localPlayerId;
              const profile = ANIMALS.find((a) => a.id === racer.animal);
              return (
                <div
                  key={racer.id}
                  className={`flex items-center gap-3 p-3 rounded-xl border ${
                    isMe
                      ? 'bg-[#E9F5EE] border-[#1E663D]'
                      : 'bg-white border-[#DDD3C1]'
                  }`}
                >
                  <AnimalPortrait animal={racer.animal} className="w-10 h-10 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-sm text-[#17201B] truncate">
                      {racer.name} {isMe ? '(Anda)' : ''}
                    </div>
                    <div className="text-xs text-[#56665D]">
                      {profile?.name} {racer.isHost ? '· Tuan Rumah' : ''}
                    </div>
                  </div>
                </div>
              );
            })}

            {Array.from({ length: openSlots }).map((_, idx) => (
              <div
                key={`open-${idx}`}
                className="flex items-center gap-3 p-3 rounded-xl border border-dashed border-[#CFC5B2] bg-[#F4EFE4] text-xs text-[#6B7A71]"
              >
                Jalur kosong (diisi Pelari Bot otomatis saat mulai)
              </div>
            ))}
          </div>
        </div>

        {/* Quick Animal Switch */}
        <div className="mb-5">
          <span className="block text-xs font-semibold text-[#526258] mb-2">
            Ganti Satwa Anda
          </span>
          <div className="flex flex-wrap gap-2">
            {ANIMALS.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => onChangeAnimal(a.id)}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                  localRacer?.animal === a.id
                    ? 'bg-[#174D2E] text-[#FAF6EE] border-[#174D2E]'
                    : 'bg-white text-[#17201B] border-[#CFC5B2] hover:border-[#1E663D]'
                }`}
              >
                <span>{a.name}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <button
            type="button"
            onClick={onLeave}
            className="px-4 py-2.5 rounded-xl border border-[#CFC5B2] bg-white hover:bg-[#F3ECE0] text-sm font-semibold text-[#37473E] transition-colors cursor-pointer"
          >
            Keluar Ruang
          </button>

          {isHost ? (
            <button
              type="button"
              data-start="true"
              onClick={onStartRace}
              className="px-6 py-3 rounded-xl bg-[#E59A1A] hover:bg-[#D18810] text-[#17201B] font-display text-base font-extrabold shadow-sm transition-colors cursor-pointer"
            >
              Mulai Balapan
            </button>
          ) : (
            <div className="text-sm font-semibold text-[#174D2E] text-center sm:text-right">
              Menunggu tuan rumah memulai balapan...
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
