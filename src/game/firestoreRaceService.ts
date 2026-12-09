import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { getRacePrompt } from './prompts';
import { AnimalId, RaceDistance, RaceLanguage, RacerState, RoomPhase } from './types';

export interface FirestoreRoomDoc {
  roomCode: string;
  hostId: string;
  hostName: string;
  isPrivate: boolean;
  phase: RoomPhase;
  language: RaceLanguage;
  distance: RaceDistance;
  prompt: string;
  countdownEndsAtMs: number;
  raceStartAtMs: number;
  racerCount: number;
}

export interface LeaderboardRow {
  uid: string;
  displayName: string;
  animal: AnimalId;
  bestWpm: number;
  bestAccuracy: number;
  wins: number;
  racesCompleted: number;
}

const ROOM_PREFIXES = ['KANCIL', 'HARIMAU', 'GARUDA', 'KOMODO', 'ELANG', 'KELINCI'];

export function generateFirestoreRoomCode(): string {
  const prefix = ROOM_PREFIXES[Math.floor(Math.random() * ROOM_PREFIXES.length)];
  const num = Math.floor(100 + Math.random() * 900);
  return `${prefix}-${num}`;
}

function sanitizeName(raw: string, fallback: string): string {
  const clean = raw.trim().slice(0, 32);
  return clean.length > 0 ? clean : fallback;
}

export async function findOrCreateQuickOnlineRoom(options: {
  user: User;
  name: string;
  animal: AnimalId;
  language: RaceLanguage;
  distance: RaceDistance;
}): Promise<string> {
  const { user, name, animal, language, distance } = options;
  const cleanName = sanitizeName(name, 'Pembalap');

  // Search for an open public lobby matching language & distance
  try {
    const q = query(
      collection(db, 'rooms'),
      where('isPrivate', '==', false),
      where('phase', '==', 'lobby'),
      limit(5),
    );
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      const data = d.data() as FirestoreRoomDoc;
      if (
        data.language === language &&
        data.distance === distance &&
        data.racerCount < 4 &&
        data.hostId !== user.uid
      ) {
        await joinFirestoreRoom({
          user,
          roomCode: data.roomCode,
          name: cleanName,
          animal,
        });
        return data.roomCode;
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'rooms');
  }

  return createFirestoreRoom({
    user,
    name: cleanName,
    animal,
    isPrivate: false,
    language,
    distance,
  });
}

