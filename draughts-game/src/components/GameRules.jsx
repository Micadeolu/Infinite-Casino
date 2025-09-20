import React from 'react';
import './GameRules.css';

const GameRules = ({ onClose }) => {
  return (
    <div className="rules-overlay">
      <div className="rules-content">
        <h2>Game Rules (English Draughts)</h2>
        <ul>
          <li>The game is played on an 8x8 board with 12 pieces per player.</li>
          <li>Pieces are placed on the dark squares.</li>
          <li>Players take turns moving one piece per turn. Red moves first.</li>
          <li>Regular pieces can only move forward diagonally to an adjacent empty square.</li>
          <li>
            To capture an opponent's piece, you must jump over it diagonally to the adjacent empty square.
            Multiple captures in a single turn are possible.
          </li>
          <li>
            If a player can make a capture, they must. (This rule is not yet strictly enforced in the game).
          </li>
          <li>
            When a piece reaches the last row on the opponent's side (the "king's row"), it is crowned a "King".
          </li>
          <li>
            Kings can move and capture diagonally both forwards and backwards.
          </li>
          <li>
            The game is won when one player captures all of their opponent's pieces or blocks them from making any legal move.
          </li>
        </ul>
        <button onClick={onClose}>Close</button>
      </div>
    </div>
  );
};

export default GameRules;
