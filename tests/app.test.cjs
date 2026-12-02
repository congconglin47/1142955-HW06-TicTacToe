const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const engine = require('../js/engine.js');

const source = fs.readFileSync(path.join(__dirname, '../js/app.js'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const SCORE_KEY = '1142955-hw06-scores-v1';

// Only browser APIs used by the controller are faked. The actual controller and
// result evaluator run unchanged; deterministic timers expose cancellation bugs.
function createGame({ aiMoves, savedScores, storageFailure = false } = {}) {
  let document;
  class Element {
    constructor(id = '') {
      this.id = id;
      this.dataset = {};
      this.disabled = false;
      this.children = [];
      this.attributes = new Map();
      this.listeners = new Map();
      this.classes = new Set();
      this.properties = new Map();
      this.style = { setProperty: (key, value) => this.properties.set(key, String(value)) };
      this.classList = {
        add: (...names) => names.forEach(name => this.classes.add(name)),
        remove: (...names) => names.forEach(name => this.classes.delete(name)),
        contains: name => this.classes.has(name),
        toggle: (name, force = !this.classes.has(name)) => {
          if (force) this.classes.add(name);
          else this.classes.delete(name);
          return force;
        },
      };
    }
    set textContent(value) { this.text = String(value); }
    get textContent() { return this.text || ''; }
    set innerHTML(value) { this.html = String(value); }
    get innerHTML() { return this.html || ''; }
    set className(value) { this.classes = new Set(String(value).split(/\s+/).filter(Boolean)); }
    get className() { return [...this.classes].join(' '); }
    setAttribute(name, value) { this.attributes.set(name, String(value)); }
    getAttribute(name) { return this.attributes.get(name) ?? null; }
    addEventListener(type, callback) {
      if (!this.listeners.has(type)) this.listeners.set(type, []);
      this.listeners.get(type).push(callback);
    }
    append(...children) { this.children.push(...children); }
    replaceChildren(...children) { this.children = [...children]; }
    focus() { document.activeElement = this; }
    click() {
      if (this.disabled) return;
      this.focus();
      this.forceClick();
    }
    forceClick() {
      for (const listener of this.listeners.get('click') || []) listener({ target: this });
    }
  }

  const elements = new Map([...html.matchAll(/\bid="([^"]+)"/g)].map((match) => [match[1], new Element(match[1])]));
  const cells = Array.from({ length: 9 }, (_, index) => {
    const cell = new Element(`cell-${index}`);
    cell.dataset.index = String(index);
    cell.classList.add('cell');
    return cell;
  });
  document = {
    getElementById: id => elements.get(id) || null,
    querySelectorAll: selector => selector === '.cell' ? cells : [],
    createElement: () => new Element(),
    body: new Element('body'),
  };
  document.activeElement = document.body;

  let now = 0;
  let nextTimer = 1;
  const timers = new Map();
  const setTimeout = (callback, delay) => {
    const id = nextTimer++;
    timers.set(id, { callback, due: now + delay });
    return id;
  };
  const clearTimeout = id => timers.delete(id);
  function tick(milliseconds) {
    const target = now + milliseconds;
    let runs = 0;
    while (true) {
      const next = [...timers].filter(([, value]) => value.due <= target).sort((a, b) => a[1].due - b[1].due)[0];
      if (!next) break;
      assert.ok(runs++ < 1000, 'timer callbacks must settle');
      now = next[1].due;
      timers.delete(next[0]);
      next[1].callback();
    }
    now = target;
  }

  const stored = new Map();
  if (savedScores !== undefined) stored.set(SCORE_KEY, savedScores);
  const localStorage = {
    getItem(key) {
      if (storageFailure) throw new Error('Storage blocked');
      return stored.get(key) ?? null;
    },
    setItem(key, value) {
      if (storageFailure) throw new Error('Storage blocked');
      stored.set(key, value);
    },
  };
  const scriptedMoves = aiMoves ? [...aiMoves] : null;
  const chooseMove = board => {
    if (!scriptedMoves) return engine.chooseMove(board, () => 0);
    const next = scriptedMoves.shift();
    assert.ok(Number.isInteger(next), 'script must provide every expected computer move');
    assert.equal(board[next], null, 'scripted computer move must be legal');
    return next;
  };
  vm.runInNewContext(source, {
    window: { TicTacToe: { getResult: engine.getResult, chooseMove }, setTimeout, clearTimeout },
    document,
    localStorage,
  }, { filename: 'app.js' });

  const element = id => elements.get(id);
  const marks = () => cells.map(cell => cell.dataset.mark || null);
  const score = () => ({
    X: Number(element('player-score').textContent),
    O: Number(element('computer-score').textContent),
    draw: Number(element('draw-score').textContent),
  });
  function play(index) { cells[index].click(); }
  function completeTurn(index) { play(index); tick(580); }
  return { cells, element, marks, score, play, completeTurn, tick, stored, timers, document };
}

test('initial state gives the human the first turn and restores stored scores', () => {
  const game = createGame({ savedScores: JSON.stringify({ X: 1, O: 3, draw: 2 }) });
  assert.deepEqual(game.marks(), Array(9).fill(null));
  assert.deepEqual(game.score(), { X: 1, O: 3, draw: 2 });
  assert.ok(game.cells.every(cell => !cell.disabled));
  assert.equal(game.element('undo-button').disabled, true);
  assert.equal(game.element('move-counter').textContent, '第 0 / 9 步');
  assert.equal(game.element('board').getAttribute('aria-busy'), 'false');
  assert.equal(game.timers.size, 0);
});

test('thinking blocks duplicate input and the computer makes exactly one delayed move', () => {
  const game = createGame();
  game.play(0);
  game.cells[1].forceClick(); // Exercise the guard even if a queued click reaches it.
  assert.equal(game.marks().filter(Boolean).length, 1);
  assert.ok(game.cells.every(cell => cell.disabled));
  assert.equal(game.element('board').getAttribute('aria-busy'), 'true');
  assert.equal(game.timers.size, 1);
  game.tick(579);
  assert.equal(game.marks().filter(Boolean).length, 1);
  game.tick(1);
  assert.equal(game.marks()[0], 'X');
  assert.equal(game.marks()[4], 'O');
  assert.equal(game.marks().filter(Boolean).length, 2);
  assert.equal(game.element('board').getAttribute('aria-busy'), 'false');
  assert.equal(game.element('move-history').children.length, 2);
  game.cells[0].forceClick();
  assert.equal(game.timers.size, 0);
  assert.equal(game.marks().filter(Boolean).length, 2);
});

test('starting over cancels the old AI timer even when a new game starts immediately', () => {
  const game = createGame();
  game.play(0);
  game.tick(300);
  game.element('new-game').click();
  assert.deepEqual(game.marks(), Array(9).fill(null));
  game.play(8);
  game.tick(280); // The cancelled first timer would have fired here.
  assert.equal(game.marks().filter(Boolean).length, 1);
  assert.equal(game.marks()[8], 'X');
  game.tick(300);
  assert.equal(game.marks().filter(Boolean).length, 2);
  assert.equal(game.marks()[4], 'O');
  game.element('new-game').click();
  game.tick(2000);
  assert.deepEqual(game.marks(), Array(9).fill(null));
  assert.deepEqual(game.score(), { X: 0, O: 0, draw: 0 });
});

test('undo cancels pending AI and removes both marks after a completed computer turn', () => {
  const game = createGame();
  game.play(0);
  game.element('undo-button').click();
  game.tick(600);
  assert.deepEqual(game.marks(), Array(9).fill(null));
  assert.equal(game.element('undo-button').disabled, true);
  assert.equal(game.element('board').getAttribute('aria-busy'), 'false');
  game.completeTurn(0);
  assert.equal(game.marks().filter(Boolean).length, 2);
  game.element('undo-button').click();
  assert.deepEqual(game.marks(), Array(9).fill(null));
  assert.ok(game.cells.every(cell => !cell.disabled));
  assert.equal(game.element('move-counter').textContent, '第 0 / 9 步');
  assert.equal(game.element('move-history').children.length, 1);
});

test('a computer win scores once, highlights its line, and undo reverses the result', () => {
  const game = createGame({ aiMoves: [3, 4, 5, 5] });
  [0, 1, 8].forEach(index => game.completeTurn(index));
  assert.deepEqual(game.score(), { X: 0, O: 1, draw: 0 });
  assert.equal(game.element('new-game-label').textContent, '再玩一局');
  assert.equal(game.element('win-overlay').classList.contains('show'), true);
  assert.equal(game.cells.filter(cell => cell.classList.contains('winner')).length, 3);
  assert.ok(game.cells.every(cell => cell.disabled));
  assert.equal(game.document.activeElement, game.element('new-game'));
  game.cells[6].forceClick();
  game.tick(2000);
  assert.deepEqual(game.score(), { X: 0, O: 1, draw: 0 });
  game.element('undo-button').click();
  assert.deepEqual(game.score(), { X: 0, O: 0, draw: 0 });
  assert.equal(game.marks().filter(Boolean).length, 4);
  assert.equal(game.element('win-overlay').classList.contains('show'), false);
  assert.equal(game.cells.filter(cell => cell.classList.contains('winner')).length, 0);
  game.completeTurn(8);
  assert.deepEqual(game.score(), { X: 0, O: 1, draw: 0 });
  assert.deepEqual(JSON.parse(game.stored.get(SCORE_KEY)), game.score());
  game.element('new-game').click();
  assert.deepEqual(game.score(), { X: 0, O: 1, draw: 0 });
});

test('a draw on the human ninth move is recorded and undo removes only that last X', () => {
  const game = createGame({ aiMoves: [1, 4, 5, 6] });
  [0, 2, 3, 7].forEach(index => game.completeTurn(index));
  game.play(8);
  assert.deepEqual(game.score(), { X: 0, O: 0, draw: 1 });
  assert.equal(game.marks().filter(Boolean).length, 9);
  assert.ok(game.cells.every(cell => cell.classList.contains('draw')));
  assert.equal(game.timers.size, 0, 'terminal human move must not schedule AI');
  game.element('undo-button').click();
  assert.deepEqual(game.score(), { X: 0, O: 0, draw: 0 });
  assert.equal(game.marks().filter(Boolean).length, 8);
  assert.equal(game.marks()[8], null);
  assert.equal(game.cells[8].disabled, false);
  assert.ok(game.cells.every(cell => !cell.classList.contains('draw')));
  game.play(8);
  assert.deepEqual(game.score(), { X: 0, O: 0, draw: 1 });
});

test('resetting scores after a result prevents undo from decrementing below zero', () => {
  const game = createGame({ aiMoves: [3, 4, 5, 5] });
  [0, 1, 8].forEach(index => game.completeTurn(index));
  game.element('reset-scores').click();
  assert.deepEqual(game.score(), { X: 0, O: 0, draw: 0 });
  game.element('undo-button').click();
  assert.deepEqual(game.score(), { X: 0, O: 0, draw: 0 });
  game.completeTurn(8);
  assert.deepEqual(game.score(), { X: 0, O: 1, draw: 0 });
});

test('corrupt or blocked browser storage does not prevent play and scoring', () => {
  for (const settings of [
    { savedScores: 'invalid JSON' },
    { savedScores: JSON.stringify({ X: -1, O: 0, draw: 0 }) },
    { savedScores: JSON.stringify({ X: 0, O: '1', draw: 0 }) },
    { storageFailure: true },
  ]) {
    const game = createGame({ ...settings, aiMoves: [3, 4, 5] });
    assert.deepEqual(game.score(), { X: 0, O: 0, draw: 0 });
    [0, 1, 8].forEach(index => game.completeTurn(index));
    assert.deepEqual(game.score(), { X: 0, O: 1, draw: 0 });
  }
});
