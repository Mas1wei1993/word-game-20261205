// Wordfall — the game logic. Letters rain into 7 columns; the player spells
// words from touching tiles before any column fills to the top.
// No libraries, no network: words.js (WORDFALL_WORDS) is loaded before this file.
(function () {
  'use strict';

  var COLS = 7;
  var ROWS = 9;
  var MIN_WORD = 3;
  var CELL = 56;
  var GAP = 6;

  // Scrabble-style letter values: rare letters pay more.
  var LETTER_VALUES = {
    A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5,
    L: 1, M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4,
    W: 4, X: 8, Y: 4, Z: 10
  };
  // Weighted letter bag: common letters rain more often, so real words stay findable.
  var LETTER_BAG = 'EEEEEEEEEEEEAAAAAAAAAIIIIIIIIIOOOOOOOONNNNNNRRRRRRTTTTTTLLLLSSSSUUUUDDDDGGGBBCCMMPPFFHHVVWWYYKJXQZ';

  var LENGTH_MULT = { 3: 1, 4: 1.5, 5: 2, 6: 2.5, 7: 3, 8: 3.5 };
  var VOWELS = 'AEIOU';

  // ---------------------------------------------------------------- state
  var state = {
    status: 'ready', // ready | playing | over
    columns: [],     // columns[c] = array of tiles, bottom-up; tile = {id, letter, value}
    nextId: 1,
    queue: [],       // next letters to fall, shown in the preview
    selection: [],   // tiles picked this turn, in order: {col, row, tile}
    score: 0,
    best: 0,
    level: 1,
    combo: 0,        // consecutive valid words
    wordsFound: [],  // words banked this game, newest first
    longest: '',
    dropTimer: null,
    dropMs: 2200,
    muted: false
  };

  // ---------------------------------------------------------------- dom
  var $ = function (id) { return document.getElementById(id); };
  var boardEl, scoreEl, bestEl, levelEl, wordsEl, comboEl, messageEl,
    nextEl, foundEl, startScreen, endScreen, submitBtn, clearBtn, floatLayer;

  function tileClass(letter) {
    if (letter === 'J' || letter === 'X' || letter === 'Q' || letter === 'Z' || letter === 'K') return 'tile rare';
    if (VOWELS.indexOf(letter) !== -1) return 'tile vowel';
    return 'tile';
  }

  function pickLetter() {
    return LETTER_BAG[Math.floor(Math.random() * LETTER_BAG.length)];
  }

  function refillQueue() {
    while (state.queue.length < 3) state.queue.push(pickLetter());
  }

  function dropMsForLevel(level) {
    return Math.max(700, 2200 - (level - 1) * 200);
  }

  // ---------------------------------------------------------------- render
  function renderBoard() {
    boardEl.innerHTML = '';
    for (var c = 0; c < COLS; c++) {
      var col = state.columns[c];
      for (var r = 0; r < col.length; r++) {
        var tile = col[r];
        var el = document.createElement('div');
        el.className = tileClass(tile.letter);
        el.dataset.col = c;
        el.dataset.row = r;
        el.style.left = (c * (CELL + GAP)) + 'px';
        el.style.top = ((ROWS - 1 - r) * (CELL + GAP)) + 'px';
        el.innerHTML = tile.letter + '<small>' + tile.value + '</small>';
        if (isSelected(c, r)) el.classList.add('selected');
        boardEl.appendChild(el);
      }
    }
  }

  function renderHud() {
    scoreEl.textContent = state.score;
    bestEl.textContent = state.best;
    levelEl.textContent = state.level;
    wordsEl.textContent = state.wordsFound.length;
    var mult = comboMultiplier();
    comboEl.textContent = 'Combo \u00d7' + mult.toFixed(2).replace(/0$/, '');
    comboEl.classList.toggle('hot', state.combo >= 3);
    nextEl.innerHTML = '';
    state.queue.forEach(function (letter) {
      var d = document.createElement('div');
      d.className = 'next-tile' + (VOWELS.indexOf(letter) !== -1 ? ' vowel' : '') +
        ((letter === 'J' || letter === 'X' || letter === 'Q' || letter === 'Z' || letter === 'K') ? ' rare' : '');
      d.textContent = letter;
      nextEl.appendChild(d);
    });
    foundEl.innerHTML = '';
    if (state.wordsFound.length === 0) {
      var li = document.createElement('li');
      li.className = 'empty';
      li.textContent = 'None yet \u2014 your words will rain here.';
      foundEl.appendChild(li);
    } else {
      state.wordsFound.slice(0, 12).forEach(function (w) {
        var item = document.createElement('li');
        item.textContent = w;
        if (w.length >= 6) item.className = 'long';
        foundEl.appendChild(item);
      });
    }
  }

  function setMessage(text, kind) {
    messageEl.textContent = text;
    messageEl.className = 'message' + (kind ? ' ' + kind : '');
  }

  function floatScore(text, col) {
    var d = document.createElement('div');
    d.className = 'float-score';
    d.textContent = text;
    var rect = boardEl.getBoundingClientRect();
    d.style.left = (rect.left + col * (CELL + GAP) + 10) + 'px';
    d.style.top = (rect.top + 90) + 'px';
    floatLayer.appendChild(d);
    setTimeout(function () { d.remove(); }, 1200);
  }

  function showLevelBanner(level) {
    var d = document.createElement('div');
    d.className = 'level-banner';
    d.textContent = 'Level ' + level + ' \u2014 the rain falls faster!';
    document.body.appendChild(d);
    setTimeout(function () { d.remove(); }, 2400);
  }

  // ---------------------------------------------------------------- selection
  function isSelected(col, row) {
    return state.selection.some(function (s) { return s.col === col && s.row === row; });
  }

  function isAdjacent(col, row) {
    var last = state.selection[state.selection.length - 1];
    if (!last) return true;
    return Math.abs(col - last.col) <= 1 && Math.abs(row - last.row) <= 1;
  }

  function selectedWord() {
    return state.selection.map(function (s) { return s.tile.letter; }).join('');
  }

  function clickTile(col, row) {
    if (state.status !== 'playing') return;
    var tile = state.columns[col] && state.columns[col][row];
    if (!tile) return;
    var idx = -1;
    for (var i = 0; i < state.selection.length; i++) {
      if (state.selection[i].col === col && state.selection[i].row === row) { idx = i; break; }
    }
    if (idx !== -1) {
      // Tapping a picked tile unwinds the chain back to it.
      state.selection.length = idx;
      renderBoard();
      setMessage(selectedWord() ? 'Word so far: ' + selectedWord() : 'Pick a word, then press Enter.');
      return;
    }
    if (!isAdjacent(col, row)) {
      // A far tile starts a fresh word.
      state.selection = [{ col: col, row: row, tile: tile }];
    } else {
      state.selection.push({ col: col, row: row, tile: tile });
    }
    renderBoard();
    setMessage('Word so far: ' + selectedWord());
  }

  function clearSelection() {
    state.selection = [];
    renderBoard();
    setMessage('Pick a word, then press Enter.');
  }

  function undoLast() {
    state.selection.pop();
    renderBoard();
    setMessage(selectedWord() ? 'Word so far: ' + selectedWord() : 'Pick a word, then press Enter.');
  }

  // ---------------------------------------------------------------- scoring
  function comboMultiplier() {
    return Math.min(3, 1 + state.combo * 0.25);
  }

  function scoreWord(word) {
    var base = 0;
    for (var i = 0; i < word.length; i++) base += LETTER_VALUES[word[i]];
    var mult = (LENGTH_MULT[word.length] || 3.5) * comboMultiplier();
    return Math.round(base * mult);
  }

  function submitWord() {
    if (state.status !== 'playing') return;
    var word = selectedWord();
    if (word.length < MIN_WORD) {
      badWord(word.length === 0 ? 'Pick some tiles first!' : 'Too short \u2014 words need 3+ letters.');
      return;
    }
    if (!WORDFALL_WORDS.has(word.toLowerCase())) {
      badWord('\u201c' + word + '\u201d is not in the word list.');
      return;
    }
    // Valid word: clear the tiles, let the ones above fall, score it.
    var gained = scoreWord(word);
    state.score += gained;
    state.combo += 1;
    state.wordsFound.unshift(word);
    if (word.length > state.longest.length) state.longest = word;
    var cleared = state.selection.slice();
    var firstCol = cleared[0].col;
    // Remove from the top of each column downwards so row indices stay valid.
    cleared.sort(function (a, b) { return b.row - a.row; });
    cleared.forEach(function (s) { state.columns[s.col].splice(s.row, 1); });
    state.selection = [];
    renderBoard();
    renderHud();
    floatScore('+' + gained, firstCol);
    setMessage('\u201c' + word + '\u201d +' + gained + ' points! Combo \u00d7' + comboMultiplier().toFixed(2).replace(/0$/, '') + '.', 'good');
    var newLevel = 1 + Math.floor(state.wordsFound.length / 5);
    if (newLevel > state.level) {
      state.level = newLevel;
      state.dropMs = dropMsForLevel(state.level);
      restartDropTimer();
      renderHud();
      showLevelBanner(state.level);
    }
  }

  function badWord(text) {
    state.combo = 0;
    renderHud();
    boardEl.classList.remove('shake');
    void boardEl.offsetWidth; // restart the shake animation
    boardEl.classList.add('shake');
    // Clear the pick without touching the message (clearSelection would reset it).
    state.selection = [];
    renderBoard();
    setMessage(text + ' Combo reset.', 'bad');
  }

  // ---------------------------------------------------------------- rain
  function dropOne() {
    if (state.status !== 'playing') return;
    refillQueue();
    var letter = state.queue.shift();
    refillQueue();
    // Prefer the emptiest columns so the rain spreads instead of piling up.
    var minHeight = Math.min.apply(null, state.columns.map(function (c) { return c.length; }));
    var emptiest = [];
    for (var c = 0; c < COLS; c++) if (state.columns[c].length === minHeight) emptiest.push(c);
    var col = emptiest[Math.floor(Math.random() * emptiest.length)];
    if (state.columns[col].length >= ROWS) {
      endGame();
      return;
    }
    var tile = { id: state.nextId++, letter: letter, value: LETTER_VALUES[letter] };
    state.columns[col].push(tile);
    renderBoard();
    renderHud();
    // Mark the fresh tile (top of its column) so it drops in with an animation.
    var fresh = boardEl.querySelector('.tile[data-col="' + col + '"][data-row="' + (state.columns[col].length - 1) + '"]');
    if (fresh) fresh.classList.add('spawn');
    if (state.columns[col].length >= ROWS) {
      // The column just filled: one last chance is gone.
      endGame();
    }
  }

  function restartDropTimer() {
    if (state.dropTimer) clearInterval(state.dropTimer);
    state.dropTimer = setInterval(dropOne, state.dropMs);
  }

  // ---------------------------------------------------------------- game flow
  function newGame() {
    state.columns = [];
    for (var c = 0; c < COLS; c++) state.columns.push([]);
    state.selection = [];
    state.queue = [];
    state.score = 0;
    state.level = 1;
    state.combo = 0;
    state.wordsFound = [];
    state.longest = '';
    state.dropMs = dropMsForLevel(1);
    state.status = 'playing';
    refillQueue();
    renderBoard();
    renderHud();
    setMessage('Pick a word, then press Enter.');
    startScreen.classList.add('hidden');
    endScreen.classList.add('hidden');
    restartDropTimer();
    // Seed the board with a few tiles so the first word is findable right away.
    for (var i = 0; i < 10; i++) dropOne();
  }

  function endGame() {
    state.status = 'over';
    if (state.dropTimer) { clearInterval(state.dropTimer); state.dropTimer = null; }
    if (state.score > state.best) {
      state.best = state.score;
      try { localStorage.setItem('wordfall-best', String(state.best)); } catch (e) { /* private mode */ }
    }
    $('final-score').textContent = state.score;
    $('final-best').textContent = state.best;
    $('final-words').textContent = state.wordsFound.length;
    $('final-longest').textContent = state.longest || '\u2014';
    $('final-level').textContent = state.level;
    var line;
    if (state.score >= 500) line = 'A storm of words. Brilliant rescue work!';
    else if (state.score >= 200) line = 'Solid wordplay \u2014 the rain nearly had you.';
    else if (state.wordsFound.length > 0) line = 'You banked ' + state.wordsFound.length + ' word' + (state.wordsFound.length === 1 ? '' : 's') + '. Next time, clear the low tiles early.';
    else line = 'No words banked \u2014 tap touching tiles to spell a word, then press Enter.';
    $('final-line').textContent = line;
    renderHud();
    endScreen.classList.remove('hidden');
  }

  // ---------------------------------------------------------------- wiring
  function init() {
    boardEl = $('board');
    scoreEl = $('score');
    bestEl = $('best');
    levelEl = $('level');
    wordsEl = $('words-found');
    comboEl = $('combo');
    messageEl = $('message');
    nextEl = $('next-letters');
    foundEl = $('found-list');
    startScreen = $('start-screen');
    endScreen = $('end-screen');
    submitBtn = $('submit-btn');
    clearBtn = $('clear-btn');
    floatLayer = $('float-layer');
    try { state.best = parseInt(localStorage.getItem('wordfall-best') || '0', 10) || 0; } catch (e) { state.best = 0; }

    boardEl.addEventListener('click', function (ev) {
      var t = ev.target.closest('.tile');
      if (!t) return;
      clickTile(parseInt(t.dataset.col, 10), parseInt(t.dataset.row, 10));
    });
    submitBtn.addEventListener('click', submitWord);
    clearBtn.addEventListener('click', clearSelection);
    $('howto-btn').addEventListener('click', function () {
      if (state.status === 'playing') {
        state.status = 'ready';
        if (state.dropTimer) { clearInterval(state.dropTimer); state.dropTimer = null; }
      }
      startScreen.classList.remove('hidden');
    });
    $('new-btn').addEventListener('click', newGame);
    $('start-btn').addEventListener('click', newGame);
    $('again-btn').addEventListener('click', newGame);
    document.addEventListener('keydown', function (ev) {
      if (state.status !== 'playing') {
        if ((ev.key === 'Enter' || ev.key === ' ') && !startScreen.classList.contains('hidden')) { ev.preventDefault(); newGame(); }
        return;
      }
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); submitWord(); }
      else if (ev.key === 'Escape') { clearSelection(); }
      else if (ev.key === 'Backspace') { ev.preventDefault(); undoLast(); }
    });

    // A fresh board behind the start screen, so the first screenshot shows the game.
    state.columns = [];
    for (var c = 0; c < COLS; c++) state.columns.push([]);
    state.status = 'ready';
    refillQueue();
    for (var i = 0; i < 14; i++) {
      var letter = state.queue.shift();
      refillQueue();
      var col = Math.floor(Math.random() * COLS);
      if (state.columns[col].length < ROWS - 2) {
        state.columns[col].push({ id: state.nextId++, letter: letter, value: LETTER_VALUES[letter] });
      }
    }
    renderBoard();
    renderHud();
  }

  // Small testing hook: the CDP playtest drives the game through this.
  // Nothing here changes how a person plays; it only exposes the same actions.
  window.Wordfall = {
    state: state,
    newGame: newGame,
    clickTile: clickTile,
    submitWord: submitWord,
    clearSelection: clearSelection,
    endGame: endGame,
    dropOne: dropOne,
    debug: {
      fillColumn: function (col, letter) {
        while (state.columns[col].length < ROWS) {
          state.columns[col].push({ id: state.nextId++, letter: letter || 'X', value: LETTER_VALUES[letter || 'X'] });
        }
        renderBoard();
      },
      setDropMs: function (ms) { state.dropMs = ms; restartDropTimer(); },
      stopRain: function () { if (state.dropTimer) { clearInterval(state.dropTimer); state.dropTimer = null; } },
      placeWord: function (word) {
        // Lay a word along the bottom row so the playtest can select it.
        for (var i = 0; i < word.length && i < COLS; i++) {
          state.columns[i] = [{ id: state.nextId++, letter: word[i], value: LETTER_VALUES[word[i]] }];
        }
        renderBoard();
      }
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
