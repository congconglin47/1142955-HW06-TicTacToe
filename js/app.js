(function () {
  'use strict';
  const { getResult, chooseMove } = window.TicTacToe;
  const $ = id => document.getElementById(id);
  const cells = [...document.querySelectorAll('.cell')];
  const SCORE_KEY = '1142955-hw06-scores-v1';
  let board = Array(9).fill(null);
  let moves = [];
  let thinking = false;
  let finished = false;
  let aiTimer = null;
  let toastTimer = null;
  let recordedResult = null;
  let soundEnabled = false;
  let audio = null;
  let scores = loadScores();

  function loadScores() {
    try {
      const saved = JSON.parse(localStorage.getItem(SCORE_KEY));
      if (saved && ['X', 'O', 'draw'].every(key => Number.isSafeInteger(saved[key]) && saved[key] >= 0)) return saved;
    } catch (_) { /* Play normally when browser storage is unavailable. */ }
    return { X: 0, O: 0, draw: 0 };
  }

  function saveScores() {
    $('player-score').textContent = scores.X;
    $('draw-score').textContent = scores.draw;
    $('computer-score').textContent = scores.O;
    try { localStorage.setItem(SCORE_KEY, JSON.stringify(scores)); } catch (_) { /* Storage is optional. */ }
  }

  function markSVG(mark) {
    return mark === 'X'
      ? '<svg viewBox="0 0 60 60" aria-hidden="true"><path d="m12 12 36 36"/><path d="M48 12 12 48"/></svg>'
      : '<svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="22" transform="rotate(-90 30 30)"/></svg>';
  }

  function render() {
    cells.forEach((cell, index) => {
      const mark = board[index];
      if (cell.dataset.mark !== (mark || '')) {
        cell.innerHTML = mark ? markSVG(mark) : '';
        cell.dataset.mark = mark || '';
      }
      cell.classList.toggle('x', mark === 'X');
      cell.classList.toggle('o', mark === 'O');
      cell.classList.toggle('last-move', moves.length > 0 && moves[moves.length - 1].index === index);
      cell.disabled = Boolean(mark || thinking || finished);
      cell.setAttribute('aria-label', `第 ${Math.floor(index / 3) + 1} 列第 ${index % 3 + 1} 行，${mark ? (mark === 'X' ? '你 X' : '電腦 O') : '空格'}`);
    });
    $('move-counter').textContent = `第 ${moves.length} / 9 步`;
    $('undo-button').disabled = moves.length === 0;
    $('board').setAttribute('aria-busy', String(thinking));
    $('turn-banner').classList.toggle('thinking', thinking);
    $('new-game-label').textContent = finished ? '再玩一局' : '重新開始';
    if (!finished) {
      $('status-title').textContent = thinking ? '電腦正在思考' : '輪到你出招';
      $('status-description').textContent = thinking ? '正在尋找最佳落點，稍等一下。' : moves.length ? '換你了，下一步會是關鍵嗎？' : '選一個空格，開始這場對決。';
      $('turn-symbol').textContent = thinking ? '○' : '×';
    }
    const history = $('move-history');
    history.replaceChildren();
    if (!moves.length) {
      const empty = document.createElement('li');
      empty.className = 'history-empty';
      empty.textContent = '棋盤還很安靜，等你畫下第一個 X。';
      history.append(empty);
    } else moves.forEach(({ index, mark }, order) => {
      const entry = document.createElement('li');
      entry.className = 'history-move';
      entry.innerHTML = `<small>${order + 1}</small><b class="text-${mark.toLowerCase()}">${mark === 'X' ? '×' : '○'}</b><span>${Math.floor(index / 3) + 1},${index % 3 + 1}</span>`;
      entry.setAttribute('aria-label', `第 ${order + 1} 步，${mark}，第 ${Math.floor(index / 3) + 1} 列第 ${index % 3 + 1} 行`);
      history.append(entry);
    });
    $('history-note').textContent = moves.length ? '位置以「列,行」表示' : '每一步，都算數。';
  }

  function playTone(mark, ending = false) {
    if (!soundEnabled) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      if (!audio) audio = new AudioContext();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(ending ? 660 : mark === 'X' ? 440 : 554, audio.currentTime);
      gain.gain.setValueAtTime(0.07, audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.18);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start();
      oscillator.stop(audio.currentTime + 0.2);
    } catch (_) { /* Sound must not interrupt a game. */ }
  }

  function finishIfNeeded() {
    const result = getResult(board);
    if (!result) return false;
    finished = true;
    thinking = false;
    recordedResult = result.winner || 'draw';
    scores[recordedResult]++;
    saveScores();
    render();
    if (result.winner) {
      $('status-title').textContent = result.winner === 'O' ? '這一局，電腦拿下！' : '漂亮，你連成一線！';
      $('status-description').textContent = result.winner === 'O' ? '再試一次，看看能不能逼出和局。' : '三格連線，獲得勝利。';
      $('turn-symbol').textContent = result.winner === 'O' ? '○' : '×';
      result.line.forEach(index => cells[index].classList.add('winner'));
      const point = index => [((index % 3) + 0.5) * 100, (Math.floor(index / 3) + 0.5) * 100];
      const [x1, y1] = point(result.line[0]);
      const [x2, y2] = point(result.line[2]);
      const line = $('win-line');
      Object.entries({ x1, y1, x2, y2 }).forEach(([key, value]) => line.setAttribute(key, value));
      $('win-overlay').classList.add('show');
    } else {
      $('status-title').textContent = '平分秋色，和局！';
      $('status-description').textContent = '能與不敗電腦打平，就是好棋。';
      $('turn-symbol').textContent = '=';
      cells.forEach((cell, index) => { cell.style.setProperty('--index', index); cell.classList.add('draw'); });
    }
    playTone('O', true);
    $('new-game').focus({ preventScroll: true });
    return true;
  }

  function play(index) {
    if (thinking || finished || board[index] !== null) return;
    board[index] = 'X';
    moves.push({ index, mark: 'X' });
    playTone('X');
    if (finishIfNeeded()) return;
    thinking = true;
    render();
    aiTimer = window.setTimeout(() => {
      aiTimer = null;
      const choice = chooseMove(board);
      if (choice === null) { thinking = false; render(); return; }
      board[choice] = 'O';
      moves.push({ index: choice, mark: 'O' });
      thinking = false;
      playTone('O');
      if (!finishIfNeeded()) {
        render();
        const nextCell = cells.find(cell => !cell.disabled);
        if (nextCell && document.activeElement === document.body) nextCell.focus({ preventScroll: true });
      }
    }, 580);
  }

  function clearEffects() {
    $('win-overlay').classList.remove('show');
    cells.forEach(cell => cell.classList.remove('winner', 'draw'));
  }

  function newGame() {
    window.clearTimeout(aiTimer);
    aiTimer = null;
    board = Array(9).fill(null);
    moves = [];
    thinking = false;
    finished = false;
    recordedResult = null;
    clearEffects();
    render();
  }

  function undo() {
    if (!moves.length) return;
    window.clearTimeout(aiTimer);
    aiTimer = null;
    if (recordedResult) {
      scores[recordedResult] = Math.max(0, scores[recordedResult] - 1);
      recordedResult = null;
      saveScores();
    }
    const previous = moves.pop();
    board[previous.index] = null;
    if (previous.mark === 'O' && moves.length) board[moves.pop().index] = null;
    thinking = false;
    finished = false;
    clearEffects();
    render();
    toast('已回到你上一次落子前。');
  }

  function toast(message) {
    window.clearTimeout(toastTimer);
    $('toast').textContent = message;
    $('toast').classList.add('visible');
    toastTimer = window.setTimeout(() => $('toast').classList.remove('visible'), 2200);
  }

  cells.forEach((cell, index) => cell.addEventListener('click', () => play(index)));
  $('new-game').addEventListener('click', newGame);
  $('undo-button').addEventListener('click', undo);
  $('sound-button').addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    $('sound-button').setAttribute('aria-pressed', String(soundEnabled));
    $('sound-button').title = soundEnabled ? '關閉音效' : '開啟音效';
    $('sound-label').textContent = soundEnabled ? '音效開啟' : '音效關閉';
    $('sound-waves').setAttribute('d', soundEnabled ? 'M16 8c2 2 2 6 0 8M19 5c4 4 4 10 0 14' : 'm16 9 5 6m0-6-5 6');
    playTone('X');
  });
  $('reset-scores').addEventListener('click', () => {
    scores = { X: 0, O: 0, draw: 0 };
    recordedResult = null;
    saveScores();
    toast('累積戰績已歸零。');
  });

  saveScores();
  render();
})();
