export type AnimalId = 'kancil' | 'cheetah' | 'kelinci' | 'kurakura';

export type RaceLanguage = 'id' | 'en';

export type RaceDistance = 'pendek' | 'standar' | 'maraton';

export type GameShellState = 'title' | 'playing' | 'paused' | 'gameover';

export type RoomPhase = 'lobby' | 'countdown' | 'racing' | 'finished';

export interface AnimalProfile {
  id: AnimalId;
  name: string;
  tagline: string;
  accentColor: string;
  secondaryColor: string;
  laneColor: string;
}

export interface RacerState {
  id: string;
  name: string;
  animal: AnimalId;
  isBot: boolean;
  isHost: boolean;
  connected: boolean;
  progress: number; // 0 to 1
  wpm: number;
  accuracy: number;
  combo: number;
  turbo: boolean;
  finishedRank: number | null;
  finishTimeMs: number | null;
}

export interface RoomSnapshot {
  roomCode: string;
  isPrivate: boolean;
  phase: RoomPhase;
  language: RaceLanguage;
  distance: RaceDistance;
  prompt: string;
  countdownSeconds: number;
  raceStartAt: number | null;
  racers: RacerState[];
}

export interface PersonalRecord {
  bestWpm: number;
  bestAccuracy: number;
  racesCompleted: number;
  wins: number;
  favoriteAnimal: AnimalId;
}

export type ClientMessage =
  | {
      type: 'join_quick';
      name: string;
      animal: AnimalId;
      language: RaceLanguage;
      distance: RaceDistance;
      sprintTest?: boolean;
    }
  | {
      type: 'create_room';
      name: string;
      animal: AnimalId;
      language: RaceLanguage;
      distance: RaceDistance;
    }
  | {
      type: 'join_room';
      roomCode: string;
      name: string;
      animal: AnimalId;
    }
  | {
      type: 'update_racer';
      animal?: AnimalId;
      name?: string;
    }
  | {
      type: 'start_race';
    }
  | {
      type: 'rematch';
      distance?: RaceDistance;
      language?: RaceLanguage;
    }
  | {
      type: 'progress_update';
      progress: number;
      wpm: number;
      accuracy: number;
      combo: number;
    }
  | {
      type: 'leave_room';
    };

export type ServerMessage =
  | {
      type: 'welcome';
      playerId: string;
    }
  | {
      type: 'room_state';
      room: RoomSnapshot;
    }
  | {
      type: 'error';
      message: string;
    };
