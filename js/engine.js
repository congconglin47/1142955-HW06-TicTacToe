(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TicTacToe = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const WIN_LINES = Object.freeze([
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6]
  ].map(Object.freeze));
  const MOVE_ORDER = [4, 0, 2, 6, 8, 1, 3, 5, 7];

  function isBoard(board) {
    return Array.isArray(board) && board.length === 9 &&
      Array.from(board).every(cell => cell === null || cell === 'X' || cell === 'O');
  }

  function getResult(board) {
    if (!isBoard(board)) return null;
    for (const line of WIN_LINES) {
      const [a, b, c] = line;
      if (board[a] && board[a] === board[b] && board[a] === board[c]) {
        return { winner: board[a], line: [...line] };
      }
    }
    return board.every(Boolean) ? { winner: null, line: null } : null;
  }

  // Scores are from O's perspective. Depth favors an early win.
  function minimax(board, isComputer, depth, cache) {
    const result = getResult(board);
    if (result) return result.winner === 'O' ? 10 - depth : result.winner === 'X' ? depth - 10 : 0;
    const key = board.map(cell => cell || '-').join('') + (isComputer ? 'O' : 'X');
    if (cache.has(key)) return cache.get(key);
    let best = isComputer ? -Infinity : Infinity;
    for (const index of MOVE_ORDER) {
      if (board[index] !== null) continue;
      board[index] = isComputer ? 'O' : 'X';
      const score = minimax(board, !isComputer, depth + 1, cache);
      board[index] = null;
      best = isComputer ? Math.max(best, score) : Math.min(best, score);
    }
    cache.set(key, best);
    return best;
  }

  function findBestMoves(board) {
    if (!isBoard(board) || getResult(board)) return [];
    const xs = board.filter(cell => cell === 'X').length;
    const os = board.filter(cell => cell === 'O').length;
    if (xs !== os + 1) return [];
    const working = [...board];
    const cache = new Map();
    let best = -Infinity;
    let choices = [];
    for (const index of MOVE_ORDER) {
      if (working[index] !== null) continue;
      working[index] = 'O';
      const score = minimax(working, false, 0, cache);
      working[index] = null;
      if (score > best) { best = score; choices = [index]; }
      else if (score === best) choices.push(index);
    }
    return choices;
  }

  function chooseMove(board, random = Math.random) {
    const choices = findBestMoves(board);
    if (!choices.length) return null;
    const value = Number(random());
    const offset = Number.isFinite(value) ? Math.min(choices.length - 1, Math.max(0, Math.floor(value * choices.length))) : 0;
    return choices[offset];
  }

  return Object.freeze({ WIN_LINES, getResult, findBestMoves, chooseMove });
});
