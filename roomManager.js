// roomManager.js

const rooms = new Map();

function createRoom(adminSocketId, adminProfile) {
    const roomCode = Math.random().toString(36).substring(2, 8).toUpperCase();
    const room = {
        code: roomCode,
        adminId: adminSocketId,
        players: [
            {
                id: adminSocketId,
                name: adminProfile.name,
                avatar: adminProfile.avatar,
                coins: 1000,
                score: 0,
                isAdmin: true,
            },
        ],
        config: {
            selectedGames: [],
            timePerRound: 30, // seconds
        },
        state: 'lobby', // lobby | playing | results
        currentRoundIndex: 0,
        roundResults: [],
    };
    rooms.set(roomCode, room);
    return room;
}

function joinRoom(roomCode, socketId, profile) {
    const room = rooms.get(roomCode);
    if (!room) return { error: 'Room not found' };
    if (room.state !== 'lobby') return { error: 'Game already started' };
    if (room.players.find((p) => p.id === socketId)) return { error: 'Already in room' };

    room.players.push({
        id: socketId,
        name: profile.name,
        avatar: profile.avatar,
        coins: 1000,
        score: 0,
        isAdmin: false,
    });
    return { room };
}

function leaveRoom(socketId) {
    for (const [code, room] of rooms.entries()) {
        const idx = room.players.findIndex((p) => p.id === socketId);
        if (idx === -1) continue;

        room.players.splice(idx, 1);

        if (room.players.length === 0) {
            rooms.delete(code);
            return { roomCode: code, deleted: true };
        }

        // Transfer admin if the admin left
        if (room.adminId === socketId) {
            room.adminId = room.players[0].id;
            room.players[0].isAdmin = true;
        }

        return { roomCode: code, room, deleted: false };
    }
    return null;
}

function getRoom(roomCode) {
    return rooms.get(roomCode);
}

function getRoomByPlayer(socketId) {
    for (const room of rooms.values()) {
        if (room.players.find((p) => p.id === socketId)) return room;
    }
    return null;
}

function updateConfig(roomCode, adminId, config) {
    const room = rooms.get(roomCode);
    if (!room) return { error: 'Room not found' };
    if (room.adminId !== adminId) return { error: 'Not admin' };
    room.config = { ...room.config, ...config };
    return { room };
}

function startGame(roomCode, adminId) {
    const room = rooms.get(roomCode);
    if (!room) return { error: 'Room not found' };
    if (room.adminId !== adminId) return { error: 'Not admin' };
    if (room.config.selectedGames.length === 0) return { error: 'No games selected' };
    room.state = 'playing';
    room.currentRoundIndex = 0;
    return { room };
}

function submitScore(roomCode, socketId, points) {
    const room = rooms.get(roomCode);
    if (!room) return null;
    const player = room.players.find((p) => p.id === socketId);
    if (player) {
        player.score += points;
        player.coins += points;
    }
    return room;
}

function nextRound(roomCode) {
    const room = rooms.get(roomCode);
    if (!room) return null;
    room.currentRoundIndex++;
    if (room.currentRoundIndex >= room.config.selectedGames.length) {
        room.state = 'results';
    }
    return room;
}

function resetToLobby(roomCode) {
    const room = rooms.get(roomCode);
    if (!room) return null;
    // Reset game state but keep players
    room.state = 'lobby';
    room.currentRoundIndex = 0;
    room.roundResults = [];
    // Reset scores for all players
    room.players.forEach(p => { p.score = 0; });
    return room;
}

module.exports = {
    createRoom,
    joinRoom,
    leaveRoom,
    getRoom,
    getRoomByPlayer,
    updateConfig,
    startGame,
    submitScore,
    nextRound,
    resetToLobby,
};
