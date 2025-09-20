require('dotenv').config();
const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const cors = require('cors');
const fs = require('fs');
const axios = require('axios');
const path = a=>require('path').resolve(a);

// --- Server Setup ---
const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path('../client'))); // Serve frontend files

const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

// --- Game State Management ---
const SYMBOLS = ["🍒", "🍋", "⭐", "💎", "7️⃣"];
const VALUES = { "🍒": 1, "🍋": 2, "⭐": 3, "💎": 4, "7️⃣": 5 };
const games = {};

function initializeGames() {
    for (let i = 1; i <= 5; i++) {
        games[i] = {
            players: {}, // Stores player ws connections
            state: {
                readyA: false,
                readyB: false,
                stakeA: 100,
                stakeB: 100,
                balanceA: 1000,
                balanceB: 1000,
                resultA: ['🍒', '🍋', '⭐'],
                resultB: ['🍒', '🍋', '⭐'],
                winner: null,
            }
        };
    }
}
initializeGames();

// --- WebSocket Communication ---
wss.on('connection', (ws) => {
    ws.on('message', (message) => {
        try {
            const data = JSON.parse(message);
            handleWebSocketMessage(ws, data);
        } catch (error) {
            console.error("Failed to parse message or handle:", message, error);
        }
    });

    ws.on('close', () => {
        // Find which player this was and remove them
        for (const gameId in games) {
            for (const player in games[gameId].players) {
                if (games[gameId].players[player] === ws) {
                    delete games[gameId].players[player];
                    console.log(`Player ${player} from game ${gameId} disconnected.`);
                    broadcast(gameId, {type: 'disconnect', player});
                    break;
                }
            }
        }
    });
});

function handleWebSocketMessage(ws, data) {
    const { type, gameId, player, payload } = data;
    const game = games[gameId];
    if (!game) return;

    switch (type) {
        case 'register':
            game.players[player] = ws;
            ws.send(JSON.stringify({ type: 'registered', gameState: game.state }));
            console.log(`Player ${player} registered for game ${gameId}`);
            break;

        case 'ready':
            const { stake } = payload;
            if (player === 'A') {
                game.state.readyA = !game.state.readyA;
                game.state.stakeA = stake;
            } else {
                game.state.readyB = !game.state.readyB;
                game.state.stakeB = stake;
            }
            broadcast(gameId, { type: 'gameStateUpdate', gameState: game.state });
            break;

        case 'spin':
            if (canSpin(gameId)) {
                // Deduct stake
                game.state.balanceA -= game.state.stakeA;
                game.state.balanceB -= game.state.stakeB;

                // Run spin logic
                const resultA = spinReels();
                const resultB = spinReels();
                const scoreA = calculateScore(resultA);
                const scoreB = calculateScore(resultB);

                let winner = 'Draw';
                if (scoreA > scoreB) winner = 'A';
                if (scoreB > scoreA) winner = 'B';

                const prize = Math.floor(game.state.stakeA * 1.7);

                if (winner === 'A') game.state.balanceA += prize;
                if (winner === 'B') game.state.balanceB += prize;
                if (winner === 'Draw') {
                    game.state.balanceA += game.state.stakeA;
                    game.state.balanceB += game.state.stakeB;
                }

                // Update state
                game.state.resultA = resultA;
                game.state.resultB = resultB;
                game.state.winner = winner;
                game.state.readyA = false;
                game.state.readyB = false;

                logTransaction({ type: 'spin', gameId, stake: game.state.stakeA, winner, balances: { A: game.state.balanceA, B: game.state.balanceB } });
                broadcast(gameId, { type: 'spinResult', gameState: game.state });
            }
            break;
    }
}

function broadcast(gameId, data) {
    const game = games[gameId];
    if (game) {
        for (const player in game.players) {
            const client = game.players[player];
            if (client.readyState === WebSocket.OPEN) {
                client.send(JSON.stringify(data));
            }
        }
    }
}

// --- Game Logic Helpers ---
function canSpin(gameId) {
    const { state } = games[gameId];
    return state.readyA && state.readyB && state.stakeA === state.stakeB && state.balanceA >= state.stakeA && state.balanceB >= state.stakeB;
}

function spinReels() {
    return [
        SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)],
        SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)],
        SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)],
    ];
}

function calculateScore(reels) {
    return reels.reduce((sum, symbol) => sum + VALUES[symbol], 0);
}

function logTransaction(transaction) {
    // In a real app, this would write to a persistent database.
    // For this task, we'll keep it simple and log to a file.
    fs.appendFile(path('./transactions.json'), JSON.stringify({ ...transaction, timestamp: new Date().toISOString() }) + '\n', (err) => {
        if (err) console.error("Failed to log transaction:", err);
    });
}


