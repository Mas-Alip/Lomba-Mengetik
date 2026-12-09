# Security Specification & Red Team Audit (`Lomba Ketik Satwa`)

## 1. Data Invariants
1. Only authenticated, email-verified users (`request.auth != null && request.auth.token.email_verified == true`) may read or write multiplayer rooms, racers, or leaderboard records.
2. A `RaceRoom` document ID (`roomCode`) must match `^[A-Z0-9-]+$` (`4..16` chars). Only the creator (`hostId == request.auth.uid`) may create, transition race lifecycle (`phase`, `prompt`, `countdownEndsAtMs`, `raceStartAtMs`), or delete the room.
3. Public `list` queries on `/rooms` are strictly bounded to `isPrivate == false && phase == 'lobby'` (private rooms cannot be scraped via `list`).
4. A `RoomRacer` document inside `/rooms/{roomCode}/racers/{racerId}` must have `racerId == request.auth.uid`, must reference an existing parent room, and can only be created while the parent room is in `'lobby'`.
5. No racer can impersonate another user or mutate another racer's progress (`racerId == request.auth.uid`). Once `finishedRank` is set while `'racing'`, it cannot be altered until a `'countdown'` rematch reset.
6. All `createdAt` / `updatedAt` timestamps must equal `request.time`. No PII (`email`, `phone`, `address`) is stored in `/rooms` or `/leaderboard`.

## 2. "Dirty Dozen" Attack Payloads (All Must Fail with `PERMISSION_DENIED`)
1. **Unauthenticated Room Create**: `request.auth == null` -> Denied by Master Gate.
2. **Unverified Email Spoof**: `request.auth.token.email_verified == false` -> Denied by `isSignedIn()`.
3. **Host Spoofing on Create**: `incoming.hostId != request.auth.uid` -> Denied.
4. **Shadow Ghost Field Injection**: `create` room with extra `isAdmin: true` -> Denied by `keys().hasOnly(...)`.
5. **Poisoned Long Room ID**: `roomCode` with 500-char string or lowercase/symbols -> Denied by `isValidRoomCode(roomCode)`.
6. **Non-Host Phase Hijack**: Another racer tries to update `phase: 'finished'` or `prompt` -> Denied (`existing().hostId == request.auth.uid` required).
7. **Immutable `hostId` / `createdAt` Tampering**: Host update tries to change `hostId` or `createdAt` -> Denied.
8. **Orphan Racer Create**: Creating `/rooms/NONEXISTENT/racers/{uid}` -> Denied by `exists(/databases/.../rooms/$(roomCode))`.
9. **Late Racer Injection**: Creating `/rooms/{roomCode}/racers/{uid}` when `phase == 'racing'` -> Denied (`phase == 'lobby'` required).
10. **Racer Impersonation / Cross-Player Sabotage**: Player A updates `/rooms/{roomCode}/racers/{playerB_uid}` -> Denied (`racerId == request.auth.uid`).
11. **Value Poisoning**: Racer sends `wpm: 99999` or `progress: 500` or 10KB `name` -> Denied by `isValidRacer()` numeric & `.size()` bounds.
12. **Private Room Scraping**: Querying `collection(db, 'rooms')` without `where('isPrivate', '==', false)` and `where('phase', '==', 'lobby')` -> Denied by `allow list`.
