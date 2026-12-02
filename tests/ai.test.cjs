const test = require('node:test');
const assert = require('node:assert/strict');
const { WIN_LINES, getResult, findBestMoves, chooseMove } = require('../js/engine.js');

const emptyBoard = () => Array(9).fill(null);
const encode = (board) => board.map((cell) => cell || '-').join('');
const available = (board) => board.flatMap((cell, index) => cell === null ? [index] : []);

test('recognizes every winning line for both players and a full-board draw', () => {
  assert.equal(WIN_LINES.length, 8);
  for (const symbol of ['X', 'O']) {
    for (const line of WIN_LINES) {
      const board = emptyBoard();
      for (const index of line) board[index] = symbol;
      const result = getResult(board);
      assert.equal(result.winner, symbol);
      assert.deepEqual(result.line, line);
    }
  }
  assert.equal(getResult(emptyBoard()), null);
  assert.deepEqual(getResult(['X', 'O', 'X', 'X', 'O', 'O', 'O', 'X', 'X']), {
    winner: null,
    line: null,
  });
});

test('takes an immediate win and blocks an immediate human win', () => {
  const winningBoard = ['O', 'O', null, 'X', 'X', null, 'X', null, null];
  assert.deepEqual(findBestMoves(winningBoard), [2]);
  assert.equal(chooseMove(winningBoard, () => 0), 2);

  const blockingBoard = ['X', 'X', null, 'O', null, null, null, null, null];
  assert.deepEqual(findBestMoves(blockingBoard), [2]);
});

test('responds to a first corner with the center and avoids the opposite-corner fork', () => {
  assert.deepEqual(findBestMoves(['X', null, null, null, null, null, null, null, null]), [4]);
  const forkBoard = ['X', null, null, null, 'O', null, null, null, 'X'];
  assert.deepEqual([...findBestMoves(forkBoard)].sort((a, b) => a - b), [1, 3, 5, 7]);
});

test('move selection and evaluation leave the supplied board unchanged', () => {
  const board = Object.freeze(['X', null, null, null, 'O', null, null, null, 'X']);
  const before = [...board];
  const moves = findBestMoves(board);
  assert.ok(moves.length > 1, 'this position has several equally good responses');
  assert.ok(moves.includes(chooseMove(board, () => 0)));
  assert.ok(moves.includes(chooseMove(board, () => 0.999999)));
  assert.deepEqual(board, before);
  assert.equal(getResult(board), null);
});

test('returns no computer move outside a legal ongoing O turn', () => {
  const invalidBoards = [
    emptyBoard(),
    ['X', 'O', null, null, null, null, null, null, null],
    ['X', 'X', null, null, null, null, null, null, null],
    ['O', null, null, null, null, null, null, null, null],
    ['X', 'X', 'X', 'O', 'O', null, null, null, null],
    ['O', 'O', 'O', 'X', 'X', null, 'X', null, null],
    ['X', 'O', 'X', 'X', 'O', 'O', 'O', 'X', 'X'],
    [],
    ['X'],
    ['X', null, null, null, 'invalid', null, null, null, null],
    null,
  ];
  for (const board of invalidBoards) {
    assert.deepEqual(findBestMoves(board), [], `no move for ${JSON.stringify(board)}`);
    assert.equal(chooseMove(board), null, `no choice for ${JSON.stringify(board)}`);
  }
});

test('computer never loses across every human continuation and every optimal computer choice', (t) => {
  const visited = new Set();
  const outcomes = { computerWins: 0, draws: 0, humanWins: 0 };
  let computerPositions = 0;
  let computerBranches = 0;

  function visit(board, turn) {
    const key = encode(board);
    if (visited.has(key)) return;
    visited.add(key);
    const result = getResult(board);
    if (result) {
      if (result.winner === 'X') outcomes.humanWins++;
      else if (result.winner === 'O') outcomes.computerWins++;
      else outcomes.draws++;
      assert.notEqual(result.winner, 'X', `human can win at ${key}`);
      return;
    }

    const before = [...board];
    const moves = turn === 'X' ? available(board) : findBestMoves(board);
    assert.ok(moves.length > 0, `ongoing position must offer a move: ${key}`);
    assert.equal(new Set(moves).size, moves.length, `duplicate moves at ${key}`);
    assert.deepEqual(board, before, `engine mutated ${key}`);
    if (turn === 'O') {
      computerPositions++;
      computerBranches += moves.length;
    }
    for (const index of moves) {
      assert.ok(Number.isInteger(index) && index >= 0 && index < 9);
      assert.equal(board[index], null, `occupied move ${index} at ${key}`);
      const next = [...board];
      next[index] = turn;
      visit(next, turn === 'X' ? 'O' : 'X');
    }
  }

  visit(emptyBoard(), 'X');
  assert.equal(outcomes.humanWins, 0);
  assert.ok(outcomes.computerWins > 0, 'AI punishes human mistakes');
  assert.ok(outcomes.draws > 0, 'perfect human play can draw');
  t.diagnostic(`${visited.size} unique reachable positions; ${computerPositions} computer turns; ${computerBranches} optimal computer branches; ${outcomes.computerWins} computer-win positions; ${outcomes.draws} drawn positions; 0 human wins.`);
});

test('perfect human play can force a draw against all computer tie choices', () => {
  const memo = new Map();
  // Independent X minimax: X maximizes its outcome; O uses all engine choices.
  function solve(board, turn) {
    const key = encode(board);
    if (memo.has(key)) return memo.get(key);
    const result = getResult(board);
    if (result) return result.winner === 'X' ? 1 : result.winner === 'O' ? -1 : 0;
    const moves = turn === 'X' ? available(board) : findBestMoves(board);
    const scores = moves.map((index) => {
      const next = [...board];
      next[index] = turn;
      return solve(next, turn === 'X' ? 'O' : 'X');
    });
    const score = turn === 'X' ? Math.max(...scores) : Math.min(...scores);
    memo.set(key, score);
    return score;
  }
  assert.equal(solve(emptyBoard(), 'X'), 0);
});