// --- HTTP Endpoints for Paystack ---

app.get('/config', (req, res) => {
    res.json({ publicKey: process.env.PAYSTACK_PUBLIC_KEY });
});

// This endpoint is called by the frontend after a successful deposit.
// It's a security measure to verify the transaction on the backend.
app.post('/verify-payment', async (req, res) => {
    const { reference, gameId, player } = req.body;
    if (!process.env.PAYSTACK_SECRET_KEY || !process.env.PAYSTACK_SECRET_KEY.startsWith('sk_')) {
        console.error("Paystack secret key is missing or invalid.");
        // Fallback to simulation if key is missing, but log an error.
        const amount = 5000;
        const game = games[gameId];
        if (game) {
            if (player === 'A') game.state.balanceA += amount;
            if (player === 'B') game.state.balanceB += amount;
            logTransaction({ type: 'deposit', gameId, player, amount });
            broadcast(gameId, { type: 'gameStateUpdate', gameState: game.state });
            return res.json({ success: true, message: 'Payment verified (SIMULATED) and balance updated.' });
        }
    }

    try {
        const response = await axios.get(`https://api.paystack.co/transaction/verify/${reference}`, {
            headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` }
        });
        const { status, data } = response.data;
        if (status && data.status === 'success') {
            const amount = data.amount / 100;
            const game = games[gameId];
            if (game) {
                if (player === 'A') game.state.balanceA += amount;
                if (player === 'B') game.state.balanceB += amount;
                logTransaction({ type: 'deposit', gameId, player, amount });
                broadcast(gameId, { type: 'gameStateUpdate', gameState: game.state });
                res.json({ success: true, message: 'Payment verified and balance updated.' });
            } else {
                res.status(400).json({ success: false, message: 'Game not found.' });
            }
        } else {
            res.status(400).json({ success: false, message: 'Payment verification failed.' });
        }
    } catch (error) {
        console.error("Paystack verification error:", error.message);
        res.status(500).json({ success: false, message: 'An internal error occurred during payment verification.' });
    }
});

// This endpoint handles withdrawals. It requires bank details for the transfer.
app.post('/withdraw', async (req, res) => {
    const { gameId, player, amount, accountNumber, bankCode } = req.body;
    const game = games[gameId];

    if (!game || !amount || amount <= 0 || !accountNumber || !bankCode) {
        return res.status(400).json({ success: false, message: 'Invalid request details.' });
    }

    const balance = (player === 'A') ? game.state.balanceA : game.state.balanceB;
    if (balance < amount) {
        return res.status(400).json({ success: false, message: 'Insufficient balance.' });
    }

    if (!process.env.PAYSTACK_SECRET_KEY || !process.env.PAYSTACK_SECRET_KEY.startsWith('sk_')) {
        return res.status(500).json({ success: false, message: 'Server payment configuration is missing.' });
    }

    try {
        // 1. Create Transfer Recipient
        const recipientResponse = await axios.post('https://api.paystack.co/transferrecipient', {
            type: "nuban",
            name: `Player ${player} Game ${gameId}`,
            account_number: accountNumber,
            bank_code: bankCode,
            currency: "NGN"
        }, {
            headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` }
        });

        if (!recipientResponse.data.status) {
            return res.status(400).json({ success: false, message: 'Failed to create transfer recipient.' });
        }

        const recipient_code = recipientResponse.data.data.recipient_code;

        // 2. Initiate Transfer
        const transferResponse = await axios.post('https://api.paystack.co/transfer', {
            source: "balance",
            reason: "Casino Winnings",
            amount: amount * 100, // Amount in kobo
            recipient: recipient_code
        }, {
            headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` }
        });

        if (transferResponse.data.status) {
            // Deduct from balance only after successful transfer initiation
            if (player === 'A') {
                game.state.balanceA -= amount;
            } else {
                game.state.balanceB -= amount;
            }
            logTransaction({ type: 'withdrawal', gameId, player, amount });
            broadcast(gameId, { type: 'gameStateUpdate', gameState: game.state });
            res.json({ success: true, message: `Withdrawal of ₦${amount} initiated successfully.` });
        } else {
            res.status(400).json({ success: false, message: 'Failed to initiate transfer.' });
        }

    } catch (error) {
        console.error("Paystack withdrawal error:", error.response ? error.response.data : error.message);
        res.status(500).json({ success: false, message: 'An internal error occurred during withdrawal.' });
    }
});


// --- Start Server ---
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