export async function createFirestoreRoom(options: {
  user: User;
  name: string;
  animal: AnimalId;
  isPrivate: boolean;
  language: RaceLanguage;
  distance: RaceDistance;
}): Promise<string> {
  const { user, name, animal, isPrivate, language, distance } = options;
  const roomCode = generateFirestoreRoomCode();
  const cleanName = sanitizeName(name, 'Pembalap');
  const prompt = getRacePrompt(language, distance).slice(0, 600);

  const roomRef = doc(db, 'rooms', roomCode);
  const racerRef = doc(db, 'rooms', roomCode, 'racers', user.uid);

  const batch = writeBatch(db);
  batch.set(roomRef, {
    roomCode,
    hostId: user.uid,
    hostName: cleanName,
    isPrivate,
    phase: 'lobby',
    language,
    distance,
    prompt,
    countdownEndsAtMs: 0,
    raceStartAtMs: 0,
    racerCount: 1,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(racerRef, {
    racerId: user.uid,
    roomCode,
    name: cleanName,
    animal,
    isHost: true,
    progress: 0,
    wpm: 0,
    accuracy: 100,
    combo: 0,
    finishedRank: null,
    finishTimeMs: null,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `rooms/${roomCode}`);
  }
  return roomCode;
}

export async function joinFirestoreRoom(options: {
  user: User;
  roomCode: string;
  name: string;
  animal: AnimalId;
}): Promise<void> {
  const code = options.roomCode.trim().toUpperCase();
  if (!/^[A-Z0-9-]{4,16}$/.test(code)) {
    throw new Error('Format kode ruang tidak valid.');
  }

  const roomRef = doc(db, 'rooms', code);
  let roomSnap;
  try {
    roomSnap = await getDoc(roomRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `rooms/${code}`);
  }

  if (!roomSnap.exists()) {
    throw new Error(`Ruang "${code}" tidak ditemukan.`);
  }

  const roomData = roomSnap.data() as FirestoreRoomDoc;
  if (roomData.phase !== 'lobby') {
    throw new Error('Balapan di ruang ini sudah dimulai.');
  }
  if (roomData.racerCount >= 4) {
    throw new Error('Ruang balapan sudah penuh (maksimal 4 pembalap).');
  }

  const cleanName = sanitizeName(options.name, 'Pembalap');
  const racerRef = doc(db, 'rooms', code, 'racers', options.user.uid);
  const batch = writeBatch(db);

  batch.set(racerRef, {
    racerId: options.user.uid,
    roomCode: code,
    name: cleanName,
    animal: options.animal,
    isHost: roomData.hostId === options.user.uid,
    progress: 0,
    wpm: 0,
    accuracy: 100,
    combo: 0,
    finishedRank: null,
    finishTimeMs: null,
    updatedAt: serverTimestamp(),
  });

  batch.update(roomRef, {
    racerCount: Math.min(4, roomData.racerCount + 1),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `rooms/${code}/racers/${options.user.uid}`);
  }
}

export function subscribeToFirestoreRoom(
  roomCode: string,
  onRoom: (room: FirestoreRoomDoc | null) => void,
  onRacers: (racers: RacerState[]) => void,
  onError: (err: Error) => void,
): () => void {
  const roomRef = doc(db, 'rooms', roomCode);
  const racersCol = collection(db, 'rooms', roomCode, 'racers');

  const unsubRoom = onSnapshot(
    roomRef,
    (snap) => {
      if (!snap.exists()) {
        onRoom(null);
        return;
      }
      onRoom(snap.data() as FirestoreRoomDoc);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.GET, `rooms/${roomCode}`);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );

  const unsubRacers = onSnapshot(
    query(racersCol, limit(4)),
    (snap) => {
      const list: RacerState[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.racerId ?? d.id),
          name: String(data.name ?? 'Pembalap'),
          animal: (data.animal as AnimalId) ?? 'kancil',
          isBot: false,
          isHost: Boolean(data.isHost),
          connected: true,
          progress: Number(data.progress ?? 0),
          wpm: Number(data.wpm ?? 0),
          accuracy: Number(data.accuracy ?? 100),
          combo: Number(data.combo ?? 0),
          turbo: Number(data.combo ?? 0) >= 12,
          finishedRank:
            typeof data.finishedRank === 'number' ? data.finishedRank : null,
          finishTimeMs:
            typeof data.finishTimeMs === 'number' ? data.finishTimeMs : null,
        };
      });
      onRacers(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, `rooms/${roomCode}/racers`);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );

  return () => {
    unsubRoom();
    unsubRacers();
  };
}

export async function hostStartCountdown(
  roomCode: string,
  countdownSeconds = 3,
): Promise<void> {
  const roomRef = doc(db, 'rooms', roomCode);
  const countdownEndsAtMs = Date.now() + countdownSeconds * 1000;
  try {
    await updateDoc(roomRef, {
      phase: 'countdown',
      countdownEndsAtMs,
      raceStartAtMs: 0,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomCode}`);
  }
}

export async function hostBeginRacing(roomCode: string): Promise<void> {
  const roomRef = doc(db, 'rooms', roomCode);
  try {
    await updateDoc(roomRef, {
      phase: 'racing',
      raceStartAtMs: Date.now(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomCode}`);
  }
}

