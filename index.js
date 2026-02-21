const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const roomManager = require('./roomManager');
const { getGameList, generateRoundData } = require('./gameRegistry');
const publicRooms = require('./publicRooms');

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
    cors: { origin: '*', methods: ['GET', 'POST'] },
});

// REST: get game list
app.get('/games', (req, res) => {
    res.json(getGameList());
});

// REST: get public room tiers
app.get('/tiers', (req, res) => {
    const tiers = publicRooms.getTiers().map(t => ({
        ...t,
        waiting: publicRooms.getWaitingCount(t.id),
    }));
    res.json(tiers);
});

// Round timers map
const roundTimers = new Map();

function startRoundTimer(roomCode, duration) {
    if (roundTimers.has(roomCode)) clearTimeout(roundTimers.get(roomCode));
    const timer = setTimeout(() => {
        endRound(roomCode);
    }, duration * 1000);
    roundTimers.set(roomCode, timer);
}

function endRound(roomCode) {
    const room = roomManager.nextRound(roomCode);
    if (!room) return;

    if (room.state === 'results') {
        const sorted = [...room.players].sort((a, b) => b.score - a.score);
        io.to(roomCode).emit('game:results', { players: sorted });
    } else {
        const gameId = room.config.selectedGames[room.currentRoundIndex];
        const roundData = generateRoundData(gameId);
        io.to(roomCode).emit('game:round_start', {
            roundIndex: room.currentRoundIndex,
            totalRounds: room.config.selectedGames.length,
            gameId,
            roundData,
            duration: room.config.timePerRound,
        });
        startRoundTimer(roomCode, room.config.timePerRound);
    }
}

io.on('connection', (socket) => {
    console.log(`[+] Connected: ${socket.id}`);

    // Create room
    socket.on('room:create', ({ profile }, callback) => {
        const room = roomManager.createRoom(socket.id, profile);
        socket.join(room.code);
        callback({ room, gameList: getGameList() });
        console.log(`Room created: ${room.code} by ${profile.name}`);
    });

    // Join room
    socket.on('room:join', ({ roomCode, profile }, callback) => {
        const result = roomManager.joinRoom(roomCode.toUpperCase(), socket.id, profile);
        if (result.error) return callback({ error: result.error });
        socket.join(roomCode.toUpperCase());
        io.to(roomCode.toUpperCase()).emit('room:updated', { room: result.room });
        callback({ room: result.room, gameList: getGameList() });
    });

    // Admin: update config
    socket.on('admin:config', ({ roomCode, config }) => {
        const result = roomManager.updateConfig(roomCode, socket.id, config);
        if (result.error) return;
        io.to(roomCode).emit('room:updated', { room: result.room });
    });

    // Admin: start game
    socket.on('admin:start', ({ roomCode }) => {
        const result = roomManager.startGame(roomCode, socket.id);
        if (result.error) {
            socket.emit('error', { message: result.error });
            return;
        }
        const room = result.room;
        const gameId = room.config.selectedGames[0];
        const roundData = generateRoundData(gameId);

        io.to(roomCode).emit('game:started', { room });
        io.to(roomCode).emit('game:round_start', {
            roundIndex: 0,
            totalRounds: room.config.selectedGames.length,
            gameId,
            roundData,
            duration: room.config.timePerRound,
        });
        startRoundTimer(roomCode, room.config.timePerRound);
    });

    // Player: submit score for a round
    socket.on('game:submit_score', ({ roomCode, points }) => {
        roomManager.submitScore(roomCode, socket.id, points);
        const room = roomManager.getRoom(roomCode);
        if (room) {
            io.to(roomCode).emit('room:scores_updated', {
                players: room.players.map((p) => ({ id: p.id, name: p.name, score: p.score, coins: p.coins })),
            });
        }
    });

    // Admin: force end round
    socket.on('admin:end_round', ({ roomCode }) => {
        if (roundTimers.has(roomCode)) clearTimeout(roundTimers.get(roomCode));
        endRound(roomCode);
    });

    // Admin: reset room to lobby (play again)
    socket.on('admin:reset_lobby', ({ roomCode }) => {
        const room = roomManager.getRoom(roomCode);
        if (!room || room.adminId !== socket.id) return;
        if (roundTimers.has(roomCode)) clearTimeout(roundTimers.get(roomCode));
        const updatedRoom = roomManager.resetToLobby(roomCode);
        if (updatedRoom) {
            io.to(roomCode).emit('room:reset_lobby', { room: updatedRoom });
        }
    });

    // Disconnect
    socket.on('disconnect', () => {
        console.log(`[-] Disconnected: ${socket.id}`);

        // Leave public queue if in one
        publicRooms.leaveQueue(socket.id);

        // Check if player is in a game - emit offline status instead of removing
        const activeRoom = roomManager.getRoomByPlayer(socket.id);
        if (activeRoom && activeRoom.state === 'playing') {
            const player = activeRoom.players.find(p => p.id === socket.id);
            if (player) {
                io.to(activeRoom.code).emit('room:player_offline', {
                    playerId: socket.id,
                    playerName: player.name,
                });
            }
            // Still remove them server-side but notify room
        }

        const result = roomManager.leaveRoom(socket.id);
        if (!result) return;
        if (result.deleted) {
            if (roundTimers.has(result.roomCode)) clearTimeout(roundTimers.get(result.roomCode));
            roundTimers.delete(result.roomCode);
        } else if (activeRoom?.state !== 'playing') {
            // Only update room state in lobby, not during game (already notified with offline)
            io.to(result.roomCode).emit('room:updated', { room: result.room });
        }
    });

    // === PUBLIC ROOMS ===

    // Join a public tier queue
    socket.on('public:join', ({ tierId, profile, coins }, callback) => {
        const count = publicRooms.joinQueue(tierId, socket.id, profile, coins, (res) => {
            if (res.error) return callback({ error: res.error });
            socket.join(`queue_${tierId}`);
            // Broadcast waiting count update
            io.to(`queue_${tierId}`).emit('public:waiting', {
                tierId,
                count: publicRooms.getWaitingCount(tierId),
            });
            callback({ ok: true, tier: res.tier });
        });

        // Check if enough players to start
        tryStartPublicGame(tierId);
    });

    // Leave queue
    socket.on('public:leave', (_, callback) => {
        const tierId = publicRooms.leaveQueue(socket.id);
        if (tierId) {
            socket.leave(`queue_${tierId}`);
            io.to(`queue_${tierId}`).emit('public:waiting', {
                tierId,
                count: publicRooms.getWaitingCount(tierId),
            });
        }
        if (callback) callback({ ok: true });
    });
});

