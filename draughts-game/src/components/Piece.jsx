import React from 'react';
import './Piece.css';

const Piece = ({ piece, isSelected }) => {
  const pieceClasses = `piece ${piece.player} ${isSelected ? 'selected' : ''}`;
  return (
    <div className={pieceClasses}>
      {piece.isKing && <span className="king-icon">👑</span>}
    </div>
  );
};

export default Piece;
