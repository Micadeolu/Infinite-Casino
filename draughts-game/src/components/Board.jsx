import React, { useState, useEffect } from 'react';
import Square from './Square';
import './Board.css';

const initializeBoard = () => {
  const board = Array(8).fill(null).map(() => Array(8).fill(null));
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const isDarkSquare = (row + col) % 2 !== 0;
      if (isDarkSquare) {
        if (row < 3) {
          board[row][col] = { player: 'white', isKing: false };
        } else if (row > 4) {
          board[row][col] = { player: 'red', isKing: false };
        }
      }
    }
  }
  return board;
};

const Board = () => {
  const [boardState, setBoardState] = useState(initializeBoard());
  const [currentPlayer, setCurrentPlayer] = useState('red');
  const [selectedPiece, setSelectedPiece] = useState(null);
  const [timer, setTimer] = useState(60);

  // Timer effect
  useEffect(() => {
    // Reset timer whenever the player changes
    setTimer(60);

    const interval = setInterval(() => {
      setTimer(prevTimer => prevTimer - 1);
    }, 1000);

    // Cleanup interval on component unmount or when currentPlayer changes
    return () => clearInterval(interval);
  }, [currentPlayer]);

  // Effect to handle turn forfeiture when timer runs out
  useEffect(() => {
    if (timer === 0) {
      alert(`Time's up for ${currentPlayer}! Turn forfeited.`);
      setCurrentPlayer(prevPlayer => (prevPlayer === 'red' ? 'white' : 'red'));
      setSelectedPiece(null); // Deselect any piece
    }
  }, [timer, currentPlayer]);


  const switchPlayer = () => {
    setCurrentPlayer(currentPlayer === 'red' ? 'white' : 'red');
  };

  const handleSquareClick = (row, col) => {
    if (selectedPiece) {
      const { row: startRow, col: startCol } = selectedPiece;
      const piece = boardState[startRow][startCol];
      const move = isValidMove(startRow, startCol, row, col, piece, boardState);

      if (move.valid) {
        const newBoardState = boardState.map(r => r.slice());
        let movedPiece = { ...piece };

        if ((movedPiece.player === 'red' && row === 0) || (movedPiece.player === 'white' && row === 7)) {
          movedPiece.isKing = true;
        }

        newBoardState[row][col] = movedPiece;
        newBoardState[startRow][startCol] = null;

        if (move.isCapture) {
          const capturedRow = startRow + (row - startRow) / 2;
          const capturedCol = startCol + (col - startCol) / 2;
          newBoardState[capturedRow][capturedCol] = null;
        }

        setBoardState(newBoardState);
        switchPlayer();
        setSelectedPiece(null);
      } else {
        setSelectedPiece(null);
      }
    } else {
      const piece = boardState[row][col];
      if (piece && piece.player === currentPlayer) {
        setSelectedPiece({ row, col });
      }
    }
  };

  const isValidMove = (startRow, startCol, endRow, endCol, piece, board) => {
    if (board[endRow][endCol] !== null) return { valid: false };
    const rowDiff = endRow - startRow;
    const colDiff = endCol - startCol;
    const absRowDiff = Math.abs(rowDiff);
    const absColDiff = Math.abs(colDiff);
    if (absColDiff === 0) return { valid: false };
    if (absRowDiff === 1 && absColDiff === 1) {
      if (piece.isKing) return { valid: true, isCapture: false };
      else {
        const forwardStep = piece.player === 'red' ? -1 : 1;
        if (rowDiff === forwardStep) return { valid: true, isCapture: false };
      }
    }
    if (absRowDiff === 2 && absColDiff === 2) {
      const capturedRow = startRow + rowDiff / 2;
      const capturedCol = startCol + colDiff / 2;
      const capturedPiece = board[capturedRow][capturedCol];
      if (capturedPiece && capturedPiece.player !== piece.player) {
        if (piece.isKing) return { valid: true, isCapture: true };
        else {
          const forwardStep = piece.player === 'red' ? -2 : 2;
          if (rowDiff === forwardStep) return { valid: true, isCapture: true };
        }
      }
    }
    return { valid: false };
  };

  const renderSquares = () => {
    const squares = [];
    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 8; j++) {
        const isSelected = selectedPiece && selectedPiece.row === i && selectedPiece.col === j;
        squares.push(
          <Square
            key={`${i}-${j}`}
            row={i}
            col={j}
            isGreen={(i + j) % 2 === 0}
            piece={boardState[i][j]}
            isSelected={isSelected}
            onClick={handleSquareClick}
          />
        );
      }
    }
    return squares;
  };

  return (
    <div>
      <div className="game-info">
        <h2>Current Player: {currentPlayer.toUpperCase()}</h2>
        <h3>Time Remaining: {timer}s</h3>
      </div>
      <div className="board">
        {renderSquares()}
      </div>
    </div>
  );
};

export default Board;
