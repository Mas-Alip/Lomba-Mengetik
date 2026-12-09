import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import {
  applyRacerProgress,
  createRoom,
  generateRoomCode,
  InternalRoom,
  pickAvailableAnimal,
  startRoomCountdown,
  tickRoom,
  toRoomSnapshot,
} from './src/game/roomManager.ts';
import { getRacePrompt, SPRINT_TEST_PROMPT } from './src/game/prompts.ts';
import { ClientMessage, ServerMessage } from './src/game/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

interface ClientConn {
  id: string;
  ws: WebSocket;
  roomCode: string | null;
}

const rooms = new Map<string, InternalRoom>();
const clients = new Map<string, ClientConn>();

function sendToClient(ws: WebSocket, msg: ServerMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function broadcastRoom(room: InternalRoom): void {
  const payload: ServerMessage = {
    type: 'room_state',
    room: toRoomSnapshot(room),
  };
  const serialized = JSON.stringify(payload);
  for (const client of clients.values()) {
    if (client.roomCode === room.roomCode && client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(serialized);
    }
  }
}

function detachClientFromRoom(client: ClientConn): void {
  if (!client.roomCode) return;
  const room = rooms.get(client.roomCode);
  client.roomCode = null;
  if (!room) return;

  const idx = room.racers.findIndex((r) => r.id === client.id);
  if (idx !== -1) {
    room.racers.splice(idx, 1);
  }

  const remainingHumans = room.racers.filter((r) => !r.isBot);
  if (remainingHumans.length === 0) {
    rooms.delete(room.roomCode);
    return;
  }

  if (!remainingHumans.some((r) => r.isHost)) {
    remainingHumans[0].isHost = true;
  }

  broadcastRoom(room);
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: rooms.size });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  let idCounter = 1;

  wss.on('connection', (ws) => {
    const playerId = `p-${Date.now().toString(36)}-${idCounter++}`;
    const conn: ClientConn = { id: playerId, ws, roomCode: null };
    clients.set(playerId, conn);

    sendToClient(ws, { type: 'welcome', playerId });

    ws.on('message', (raw) => {
      let msg: ClientMessage;
      try {
        msg = JSON.parse(raw.toString()) as ClientMessage;
      } catch {
        sendToClient(ws, { type: 'error', message: 'Pesan tidak valid.' });
        return;
      }

      const now = Date.now();

      if (msg.type === 'join_quick') {
        detachClientFromRoom(conn);

        // Find joinable public room in lobby or early countdown with open human slots
        let targetRoom: InternalRoom | undefined;
        if (!msg.sprintTest) {
          for (const candidate of rooms.values()) {
            const humanCount = candidate.racers.filter((r) => !r.isBot).length;
            if (
              !candidate.isPrivate &&
              !candidate.sprintTest &&
              candidate.language === msg.language &&
              candidate.distance === msg.distance &&
              humanCount < 4 &&
              (candidate.phase === 'lobby' ||
                (candidate.phase === 'countdown' && candidate.countdownSeconds >= 2))
            ) {
              targetRoom = candidate;
              break;
            }
          }
        }

        if (targetRoom) {
          // Replace a bot slot if already filled
          const botIdx = targetRoom.racers.findIndex((r) => r.isBot);
          if (botIdx !== -1) {
            targetRoom.racers.splice(botIdx, 1);
          }
          const assignedAnimal = pickAvailableAnimal(targetRoom.racers, msg.animal);
          targetRoom.racers.unshift({
            id: playerId,
            name: msg.name.trim().slice(0, 20) || 'Pembalap',
            animal: assignedAnimal,
            isBot: false,
            isHost: false,
            connected: true,
            progress: 0,
            wpm: 0,
            accuracy: 100,
            combo: 0,
            turbo: false,
            finishedRank: null,
            finishTimeMs: null,
          });
          conn.roomCode = targetRoom.roomCode;
          broadcastRoom(targetRoom);
          return;
        }

        const code = generateRoomCode(new Set(rooms.keys()));
        const room = createRoom({
          roomCode: code,
          isPrivate: false,
          hostId: playerId,
          hostName: msg.name,
          hostAnimal: msg.animal,
          language: msg.language,
          distance: msg.distance,
          sprintTest: msg.sprintTest,
        });
        rooms.set(code, room);
        conn.roomCode = code;
        startRoomCountdown(room, now, msg.sprintTest ? 1 : 3);
        broadcastRoom(room);
        return;
      }

      if (msg.type === 'create_room') {
        detachClientFromRoom(conn);
        const code = generateRoomCode(new Set(rooms.keys()));
        const room = createRoom({
          roomCode: code,
          isPrivate: true,
          hostId: playerId,
          hostName: msg.name,
          hostAnimal: msg.animal,
          language: msg.language,
          distance: msg.distance,
        });
        rooms.set(code, room);
        conn.roomCode = code;
        broadcastRoom(room);
        return;
      }

      if (msg.type === 'join_room') {
        const cleanCode = msg.roomCode.trim().toUpperCase();
        const room = rooms.get(cleanCode);
        if (!room) {
          sendToClient(ws, {
            type: 'error',
            message: `Ruang "${cleanCode}" tidak ditemukan.`,
          });
          return;
        }
        if (room.phase === 'racing' || room.phase === 'finished') {
          sendToClient(ws, {
            type: 'error',
            message: 'Balapan di ruang ini sudah dimulai.',
          });
          return;
        }
        const humans = room.racers.filter((r) => !r.isBot);
        if (humans.length >= 4) {
          sendToClient(ws, {
            type: 'error',
            message: 'Ruang balapan sudah penuh (maksimal 4 pembalap).',
          });
          return;
        }

        detachClientFromRoom(conn);
        const assignedAnimal = pickAvailableAnimal(room.racers, msg.animal);
        room.racers.push({
          id: playerId,
          name: msg.name.trim().slice(0, 20) || `Pembalap ${humans.length + 1}`,
          animal: assignedAnimal,
          isBot: false,
          isHost: false,
          connected: true,
          progress: 0,
          wpm: 0,
          accuracy: 100,
          combo: 0,
          turbo: false,
          finishedRank: null,
          finishTimeMs: null,
        });
        conn.roomCode = cleanCode;
        broadcastRoom(room);
        return;
      }

      if (msg.type === 'update_racer') {
        if (!conn.roomCode) return;
        const room = rooms.get(conn.roomCode);
        if (!room || room.phase !== 'lobby') return;
        const racer = room.racers.find((r) => r.id === playerId);
        if (!racer) return;
        if (msg.animal) racer.animal = msg.animal;
        if (msg.name) racer.name = msg.name.trim().slice(0, 20) || racer.name;
        broadcastRoom(room);
        return;
      }

      if (msg.type === 'start_race') {
        if (!conn.roomCode) return;
        const room = rooms.get(conn.roomCode);
        if (!room || room.phase !== 'lobby') return;
        const racer = room.racers.find((r) => r.id === playerId);
        if (!racer?.isHost) return;
        startRoomCountdown(room, now, 3);
        broadcastRoom(room);
        return;
      }

      if (msg.type === 'rematch') {
        if (!conn.roomCode) return;
        const room = rooms.get(conn.roomCode);
        if (!room) return;
        if (msg.distance) room.distance = msg.distance;
        if (msg.language) room.language = msg.language;
        room.prompt = room.sprintTest
          ? SPRINT_TEST_PROMPT
          : getRacePrompt(room.language, room.distance);
        startRoomCountdown(room, now, room.sprintTest ? 1 : 3);
        broadcastRoom(room);
        return;
      }

      if (msg.type === 'progress_update') {
        if (!conn.roomCode) return;
        const room = rooms.get(conn.roomCode);
        if (!room) return;
        const changed = applyRacerProgress(
          room,
          playerId,
          msg.progress,
          msg.wpm,
          msg.accuracy,
          msg.combo,
          now,
        );
        if (changed) {
          broadcastRoom(room);
        }
        return;
      }

      if (msg.type === 'leave_room') {
        detachClientFromRoom(conn);
        return;
      }
    });

    ws.on('close', () => {
      detachClientFromRoom(conn);
      clients.delete(playerId);
    });
  });

  // Authoritative 10Hz server tick for countdowns and bot pace updates
  setInterval(() => {
    const now = Date.now();
    for (const room of rooms.values()) {
      if (room.phase === 'countdown' || room.phase === 'racing') {
        const changed = tickRoom(room, now);
        if (changed) {
          broadcastRoom(room);
        }
      }
    }
  }, 100);

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Lomba Ketik Satwa server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
