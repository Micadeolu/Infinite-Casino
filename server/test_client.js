const WebSocket = require('ws');

const GAME_ID = 1;
const URL = 'ws://localhost:3000';

// Create two clients to simulate two players in the same game
const clientA = new WebSocket(URL);
const clientB = new WebSocket(URL);

let stateA = {};
let stateB = {};

clientA.on('open', () => {
    console.log('Client A connected.');
    clientA.send(JSON.stringify({ type: 'register', gameId: GAME_ID, player: 'A' }));
});

clientB.on('open', () => {
    console.log('Client B connected.');
    clientB.send(JSON.stringify({ type: 'register', gameId: GAME_ID, player: 'B' }));
});

clientA.on('message', (message) => {
    const data = JSON.parse(message);
    console.log('Client A received:', data.type);
    stateA = data.gameState || stateA;

    // A simple sequence of actions for Player A
    if (data.type === 'registered' || data.type === 'gameStateUpdate') {
        if (!stateA.readyA) {
            console.log('Client A sending ready...');
            clientA.send(JSON.stringify({ type: 'ready', gameId: GAME_ID, player: 'A', payload: { stake: 100 } }));
        }
    }
});

clientB.on('message', (message) => {
    const data = JSON.parse(message);
    console.log('Client B received:', data.type);
    stateB = data.gameState || stateB;

    // A simple sequence of actions for Player B
    if (data.type === 'registered' || data.type === 'gameStateUpdate') {
        if (!stateB.readyB) {
            console.log('Client B sending ready...');
            clientB.send(JSON.stringify({ type: 'ready', gameId: GAME_ID, player: 'B', payload: { stake: 100 } }));
        }
    }

    // Once both are ready, Player B will initiate the spin
    if(stateA.readyA && stateB.readyB) {
        console.log('Both players ready. Client B sending spin...');
        clientB.send(JSON.stringify({ type: 'spin', gameId: GAME_ID, player: 'B' }));
    }

    if(data.type === 'spinResult') {
        console.log('--- SPIN RESULT ---');
        console.log('Winner:', data.gameState.winner);
        console.log('Player A Balance:', data.gameState.balanceA);
        console.log('Player B Balance:', data.gameState.balanceB);
        console.log('Test complete! Closing connections.');
        clientA.close();
        clientB.close();
        process.exit(0);
    }
});

clientA.on('close', () => console.log('Client A disconnected.'));
clientB.on('close', () => console.log('Client B disconnected.'));

clientA.on('error', (error) => console.error('Client A error:', error));
clientB.on('error', (error) => console.error('Client B error:', error));

// Timeout to prevent test from running forever
setTimeout(() => {
    console.error('Test timed out. Something went wrong.');
    process.exit(1);
}, 15000);
