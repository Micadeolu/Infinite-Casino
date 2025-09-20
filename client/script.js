document.addEventListener('DOMContentLoaded', () => {
    let PAYSTACK_PUBLIC_KEY = "";
    const localState = {}; // Holds non-game state like winner announcement timers

    // --- Config and WebSocket Setup ---
    fetch('/config')
        .then(res => res.json())
        .then(config => {
            if (config.publicKey) {
                PAYSTACK_PUBLIC_KEY = config.publicKey;
            } else {
                console.error("Paystack Public Key not found in config.");
            }
        })
        .catch(err => console.error("Failed to fetch config:", err));
    const socket = new WebSocket(`ws://${window.location.host}`);

    socket.onopen = () => {
        console.log("WebSocket connection established.");
        // Register all player slots for all games
        for (let i = 1; i <= 5; i++) {
            socket.send(JSON.stringify({ type: 'register', gameId: i, player: 'A' }));
            socket.send(JSON.stringify({ type: 'register', gameId: i, player: 'B' }));
        }
    };

    socket.onmessage = (event) => {
        try {
            const data = JSON.parse(event.data);
            handleServerMessage(data);
        } catch (error) {
            console.error("Failed to parse server message:", event.data, error);
        }
    };

    socket.onclose = () => {
        console.log("WebSocket connection closed. Attempting to reconnect...");
        setTimeout(() => window.location.reload(), 5000);
    };

    socket.onerror = (error) => {
        console.error("WebSocket error:", error);
    };

    function handleServerMessage(data) {
        const { type, gameState, gameId } = data;
        switch (type) {
            case 'registered':
            case 'gameStateUpdate':
                updateUI(gameId, gameState);
                break;
            case 'spinResult':
                handleSpinAnimation(gameId, gameState);
                break;
            case 'disconnect':
                console.log(`Player ${data.player} disconnected from game ${gameId}`);
                break;
        }
    }

    function handleSpinAnimation(gameId, gameState) {
        const reelsA = document.getElementById(`reels-${gameId}-A`);
        const reelsB = document.getElementById(`reels-${gameId}-B`);
        const duration = 2000; // 2 seconds spin

        let animationsComplete = 0;
        const onAnimationComplete = () => {
            animationsComplete++;
            if (animationsComplete === 2) {
                updateUI(gameId, gameState);
            }
        };

        animateSpin(reelsA, duration, gameState.resultA, onAnimationComplete);
        animateSpin(reelsB, duration, gameState.resultB, onAnimationComplete);
    }

    function animateSpin(reelsContainer, duration, finalSymbols, callback) {
        const reels = reelsContainer.querySelectorAll('.reel');
        const animationInterval = 100;
        let elapsed = 0;

        reels.forEach(reel => { reel.textContent = '🎰'; });

        const spinInterval = setInterval(() => {
            reels.forEach(reel => {
                const randomSymbol = ["🍒", "🍋", "⭐", "💎", "7️⃣"][Math.floor(Math.random() * 5)];
                reel.textContent = randomSymbol;
            });
            elapsed += animationInterval;
            if (elapsed >= duration) {
                clearInterval(spinInterval);
                reels.forEach((reel, i) => {
                    reel.textContent = finalSymbols[i];
                });
                if (callback) callback();
            }
        }, animationInterval);
    }

    // --- Event Delegation ---
    const casinoFloor = document.querySelector('.casino-floor');
    casinoFloor.addEventListener('click', handleCasinoActions);

    function handleCasinoActions(e) {
        const target = e.target;
        const gameId = target.dataset.game;
        const player = target.dataset.player;

        if (target.classList.contains('ready-btn')) {
            const stake = document.getElementById(`stake-${gameId}-${player}`).value;
            sendMessage('ready', { gameId, player, payload: { stake: parseInt(stake) } });
        }
        if (target.classList.contains('spin-btn')) {
            sendMessage('spin', { gameId, player: 'A' }); // Either player can trigger spin
        }
        if (target.classList.contains('buy-credits-btn')) {
            buyCredits(gameId, player);
        }
        if (target.classList.contains('withdraw-btn')) {
            const amountStr = prompt("Enter amount to withdraw:", "100");
            const amount = parseInt(amountStr);
            if (amount && !isNaN(amount) && amount > 0) {
                const accountNumber = prompt("Enter your NUBAN account number:");
                const bankCode = prompt("Enter your bank code (e.g., 058 for GTBank):");
                if (accountNumber && bankCode) {
                    processWithdrawal(gameId, player, amount, accountNumber, bankCode);
                } else {
                    alert("Account number and bank code are required for withdrawal.");
                }
            }
        }
    }

    function sendMessage(type, data) {
        if (socket.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify({ ...data, type }));
        } else {
            alert("Not connected to server. Please refresh.");
        }
    }

    // --- UI Update Logic ---
    function updateUI(gameId, gameState) {
        if (!gameState) return;

        document.getElementById(`balance-${gameId}-A`).textContent = `₦${gameState.balanceA}`;
        document.getElementById(`balance-${gameId}-B`).textContent = `₦${gameState.balanceB}`;

        const readyBtnA = document.querySelector(`.ready-btn[data-game='${gameId}'][data-player='A']`);
        const readyBtnB = document.querySelector(`.ready-btn[data-game='${gameId}'][data-player='B']`);
        gameState.readyA ? readyBtnA.classList.add('ready-glow') : readyBtnA.classList.remove('ready-glow');
        gameState.readyB ? readyBtnB.classList.add('ready-glow') : readyBtnB.classList.remove('ready-glow');

        document.getElementById(`stake-${gameId}-A`).value = gameState.stakeA;
        document.getElementById(`stake-${gameId}-B`).value = gameState.stakeB;

        const spinBtn = document.getElementById(`spin-${gameId}`);
        spinBtn.disabled = !(gameState.readyA && gameState.readyB && gameState.stakeA === gameState.stakeB);

        const reelsA = document.getElementById(`reels-${gameId}-A`).querySelectorAll('.reel');
        const reelsB = document.getElementById(`reels-${gameId}-B`).querySelectorAll('.reel');
        reelsA.forEach((reel, i) => reel.textContent = gameState.resultA[i]);
        reelsB.forEach((reel, i) => reel.textContent = gameState.resultB[i]);

        const slotA = document.getElementById(`game-${gameId}-playerA`);
        const slotB = document.getElementById(`game-${gameId}-playerB`);
        slotA.classList.remove('winner-glow');
        slotB.classList.remove('winner-glow');

        if (gameState.winner) {
            if (gameState.winner === 'A') slotA.classList.add('winner-glow');
            if (gameState.winner === 'B') slotB.classList.add('winner-glow');

            if (localState[gameId] && localState[gameId].winnerTimer) {
                clearTimeout(localState[gameId].winnerTimer);
            }
            if(!localState[gameId]) localState[gameId] = {};
            localState[gameId].winnerTimer = setTimeout(() => {
                slotA.classList.remove('winner-glow');
                slotB.classList.remove('winner-glow');
            }, 3000);
        }

        const withdrawBtnA = document.getElementById(`withdraw-${gameId}-A`);
        const withdrawBtnB = document.getElementById(`withdraw-${gameId}-B`);
        withdrawBtnA.style.display = gameState.balanceA > 0 ? 'inline-block' : 'none';
        withdrawBtnB.style.display = gameState.balanceB > 0 ? 'inline-block' : 'none';
    }

    // --- Paystack and API Calls ---
    function buyCredits(gameId, player) {
        const handler = PaystackPop.setup({
            key: PAYSTACK_PUBLIC_KEY,
            email: `player_${gameId}_${player}@example.com`,
            amount: 5000 * 100, // ₦5000
            currency: "NGN",
            ref: '' + Math.floor((Math.random() * 1000000000) + 1),
            callback: function (response) {
                verifyPayment(response.reference, gameId, player);
            },
            onClose: function () {
                alert('Payment window closed.');
            }
        });
        handler.openIframe();
    }

    async function verifyPayment(reference, gameId, player) {
        try {
            const response = await fetch('/verify-payment', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ reference, gameId, player })
            });
            const data = await response.json();
            if (data.success) {
                alert('Payment successful and verified!');
            } else {
                alert('Payment verification failed: ' + data.message);
            }
        } catch (error) {
            console.error("Error verifying payment:", error);
            alert('An error occurred while verifying your payment.');
        }
    }

    async function processWithdrawal(gameId, player, amount, accountNumber, bankCode) {
        try {
            const response = await fetch('/withdraw', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ gameId, player, amount, accountNumber, bankCode })
            });
            const data = await response.json();
            if (data.success) {
                alert(data.message);
            } else {
                alert('Withdrawal failed: ' + data.message);
            }
        } catch (error) {
            console.error("Error processing withdrawal:", error);
            alert('An error occurred while processing your withdrawal.');
        }
    }
});