export async function hostStartRematch(
  roomCode: string,
  language: RaceLanguage,
  distance: RaceDistance,
): Promise<void> {
  const roomRef = doc(db, 'rooms', roomCode);
  const prompt = getRacePrompt(language, distance).slice(0, 600);
  const countdownEndsAtMs = Date.now() + 3000;
  try {
    await updateDoc(roomRef, {
      phase: 'countdown',
      language,
      distance,
      prompt,
      countdownEndsAtMs,
      raceStartAtMs: 0,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomCode}`);
  }
}

export async function updateLobbyRacer(
  roomCode: string,
  uid: string,
  animal: AnimalId,
  name: string,
): Promise<void> {
  const racerRef = doc(db, 'rooms', roomCode, 'racers', uid);
  try {
    await updateDoc(racerRef, {
      animal,
      name: sanitizeName(name, 'Pembalap'),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomCode}/racers/${uid}`);
  }
}

export async function resetRacerForCountdown(
  roomCode: string,
  uid: string,
): Promise<void> {
  const racerRef = doc(db, 'rooms', roomCode, 'racers', uid);
  try {
    await updateDoc(racerRef, {
      progress: 0,
      wpm: 0,
      accuracy: 100,
      combo: 0,
      finishedRank: null,
      finishTimeMs: null,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomCode}/racers/${uid}`);
  }
}

export async function pushMyRacerProgress(
  roomCode: string,
  uid: string,
  data: {
    progress: number;
    wpm: number;
    accuracy: number;
    combo: number;
    finishedRank: number | null;
    finishTimeMs: number | null;
  },
): Promise<void> {
  const racerRef = doc(db, 'rooms', roomCode, 'racers', uid);
  try {
    await updateDoc(racerRef, {
      progress: Math.max(0, Math.min(1, data.progress)),
      wpm: Math.max(0, Math.min(260, Math.round(data.wpm))),
      accuracy: Math.max(0, Math.min(100, Math.round(data.accuracy))),
      combo: Math.max(0, Math.min(1000, Math.round(data.combo))),
      finishedRank: data.finishedRank,
      finishTimeMs: data.finishTimeMs,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomCode}/racers/${uid}`);
  }
}

export async function leaveFirestoreRoom(
  roomCode: string,
  uid: string,
  isHost: boolean,
): Promise<void> {
  const roomRef = doc(db, 'rooms', roomCode);
  const racerRef = doc(db, 'rooms', roomCode, 'racers', uid);
  try {
    await deleteDoc(racerRef);
    if (isHost) {
      await deleteDoc(roomRef);
    }
  } catch {
    // Ignore cleanup errors on exit
  }
}

export async function saveLeaderboardScore(options: {
  user: User;
  displayName: string;
  animal: AnimalId;
  wpm: number;
  accuracy: number;
  won: boolean;
}): Promise<void> {
  const { user, displayName, animal, wpm, accuracy, won } = options;
  const ref = doc(db, 'leaderboard', user.uid);
  const cleanName = sanitizeName(displayName, 'Pembalap');
  const clampedWpm = Math.max(0, Math.min(260, Math.round(wpm)));
  const clampedAcc = Math.max(0, Math.min(100, Math.round(accuracy)));

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName: cleanName,
        animal,
        bestWpm: clampedWpm,
        bestAccuracy: clampedAcc,
        wins: won ? 1 : 0,
        racesCompleted: 1,
        updatedAt: serverTimestamp(),
      });
    } else {
      const prev = snap.data() as LeaderboardRow;
      await updateDoc(ref, {
        displayName: cleanName,
        animal,
        bestWpm: Math.max(prev.bestWpm, clampedWpm),
        bestAccuracy: Math.max(prev.bestAccuracy, clampedAcc),
        wins: prev.wins + (won ? 1 : 0),
        racesCompleted: prev.racesCompleted + 1,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `leaderboard/${user.uid}`);
  }
}

export async function fetchTopLeaderboard(): Promise<LeaderboardRow[]> {
  try {
    const q = query(
      collection(db, 'leaderboard'),
      where('racesCompleted', '>=', 1),
      limit(25),
    );
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => d.data() as LeaderboardRow);
    return rows.sort((a, b) => b.bestWpm - a.bestWpm).slice(0, 10);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'leaderboard');
  }
}