function tryStartPublicGame(tierId) {
    const tier = publicRooms.TIERS[tierId];
    if (!tier) return;
    const waiting = publicRooms.getWaitingCount(tierId);
    if (waiting < tier.minPlayers) return;

    // Take players (up to maxPlayers)
    const ready = publicRooms.getReadyTiers().find(r => r.tierId === tierId);
    if (!ready) return;
    const batch = ready.players.slice(0, tier.maxPlayers);

    // Clear those players from queue
    publicRooms.clearQueue(tierId);

    // Create a room using the first player as admin
    const admin = batch[0];
    const room = roomManager.createRoom(admin.socketId, admin.profile);
    room.isPublic = true;
    room.tier = tierId;
    room.pot = tier.entryFee * batch.length;

    // Join all players
    batch.forEach((p, i) => {
        const s = io.sockets.sockets.get(p.socketId);
        if (!s) return;
        s.join(room.code);
        if (i > 0) {
            roomManager.joinRoom(room.code, p.socketId, p.profile);
        }
        s.leave(`queue_${tierId}`);
    });

    // Pick random games
    const allGames = getGameList().map(g => g.id);
    const selected = allGames.sort(() => Math.random() - 0.5).slice(0, 5);
    roomManager.updateConfig(room.code, admin.socketId, {
        selectedGames: selected,
        timePerRound: 30,
    });

    const updatedRoom = roomManager.startGame(room.code, admin.socketId).room;

    io.to(room.code).emit('public:match_found', {
        room: updatedRoom,
        tier,
        pot: room.pot,
    });

    // Start first round
    const gameId = updatedRoom.config.selectedGames[0];
    const roundData = generateRoundData(gameId);
    io.to(room.code).emit('game:round_start', {
        roundIndex: 0,
        totalRounds: updatedRoom.config.selectedGames.length,
        gameId,
        roundData,
        duration: updatedRoom.config.timePerRound,
    });
    startRoundTimer(room.code, updatedRoom.config.timePerRound);
}



const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
});
