import React, { useState } from 'react';
import Board from './components/Board';
import GameRules from './components/GameRules';
import './App.css';

function App() {
  const [showRules, setShowRules] = useState(false);

  return (
    <div className="App">
      <h1>Draughts Game</h1>
      <Board />
      <button className="rules-button" onClick={() => setShowRules(true)}>
        Show Rules
      </button>
      {showRules && <GameRules onClose={() => setShowRules(false)} />}
    </div>
  );
}

export default App;
