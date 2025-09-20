import React from 'react';
import Piece from './Piece';
import './Board.css';

const Square = ({ row, col, isGreen, piece, isSelected, onClick }) => {
  const squareColorClass = isGreen ? 'square green' : 'square white';

  const handleClick = () => {
    onClick(row, col);
  };

  return (
    <div className={squareColorClass} onClick={handleClick}>
      {piece && <Piece piece={piece} isSelected={isSelected} />}
    </div>
  );
};

export default Square;
