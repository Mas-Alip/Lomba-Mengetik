import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LobbyModal } from './components/LobbyModal';
import { RaceTrackCanvas } from './components/RaceTrackCanvas';
import { PauseModal, ResultsModal } from './components/ResultsModal';
import { StartMode, TitleScreen } from './components/TitleScreen';
import { TypingArena } from './components/TypingArena';
import {
  applyInputChange,
  calculateAccuracy,
  calculateProgress,
  calculateWpm,
  createTypingSession,
  getEffectiveCompletedChars,
  getPlayerStanding,
  isTurboActive,
  TURBO_COMBO_THRESHOLD,
  TypingSessionState,
} from './game/typingEngine';
import {
  AnimalId,
  ClientMessage,
  GameShellState,
  PersonalRecord,
  RaceDistance,
  RaceLanguage,
  RoomSnapshot,
  ServerMessage,
} from './game/types';
import { soundEngine } from './utils/sound';
import {
  loadPersonalRecord,
  loadPlayerPrefs,
  savePlayerPrefs,
  saveRaceOutcome,
} from './utils/storage';

export default function App() {
  const initialPrefs = useMemo(() => loadPlayerPrefs(), []);
  const [playerName, setPlayerName] = useState(initialPrefs.name);
  const [selectedAnimal, setSelectedAnimal] = useState<AnimalId>(initialPrefs.animal);
  const [muted, setMuted] = useState(initialPrefs.muted);

  const [mode, setMode] = useState<StartMode>('quick');
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [language, setLanguage] = useState<RaceLanguage>('id');
  const [distance, setDistance] = useState<RaceDistance>('standar');
  const [record, setRecord] = useState<PersonalRecord>(() => loadPersonalRecord());

  const [playerId, setPlayerId] = useState<string | null>(null);
  const [room, setRoom] = useState<RoomSnapshot | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);

  const [typingSession, setTypingSession] = useState<TypingSessionState>(() =>
    createTypingSession(''),
  );
  const [nowTick, setNowTick] = useState(() => Date.now());

  const wsRef = useRef<WebSocket | null>(null);
  const pendingMsgRef = useRef<ClientMessage | null>(null);
  const prevPromptRef = useRef<string>('');
  const prevPhaseRef = useRef<string>('');
  const prevCountdownRef = useRef<number>(-1);
  const outcomeSavedRef = useRef<boolean>(false);

  // Check URL parameters (?autostart=1 & ?sprint=1)
  const urlFlags = useMemo(() => {
    if (typeof window === 'undefined') {
      return { autostart: false, sprintTest: false };
    }
    const params = new URLSearchParams(window.location.search);
    return {
      autostart: params.get('autostart') === '1',
      sprintTest: params.get('sprint') === '1',
    };
  }, []);

  // Sync mute state
  useEffect(() => {
    soundEngine.setMuted(muted);
    savePlayerPrefs({ name: playerName, animal: selectedAnimal, muted });
  }, [muted, playerName, selectedAnimal]);

  // Determine overall Game Shell State and mirror to document.body.dataset.state
  const localFinished = typingSession.finishedAtMs !== null;
  const shellState: GameShellState = !room
    ? 'title'
    : paused
      ? 'paused'
      : localFinished || room.phase === 'finished'
        ? 'gameover'
        : 'playing';

  useEffect(() => {
    document.body.dataset.state = shellState;
  }, [shellState]);

  const sendWsMessage = useCallback((msg: ClientMessage) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
      return true;
    }
    pendingMsgRef.current = msg;
    return false;
  }, []);

  // Connect WebSocket once on mount
  useEffect(() => {
    let closedByUnmount = false;
    let reconnectTimer: number | null = null;

    const connect = () => {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        setConnecting(false);
        if (pendingMsgRef.current) {
          ws.send(JSON.stringify(pendingMsgRef.current));
          pendingMsgRef.current = null;
        }
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data as string) as ServerMessage;
          if (msg.type === 'welcome') {
            setPlayerId(msg.playerId);
          } else if (msg.type === 'room_state') {
            setConnecting(false);
            setErrorMessage(null);
            setRoom(msg.room);
          } else if (msg.type === 'error') {
            setConnecting(false);
            setErrorMessage(msg.message);
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = () => {
        if (closedByUnmount) return;
        reconnectTimer = window.setTimeout(connect, 1200);
      };
    };

    connect();

    return () => {
      closedByUnmount = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, []);

  // Reset typing session whenever a new race prompt or countdown begins
  useEffect(() => {
    if (!room) {
      prevPromptRef.current = '';
      prevPhaseRef.current = '';
      prevCountdownRef.current = -1;
      outcomeSavedRef.current = false;
      return;
    }

    // Countdown audio cues
    if (room.phase === 'countdown' && room.countdownSeconds !== prevCountdownRef.current) {
      prevCountdownRef.current = room.countdownSeconds;
      if (room.countdownSeconds > 0) {
        soundEngine.countdownBeep(false);
      }
    }

    if (room.phase === 'racing' && prevPhaseRef.current !== 'racing') {
      soundEngine.countdownBeep(true);
    }

    const isNewCountdown =
      room.phase === 'countdown' && prevPhaseRef.current !== 'countdown';
    if (room.prompt !== prevPromptRef.current || isNewCountdown) {
      prevPromptRef.current = room.prompt;
      outcomeSavedRef.current = false;
      setPaused(false);
      setTypingSession(createTypingSession(room.prompt));
    }

    prevPhaseRef.current = room.phase;
  }, [room]);

  // 250ms live WPM timer while racing
  useEffect(() => {
    if (!room || room.phase !== 'racing' || paused || localFinished) return;
    const id = window.setInterval(() => {
      setNowTick(Date.now());
    }, 250);
    return () => window.clearInterval(id);
  }, [room, paused, localFinished]);

  const handleStart = useCallback(() => {
    setErrorMessage(null);
    const cleanName = playerName.trim() || 'Pembalap';

    if (mode === 'join') {
      const code = roomCodeInput.trim().toUpperCase();
      if (!code) {
        setErrorMessage('Masukkan kode ruang terlebih dahulu untuk bergabung.');
        return;
      }
      setConnecting(true);
      sendWsMessage({
        type: 'join_room',
        roomCode: code,
        name: cleanName,
        animal: selectedAnimal,
      });
      return;
    }

    if (mode === 'create') {
      setConnecting(true);
      sendWsMessage({
        type: 'create_room',
        name: cleanName,
        animal: selectedAnimal,
        language,
        distance,
      });
      return;
    }

    setConnecting(true);
    sendWsMessage({
      type: 'join_quick',
      name: cleanName,
      animal: selectedAnimal,
      language,
      distance,
      sprintTest: urlFlags.sprintTest,
    });
  }, [
    distance,
    language,
    mode,
    playerName,
    roomCodeInput,
    selectedAnimal,
    sendWsMessage,
    urlFlags.sprintTest,
  ]);

  // ?autostart=1 support
  const autostartDoneRef = useRef(false);
  useEffect(() => {
    if (urlFlags.autostart && !autostartDoneRef.current) {
      autostartDoneRef.current = true;
      setConnecting(true);
      sendWsMessage({
        type: 'join_quick',
        name: playerName.trim() || 'Pembalap',
        animal: selectedAnimal,
        language,
        distance,
        sprintTest: urlFlags.sprintTest,
      });
    }
  }, [
    distance,
    language,
    playerName,
    selectedAnimal,
    sendWsMessage,
    urlFlags.autostart,
    urlFlags.sprintTest,
  ]);

  // Keyboard shortcuts: Escape to pause/resume during race, Enter/Space on Title
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (shellState === 'title') {
        const tag = (document.activeElement?.tagName ?? '').toLowerCase();
        if (
          (e.key === 'Enter' || e.key === ' ') &&
          tag !== 'input' &&
          tag !== 'select' &&
          tag !== 'textarea' &&
          tag !== 'button'
        ) {
          e.preventDefault();
          handleStart();
        }
        return;
      }

      if (e.key === 'Escape' && room && room.phase === 'racing' && !localFinished) {
        e.preventDefault();
        setPaused((prev) => !prev);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleStart, localFinished, room, shellState]);

  const handleTypingChange = useCallback(
    (nextValue: string) => {
      if (!room || room.phase !== 'racing' || paused) return;

      const now = Date.now();
      const prevCombo = typingSession.combo;
      const result = applyInputChange(typingSession, nextValue, now);
      if (result.event === 'none') return;

      const nextSession = result.nextState;
      setTypingSession(nextSession);
      setNowTick(now);

      if (result.event === 'error') {
        soundEngine.typo();
      } else if (result.event === 'word_complete') {
        soundEngine.wordComplete();
      } else if (result.event === 'correct') {
        if (prevCombo < TURBO_COMBO_THRESHOLD && nextSession.combo >= TURBO_COMBO_THRESHOLD) {
          soundEngine.turboActivated();
        } else {
          soundEngine.keyClick(nextSession.combo);
        }
      } else if (result.event === 'race_complete') {
        soundEngine.victoryFanfare();
      }

      const elapsedMs = nextSession.startedAtMs
        ? Math.max(100, now - nextSession.startedAtMs)
        : 100;
      const effChars = getEffectiveCompletedChars(nextSession);
      const liveWpm = calculateWpm(effChars, elapsedMs);
      const liveAcc = calculateAccuracy(
        nextSession.correctKeystrokes,
        nextSession.totalKeystrokes,
      );
      const liveProgress = calculateProgress(nextSession);

      // Optimistic local state update for 0ms animal motion
      setRoom((prev) => {
        if (!prev || !playerId) return prev;
        return {
          ...prev,
          racers: prev.racers.map((r) =>
            r.id === playerId
              ? {
                  ...r,
                  progress: liveProgress,
                  wpm: liveWpm,
                  accuracy: liveAcc,
                  combo: nextSession.combo,
                  turbo: isTurboActive(nextSession.combo),
                }
              : r,
          ),
        };
      });

      sendWsMessage({
        type: 'progress_update',
        progress: liveProgress,
        wpm: liveWpm,
        accuracy: liveAcc,
        combo: nextSession.combo,
      });
    },
    [paused, playerId, room, sendWsMessage, typingSession],
  );

  // Persist personal record when local player finishes
  useEffect(() => {
    if (!room || !playerId || outcomeSavedRef.current) return;
    const me = room.racers.find((r) => r.id === playerId);
    if (me && me.finishedRank !== null) {
      outcomeSavedRef.current = true;
      const updated = saveRaceOutcome(
        me.wpm,
        me.accuracy,
        me.finishedRank === 1,
        me.animal,
      );
      setRecord(updated);
    }
  }, [playerId, room]);

  const handleLeaveRoom = useCallback(() => {
    sendWsMessage({ type: 'leave_room' });
    setRoom(null);
    setPaused(false);
    setErrorMessage(null);
  }, [sendWsMessage]);

  const handleRematch = useCallback(() => {
    setPaused(false);
    sendWsMessage({ type: 'rematch', distance, language });
  }, [distance, language, sendWsMessage]);

  const effectiveElapsedMs = typingSession.startedAtMs
    ? Math.max(100, (typingSession.finishedAtMs ?? nowTick) - typingSession.startedAtMs)
    : 0;
  const currentWpm = calculateWpm(
    getEffectiveCompletedChars(typingSession),
    effectiveElapsedMs,
  );
  const currentAccuracy = calculateAccuracy(
    typingSession.correctKeystrokes,
    typingSession.totalKeystrokes,
  );
  const currentStanding =
    room && playerId ? getPlayerStanding(room.racers, playerId) : 1;

  return (
    <main className="relative min-h-screen w-full bg-[#133E26] flex flex-col overflow-x-hidden">
      {/* Title Screen: Live Canvas World Backdrop + Setup Overlay */}
      {!room ? (
        <div className="relative min-h-screen w-full flex flex-col">
          <div className="fixed inset-0 z-0">
            <RaceTrackCanvas
              racers={[]}
              localPlayerId={null}
              phase="title_preview"
              countdownSeconds={0}
            />
            <div className="absolute inset-0 bg-[#0A2214]/22" />
          </div>

          <TitleScreen
            playerName={playerName}
            onPlayerNameChange={setPlayerName}
            selectedAnimal={selectedAnimal}
            onSelectAnimal={setSelectedAnimal}
            mode={mode}
            onModeChange={setMode}
            roomCodeInput={roomCodeInput}
            onRoomCodeInputChange={setRoomCodeInput}
            language={language}
            onLanguageChange={setLanguage}
            distance={distance}
            onDistanceChange={setDistance}
            errorMessage={errorMessage}
            connecting={connecting}
            record={record}
            onStart={handleStart}
          />
        </div>
      ) : (
        /* Active Race / Lobby Shell */
        <div className="flex-1 flex flex-col min-h-screen w-full">
          {/* Top Animated Animal Racetrack (45%-55% of viewport) */}
          <div className="w-full h-[42vh] min-h-[250px] max-h-[430px] shrink-0 border-b-4 border-[#0E2B1A] shadow-lg">
            <RaceTrackCanvas
              racers={room.racers}
              localPlayerId={playerId}
              phase={room.phase}
              countdownSeconds={room.countdownSeconds}
            />
          </div>

          {/* Lower Arena: Lobby Waiting Gate OR Typing Deck */}
          <div className="flex-1 flex flex-col justify-center bg-[#15452A] py-2">
            {room.phase === 'lobby' ? (
              <LobbyModal
                room={room}
                localPlayerId={playerId}
                onChangeAnimal={(animal) => {
                  setSelectedAnimal(animal);
                  sendWsMessage({ type: 'update_racer', animal });
                }}
                onStartRace={() => sendWsMessage({ type: 'start_race' })}
                onLeave={handleLeaveRoom}
              />
            ) : (
              <TypingArena
                session={typingSession}
                phase={room.phase}
                countdownSeconds={room.countdownSeconds}
                wpm={currentWpm}
                accuracy={currentAccuracy}
                standing={currentStanding}
                totalRacers={room.racers.length}
                muted={muted}
                onToggleMute={() => setMuted((m) => !m)}
                onPause={() => setPaused(true)}
                onLeave={handleLeaveRoom}
                onInputChange={handleTypingChange}
              />
            )}
          </div>

          {/* Pause Modal */}
          {paused && shellState === 'paused' && (
            <PauseModal
              onResume={() => setPaused(false)}
              onRestart={handleRematch}
              onBackToMenu={handleLeaveRoom}
            />
          )}

          {/* Results Podium Modal */}
          {shellState === 'gameover' && (
            <ResultsModal
              racers={room.racers}
              localPlayerId={playerId}
              record={record}
              onRematch={handleRematch}
              onBackToMenu={handleLeaveRoom}
            />
          )}
        </div>
      )}
    </main>
  );
}
