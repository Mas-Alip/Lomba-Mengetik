import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LeaderboardModal } from './components/LeaderboardModal';
import { LobbyModal } from './components/LobbyModal';
import { RaceTrackCanvas } from './components/RaceTrackCanvas';
import { PauseModal, ResultsModal } from './components/ResultsModal';
import { StartMode, TitleScreen } from './components/TitleScreen';
import { TypingArena } from './components/TypingArena';
import { auth, googleProvider } from './firebase';
import { computeBotRacers, mergeAndRankRacers } from './game/botSimulation';
import {
  createFirestoreRoom,
  findOrCreateQuickOnlineRoom,
  FirestoreRoomDoc,
  hostBeginRacing,
  hostStartCountdown,
  hostStartRematch,
  joinFirestoreRoom,
  leaveFirestoreRoom,
  pushMyRacerProgress,
  resetRacerForCountdown,
  saveLeaderboardScore,
  subscribeToFirestoreRoom,
  updateLobbyRacer,
} from './game/firestoreRaceService';
import { getRacePrompt, SPRINT_TEST_PROMPT } from './game/prompts';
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
  GameShellState,
  PersonalRecord,
  RaceDistance,
  RaceLanguage,
  RacerState,
  RoomSnapshot,
} from './game/types';
import { soundEngine } from './utils/sound';
import {
  loadPersonalRecord,
  loadPlayerPrefs,
  savePlayerPrefs,
  saveRaceOutcome,
} from './utils/storage';

interface ActiveLocalRace {
  roomCode: string;
  phase: 'countdown' | 'racing' | 'finished';
  language: RaceLanguage;
  distance: RaceDistance;
  prompt: string;
  countdownEndsAtMs: number;
  raceStartAtMs: number | null;
  humanRacer: RacerState;
  sprintTest: boolean;
}

