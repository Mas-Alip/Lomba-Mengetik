import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyRacerProgress,
  createRoom,
  startRoomCountdown,
  tickRoom,
} from './roomManager';

test('roomManager transitions from lobby to countdown to racing and advances bots', () => {
  const room = createRoom({
    roomCode: 'KANCIL-101',
    isPrivate: false,
    hostId: 'p1',
    hostName: 'Budi',
    hostAnimal: 'kancil',
    language: 'id',
    distance: 'pendek',
  });

  assert.equal(room.phase, 'lobby');
  assert.equal(room.racers.length, 1);

  startRoomCountdown(room, 1000, 3);
  assert.equal(room.phase, 'countdown');
  assert.equal(room.racers.length, 4); // 1 human + 3 bots

  // Advance 1.5s -> still countdown
  tickRoom(room, 2500);
  assert.equal(room.phase, 'countdown');
  assert.equal(room.countdownSeconds, 2);

  // Advance past 3s -> racing starts
  tickRoom(room, 4100);
  assert.equal(room.phase, 'racing');
  assert.equal(room.raceStartAt, 4100);

  // Advance 3s into race -> bots make progress
  tickRoom(room, 7100);
  const bots = room.racers.filter((r) => r.isBot);
  assert.ok(bots.every((b) => b.progress > 0 && b.wpm > 0));
});

test('applyRacerProgress assigns finish rank when reaching 100%', () => {
  const room = createRoom({
    roomCode: 'GARUDA-202',
    isPrivate: true,
    hostId: 'p1',
    hostName: 'Sari',
    hostAnimal: 'cheetah',
    language: 'id',
    distance: 'pendek',
    sprintTest: true,
  });

  startRoomCountdown(room, 0, 1);
  tickRoom(room, 1000);
  assert.equal(room.phase, 'racing');

  const updated = applyRacerProgress(room, 'p1', 1, 75, 98, 15, 3500);
  assert.equal(updated, true);

  const player = room.racers.find((r) => r.id === 'p1');
  assert.equal(player?.finishedRank, 1);
  assert.equal(player?.finishTimeMs, 2500);
  assert.equal(player?.wpm, 75);
});
