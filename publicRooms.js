// publicRooms.js - manages public matchmaking rooms with entry fees

const TIERS = {
    bronze: { id: 'bronze', name: 'برونزي', icon: '🥉', entryFee: 20, color: '#cd7f32', maxPlayers: 6, minPlayers: 2 },
    silver: { id: 'silver', name: 'فضي', icon: '🥈', entryFee: 50, color: '#aaa9ad', maxPlayers: 6, minPlayers: 2 },
    gold: { id: 'gold', name: 'ذهبي', icon: '🥇', entryFee: 100, color: '#ffd700', maxPlayers: 6, minPlayers: 2 },
    diamond: { id: 'diamond', name: 'ماسي', icon: '💎', entryFee: 500, color: '#b9f2ff', maxPlayers: 4, minPlayers: 2 },
    royal: { id: 'royal', name: 'ملكي', icon: '👑', entryFee: 1000, color: '#c084fc', maxPlayers: 4, minPlayers: 2 },
};

// waiting rooms: tier -> { players: [], timer: null }
const waitingRooms = {};
for (const tier of Object.keys(TIERS)) {
    waitingRooms[tier] = { players: [], timer: null };
}

function getTiers() {
    return Object.values(TIERS);
}

function getWaitingCount(tierId) {
    return waitingRooms[tierId]?.players.length ?? 0;
}

function joinQueue(tierId, socketId, profile, coinsBalance, callback) {
    const tier = TIERS[tierId];
    if (!tier) return callback({ error: 'غرفة غير موجودة' });
    if (coinsBalance < tier.entryFee) return callback({ error: `تحتاج ${tier.entryFee} عملة للدخول` });

    const waiting = waitingRooms[tierId];

    // Remove if already in queue
    waiting.players = waiting.players.filter(p => p.socketId !== socketId);

    waiting.players.push({ socketId, profile, coinsBalance });
    callback({ ok: true, waiting: waiting.players.length, tier });

    return waiting.players.length;
}

function leaveQueue(socketId) {
    for (const tier of Object.keys(waitingRooms)) {
        const w = waitingRooms[tier];
        const before = w.players.length;
        w.players = w.players.filter(p => p.socketId !== socketId);
        if (w.players.length < before) return tier;
    }
    return null;
}

function getReadyTiers() {
    // Returns tiers where min players are met
    const ready = [];
    for (const [tierId, waiting] of Object.entries(waitingRooms)) {
        const tier = TIERS[tierId];
        if (waiting.players.length >= tier.minPlayers) {
            ready.push({ tierId, tier, players: [...waiting.players] });
        }
    }
    return ready;
}

function clearQueue(tierId) {
    if (waitingRooms[tierId]) waitingRooms[tierId].players = [];
}

module.exports = { getTiers, getWaitingCount, joinQueue, leaveQueue, getReadyTiers, clearQueue, TIERS };