export default function App() {
  const initialPrefs = useMemo(() => loadPlayerPrefs(), []);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [playerName, setPlayerName] = useState(initialPrefs.name);
  const [selectedAnimal, setSelectedAnimal] = useState<AnimalId>(initialPrefs.animal);
  const [muted, setMuted] = useState(initialPrefs.muted);

  const [mode, setMode] = useState<StartMode>('quick');
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [language, setLanguage] = useState<RaceLanguage>('id');
  const [distance, setDistance] = useState<RaceDistance>('standar');
  const [record, setRecord] = useState<PersonalRecord>(() => loadPersonalRecord());

  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);

  // Active race state: either Firestore roomCode OR local solo race
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [firestoreRoom, setFirestoreRoom] = useState<FirestoreRoomDoc | null>(null);
  const [firestoreHumans, setFirestoreHumans] = useState<RacerState[]>([]);
  const [localRace, setLocalRace] = useState<ActiveLocalRace | null>(null);

  const [typingSession, setTypingSession] = useState<TypingSessionState>(() =>
    createTypingSession(''),
  );
  const [nowTick, setNowTick] = useState(() => Date.now());

  const prevPromptRef = useRef<string>('');
  const prevPhaseRef = useRef<string>('');
  const prevCountdownRef = useRef<number>(-1);
  const outcomeSavedRef = useRef<boolean>(false);
  const lastProgressSyncRef = useRef<number>(0);
  const hostBeginSentRef = useRef<string>('');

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

  // Auth readiness listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser?.displayName && initialPrefs.name === 'Pembalap') {
        setPlayerName(nextUser.displayName.split(' ')[0].slice(0, 20));
      }
    });
    return unsub;
  }, [initialPrefs.name]);

  // Sync mute & profile prefs
  useEffect(() => {
    soundEngine.setMuted(muted);
    savePlayerPrefs({ name: playerName, animal: selectedAnimal, muted });
  }, [muted, playerName, selectedAnimal]);

  // Subscribe to Firestore room & racers subcollection when activeRoomCode is set
  useEffect(() => {
    if (!activeRoomCode || !authReady || !user) return;
    const unsub = subscribeToFirestoreRoom(
      activeRoomCode,
      (docRoom) => {
        setConnecting(false);
        if (!docRoom) {
          setActiveRoomCode(null);
          setFirestoreRoom(null);
          setFirestoreHumans([]);
          setErrorMessage('Ruang balapan telah ditutup oleh tuan rumah.');
          return;
        }
        setFirestoreRoom(docRoom);
      },
      (racers) => {
        setFirestoreHumans(racers);
      },
      (err) => {
        setConnecting(false);
        setErrorMessage(err.message);
      },
    );
    return unsub;
  }, [activeRoomCode, authReady, user]);

  // 150ms animation & countdown/bot tick while in any active race
  const inRaceView = Boolean(firestoreRoom || localRace);
  useEffect(() => {
    if (!inRaceView || paused) return;
    const id = window.setInterval(() => {
      setNowTick(Date.now());
    }, 150);
    return () => window.clearInterval(id);
  }, [inRaceView, paused]);

  // Host transitions Firestore room from countdown -> racing once timer expires
  useEffect(() => {
    if (!firestoreRoom || !user) return;
    if (
      firestoreRoom.hostId === user.uid &&
      firestoreRoom.phase === 'countdown' &&
      firestoreRoom.countdownEndsAtMs > 0 &&
      nowTick >= firestoreRoom.countdownEndsAtMs
    ) {
      const marker = `${firestoreRoom.roomCode}:${firestoreRoom.countdownEndsAtMs}`;
      if (hostBeginSentRef.current !== marker) {
        hostBeginSentRef.current = marker;
        void hostBeginRacing(firestoreRoom.roomCode);
      }
    }
  }, [firestoreRoom, nowTick, user]);

  // Local solo race countdown -> racing transition
  useEffect(() => {
    if (!localRace || localRace.phase !== 'countdown') return;
    if (nowTick >= localRace.countdownEndsAtMs) {
      setLocalRace((prev) =>
        prev && prev.phase === 'countdown'
          ? { ...prev, phase: 'racing', raceStartAtMs: Date.now() }
          : prev,
      );
    }
  }, [localRace, nowTick]);

  // Non-host human resets racer doc when entering a rematch countdown
  const prevRematchCountdownRef = useRef<number>(0);
  useEffect(() => {
    if (!firestoreRoom || !user) return;
    if (
      firestoreRoom.phase === 'countdown' &&
      firestoreRoom.countdownEndsAtMs !== prevRematchCountdownRef.current
    ) {
      prevRematchCountdownRef.current = firestoreRoom.countdownEndsAtMs;
      const myDoc = firestoreHumans.find((r) => r.id === user.uid);
      if (myDoc && (myDoc.progress > 0 || myDoc.finishedRank !== null)) {
        void resetRacerForCountdown(firestoreRoom.roomCode, user.uid);
      }
    }
  }, [firestoreHumans, firestoreRoom, user]);

  // Build unified RoomSnapshot for rendering Canvas2D & UI
  const activePlayerId = firestoreRoom ? user?.uid ?? 'local-1' : 'local-1';

  const unifiedRoom: RoomSnapshot | null = useMemo(() => {
    if (firestoreRoom) {
      const countdownSeconds =
        firestoreRoom.phase === 'countdown'
          ? Math.max(0, Math.ceil((firestoreRoom.countdownEndsAtMs - nowTick) / 1000))
          : 0;

      const bots =
        firestoreRoom.phase === 'lobby'
          ? []
          : computeBotRacers({
              roomCode: firestoreRoom.roomCode,
              humanRacers: firestoreHumans,
              promptLength: firestoreRoom.prompt.length,
              raceStartAtMs:
                firestoreRoom.phase === 'racing' || firestoreRoom.phase === 'finished'
                  ? firestoreRoom.raceStartAtMs
                  : null,
              nowMs: nowTick,
            });

      const merged =
        firestoreRoom.phase === 'lobby'
          ? firestoreHumans
          : mergeAndRankRacers(firestoreHumans, bots);

      return {
        roomCode: firestoreRoom.roomCode,
        isPrivate: firestoreRoom.isPrivate,
        phase: firestoreRoom.phase,
        language: firestoreRoom.language,
        distance: firestoreRoom.distance,
        prompt: firestoreRoom.prompt,
        countdownSeconds,
        raceStartAt: firestoreRoom.raceStartAtMs || null,
        racers: merged,
      };
    }

    if (localRace) {
      const countdownSeconds =
        localRace.phase === 'countdown'
          ? Math.max(0, Math.ceil((localRace.countdownEndsAtMs - nowTick) / 1000))
          : 0;
      const bots = computeBotRacers({
        roomCode: localRace.roomCode,
        humanRacers: [localRace.humanRacer],
        promptLength: localRace.prompt.length,
        raceStartAtMs: localRace.raceStartAtMs,
        nowMs: nowTick,
        sprintTest: localRace.sprintTest,
      });
      const merged = mergeAndRankRacers([localRace.humanRacer], bots);

      return {
        roomCode: localRace.roomCode,
        isPrivate: false,
        phase: localRace.phase,
        language: localRace.language,
        distance: localRace.distance,
        prompt: localRace.prompt,
        countdownSeconds,
        raceStartAt: localRace.raceStartAtMs,
        racers: merged,
      };
    }

    return null;
  }, [firestoreHumans, firestoreRoom, localRace, nowTick]);

  // Reset typing session and trigger countdown audio cues
  useEffect(() => {
    if (!unifiedRoom) {
      prevPromptRef.current = '';
      prevPhaseRef.current = '';
      prevCountdownRef.current = -1;
      outcomeSavedRef.current = false;
      return;
    }

    if (
      unifiedRoom.phase === 'countdown' &&
      unifiedRoom.countdownSeconds !== prevCountdownRef.current
    ) {
      prevCountdownRef.current = unifiedRoom.countdownSeconds;
      if (unifiedRoom.countdownSeconds > 0) {
        soundEngine.countdownBeep(false);
      }
    }

    if (unifiedRoom.phase === 'racing' && prevPhaseRef.current !== 'racing') {
      soundEngine.countdownBeep(true);
    }

    const isNewCountdown =
      unifiedRoom.phase === 'countdown' && prevPhaseRef.current !== 'countdown';
    if (unifiedRoom.prompt !== prevPromptRef.current || isNewCountdown) {
      prevPromptRef.current = unifiedRoom.prompt;
      outcomeSavedRef.current = false;
      setPaused(false);
      setTypingSession(createTypingSession(unifiedRoom.prompt));
    }

    prevPhaseRef.current = unifiedRoom.phase;
  }, [unifiedRoom]);

  const localFinished = typingSession.finishedAtMs !== null;
  const shellState: GameShellState = !unifiedRoom
    ? 'title'
    : paused
      ? 'paused'
      : localFinished || unifiedRoom.phase === 'finished'
        ? 'gameover'
        : 'playing';

  useEffect(() => {
    document.body.dataset.state = shellState;
  }, [shellState]);

  const handleSignIn = useCallback(async () => {
    setErrorMessage(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      return cred.user;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk dengan Google.';
      if (!msg.includes('popup-closed-by-user')) {
        setErrorMessage(msg);
      }
      return null;
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOut(auth);
  }, []);

  const startLocalSoloRace = useCallback(
    (nameOverride?: string) => {
      const cleanName = (nameOverride ?? playerName).trim().slice(0, 20) || 'Pembalap';
      const prompt = urlFlags.sprintTest
        ? SPRINT_TEST_PROMPT
        : getRacePrompt(language, distance);
      const countdownMs = urlFlags.sprintTest ? 1000 : 3000;

      setLocalRace({
        roomCode: 'SOLO-101',
        phase: 'countdown',
        language,
        distance,
        prompt,
        countdownEndsAtMs: Date.now() + countdownMs,
        raceStartAtMs: null,
        sprintTest: urlFlags.sprintTest,
        humanRacer: {
          id: 'local-1',
          name: cleanName,
          animal: selectedAnimal,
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
        },
      });
    },
    [distance, language, playerName, selectedAnimal, urlFlags.sprintTest],
  );

  const handleStart = useCallback(async () => {
    setErrorMessage(null);
    const cleanName = playerName.trim().slice(0, 20) || 'Pembalap';

    if (mode === 'quick' && !user) {
      startLocalSoloRace(cleanName);
      return;
    }

    let activeUser = user;
    if (!activeUser) {
      activeUser = await handleSignIn();
      if (!activeUser) return;
    }

    if (mode === 'join') {
      const code = roomCodeInput.trim().toUpperCase();
      if (!code) {
        setErrorMessage('Masukkan kode ruang terlebih dahulu untuk bergabung.');
        return;
      }
      setConnecting(true);
      try {
        await joinFirestoreRoom({
          user: activeUser,
          roomCode: code,
          name: cleanName,
          animal: selectedAnimal,
        });
        setActiveRoomCode(code);
      } catch (err) {
        setConnecting(false);
        setErrorMessage(err instanceof Error ? err.message : 'Gagal bergabung ke ruang.');
      }
      return;
    }

    if (mode === 'create') {
      setConnecting(true);
      try {
        const code = await createFirestoreRoom({
          user: activeUser,
          name: cleanName,
          animal: selectedAnimal,
          isPrivate: true,
          language,
          distance,
        });
        setActiveRoomCode(code);
      } catch (err) {
        setConnecting(false);
        setErrorMessage(err instanceof Error ? err.message : 'Gagal membuat ruang.');
      }
      return;
    }

    // Quick online match via Firestore
    setConnecting(true);
    try {
      const code = await findOrCreateQuickOnlineRoom({
        user: activeUser,
        name: cleanName,
        animal: selectedAnimal,
        language,
        distance,
      });
      setActiveRoomCode(code);
    } catch (err) {
      setConnecting(false);
      setErrorMessage(err instanceof Error ? err.message : 'Gagal masuk balap online.');
    }
  }, [
    distance,
    handleSignIn,
    language,
    mode,
    playerName,
    roomCodeInput,
    selectedAnimal,
    startLocalSoloRace,
    user,
  ]);

  // ?autostart=1 support (instant solo race)
  const autostartDoneRef = useRef(false);
  useEffect(() => {
    if (urlFlags.autostart && !autostartDoneRef.current) {
      autostartDoneRef.current = true;
      startLocalSoloRace();
    }
  }, [startLocalSoloRace, urlFlags.autostart]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (shellState === 'title' && !showLeaderboard) {
        const tag = (document.activeElement?.tagName ?? '').toLowerCase();
        if (
          (e.key === 'Enter' || e.key === ' ') &&
          tag !== 'input' &&
          tag !== 'select' &&
          tag !== 'textarea' &&
          tag !== 'button'
        ) {
          e.preventDefault();
          void handleStart();
        }
        return;
      }

      if (
        e.key === 'Escape' &&
        unifiedRoom &&
        unifiedRoom.phase === 'racing' &&
        !localFinished
      ) {
        e.preventDefault();
        setPaused((prev) => !prev);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleStart, localFinished, shellState, showLeaderboard, unifiedRoom]);

  const handleTypingChange = useCallback(
    (nextValue: string) => {
      if (!unifiedRoom || unifiedRoom.phase !== 'racing' || paused) return;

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
      const isComplete = result.event === 'race_complete';
      const finishTimeMs =
        isComplete && unifiedRoom.raceStartAt
          ? Math.max(200, now - unifiedRoom.raceStartAt)
          : isComplete
            ? elapsedMs
            : null;

      // Determine rank on completion
      let computedRank: number | null = null;
      if (isComplete) {
        const alreadyFinishedCount = unifiedRoom.racers.filter(
          (r) => r.id !== activePlayerId && r.finishedRank !== null,
        ).length;
        computedRank = Math.min(4, alreadyFinishedCount + 1);
      }

      if (localRace) {
        setLocalRace((prev) =>
          prev
            ? {
                ...prev,
                phase: isComplete ? 'finished' : prev.phase,
                humanRacer: {
                  ...prev.humanRacer,
                  progress: liveProgress,
                  wpm: liveWpm,
                  accuracy: liveAcc,
                  combo: nextSession.combo,
                  turbo: isTurboActive(nextSession.combo),
                  finishedRank: computedRank,
                  finishTimeMs,
                },
              }
            : null,
        );
        return;
      }

      if (firestoreRoom && user) {
        // Optimistic UI update for 0ms animal responsiveness
        setFirestoreHumans((prev) =>
          prev.map((r) =>
            r.id === user.uid
              ? {
                  ...r,
                  progress: liveProgress,
                  wpm: liveWpm,
                  accuracy: liveAcc,
                  combo: nextSession.combo,
                  turbo: isTurboActive(nextSession.combo),
                  finishedRank: computedRank,
                  finishTimeMs,
                }
              : r,
          ),
        );

        // Throttle Firestore progress writes (~800ms) to conserve quota; always flush immediately on finish
        if (isComplete || now - lastProgressSyncRef.current >= 800) {
          lastProgressSyncRef.current = now;
          void pushMyRacerProgress(firestoreRoom.roomCode, user.uid, {
            progress: liveProgress,
            wpm: liveWpm,
            accuracy: liveAcc,
            combo: nextSession.combo,
            finishedRank: computedRank,
            finishTimeMs,
          });
        }
      }
    },
    [
      activePlayerId,
      firestoreRoom,
      localRace,
      paused,
      typingSession,
      unifiedRoom,
      user,
    ],
  );

  // Persist race outcome locally + to Firestore Leaderboard (when signed in)
  useEffect(() => {
    if (!unifiedRoom || outcomeSavedRef.current) return;
    const me = unifiedRoom.racers.find((r) => r.id === activePlayerId);
    if (me && me.finishedRank !== null) {
      outcomeSavedRef.current = true;
      const updated = saveRaceOutcome(
        me.wpm,
        me.accuracy,
        me.finishedRank === 1,
        me.animal,
      );
      setRecord(updated);

      if (firestoreRoom && user) {
        void saveLeaderboardScore({
          user,
          displayName: me.name,
          animal: me.animal,
          wpm: me.wpm,
          accuracy: me.accuracy,
          won: me.finishedRank === 1,
        });
      }
    }
  }, [activePlayerId, firestoreRoom, unifiedRoom, user]);

  const handleLeaveRoom = useCallback(() => {
    if (firestoreRoom && user) {
      void leaveFirestoreRoom(
        firestoreRoom.roomCode,
        user.uid,
        firestoreRoom.hostId === user.uid,
      );
    }
    setActiveRoomCode(null);
    setFirestoreRoom(null);
    setFirestoreHumans([]);
    setLocalRace(null);
    setPaused(false);
    setErrorMessage(null);
  }, [firestoreRoom, user]);

  const handleRematch = useCallback(() => {
    setPaused(false);
    if (localRace) {
      startLocalSoloRace();
      return;
    }
    if (firestoreRoom && user) {
      if (firestoreRoom.hostId === user.uid) {
        void resetRacerForCountdown(firestoreRoom.roomCode, user.uid).then(() =>
          hostStartRematch(firestoreRoom.roomCode, language, distance),
        );
      } else {
        void resetRacerForCountdown(firestoreRoom.roomCode, user.uid);
      }
    }
  }, [distance, firestoreRoom, language, localRace, startLocalSoloRace, user]);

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
  const currentStanding = unifiedRoom
    ? getPlayerStanding(unifiedRoom.racers, activePlayerId)
    : 1;

  return (
    <main className="relative min-h-screen w-full bg-[#133E26] flex flex-col overflow-x-hidden">
      {!unifiedRoom ? (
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
            user={user}
            authReady={authReady}
            onSignIn={() => void handleSignIn()}
            onSignOut={() => void handleSignOut()}
            onOpenLeaderboard={() => setShowLeaderboard(true)}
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
            onStart={() => void handleStart()}
          />

          {showLeaderboard && (
            <LeaderboardModal
              currentUid={user?.uid ?? null}
              onClose={() => setShowLeaderboard(false)}
            />
          )}
        </div>
      ) : (
        <div className="flex-1 flex flex-col min-h-screen w-full">
          <div className="w-full h-[42vh] min-h-[250px] max-h-[430px] shrink-0 border-b-4 border-[#0E2B1A] shadow-lg">
            <RaceTrackCanvas
              racers={unifiedRoom.racers}
              localPlayerId={activePlayerId}
              phase={unifiedRoom.phase}
              countdownSeconds={unifiedRoom.countdownSeconds}
            />
          </div>

          <div className="flex-1 flex flex-col justify-center bg-[#15452A] py-2">
            {unifiedRoom.phase === 'lobby' && firestoreRoom && user ? (
              <LobbyModal
                room={unifiedRoom}
                localPlayerId={user.uid}
                onChangeAnimal={(animal) => {
                  setSelectedAnimal(animal);
                  void updateLobbyRacer(
                    firestoreRoom.roomCode,
                    user.uid,
                    animal,
                    playerName,
                  );
                }}
                onStartRace={() => {
                  const countdownSec = firestoreRoom.isPrivate ? 3 : 3;
                  void hostStartCountdown(firestoreRoom.roomCode, countdownSec);
                }}
                onLeave={handleLeaveRoom}
              />
            ) : (
              <TypingArena
                session={typingSession}
                phase={unifiedRoom.phase}
                countdownSeconds={unifiedRoom.countdownSeconds}
                wpm={currentWpm}
                accuracy={currentAccuracy}
                standing={currentStanding}
                totalRacers={unifiedRoom.racers.length}
                muted={muted}
                onToggleMute={() => setMuted((m) => !m)}
                onPause={() => setPaused(true)}
                onLeave={handleLeaveRoom}
                onInputChange={handleTypingChange}
              />
            )}
          </div>

          {paused && shellState === 'paused' && (
            <PauseModal
              onResume={() => setPaused(false)}
              onRestart={handleRematch}
              onBackToMenu={handleLeaveRoom}
            />
          )}

          {shellState === 'gameover' && (
            <ResultsModal
              racers={unifiedRoom.racers}
              localPlayerId={activePlayerId}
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
