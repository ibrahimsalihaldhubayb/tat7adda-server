const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const roomManager = require('./roomManager');
const { getGameList, generateRoundData } = require('./gameRegistry');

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

    // Disconnect
    socket.on('disconnect', () => {
        console.log(`[-] Disconnected: ${socket.id}`);
        const result = roomManager.leaveRoom(socket.id);
        if (!result) return;
        if (result.deleted) {
            if (roundTimers.has(result.roomCode)) clearTimeout(roundTimers.get(result.roomCode));
            roundTimers.delete(result.roomCode);
        } else {
            io.to(result.roomCode).emit('room:updated', { room: result.room });
        }
    });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
});
