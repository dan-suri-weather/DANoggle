// DANoggle engine: word lists, letter cubes, grid solver and scoring. No page code in here.
var Danoggle = (function () {
  'use strict';

  // Six faces per cube, 16 cubes. QU and IJ are single faces.
  var DICE = {
    en: ['A A E E G N', 'A B B J O O', 'A C H O P S', 'A F F K P S', 'A O O T T W', 'C I M O T U', 'D E I L R X', 'D E L R V Y',
         'D I S T T Y', 'E E G H N W', 'E E I N S U', 'E H R T V W', 'E I O S S T', 'E L R T T Y', 'H I M N U QU', 'H L N N R Z'],
    // Made for this game from how often letters occur in Dutch.
    nl: ['E E A N T S', 'E E O R L D', 'E E A N G K', 'E E I T R M', 'E A O S P B', 'E A I N L Z', 'E O U R K W', 'E O IJ N D T',
         'E I A T V H', 'E O U S G L', 'E IJ A R M P', 'E U I N B F', 'O A R S D V', 'I T N G H J', 'A K T L P C', 'N D R G Z M']
  };
  // A grid is thrown again if it holds fewer everyday words than this.
  var MIN_COMMON = { en: 45, nl: 30 };

  // ---------- Neighbours on the 4 x 4 grid ----------
  var NEAR = [];
  for (var i = 0; i < 16; i++) {
    NEAR.push([]);
    for (var j = 0; j < 16; j++) {
      var dr = Math.abs((i >> 2) - (j >> 2)), dc = Math.abs((i & 3) - (j & 3));
      if (i !== j && dr < 2 && dc < 2) NEAR[i].push(j);
    }
  }

  function maskOf(s) {
    var m = 0;
    for (var k = 0; k < s.length; k++) m |= 1 << (s.charCodeAt(k) - 97);
    return m;
  }

  // ---------- Word lists ----------
  var dicts = {}, loading = {};
  function loadDict(lang) {
    if (!loading[lang]) {
      loading[lang] = fetch('words-' + lang + '.txt').then(function (r) {
        if (!r.ok) throw new Error('words ' + r.status);
        return r.text();
      }).then(function (t) {
        var parts = t.split('\n\n'), common = parts[0].split('\n'), rest = parts[1].split('\n');
        var words = common.concat(rest), masks = new Int32Array(words.length);
        for (var k = 0; k < words.length; k++) masks[k] = maskOf(words[k]);
        dicts[lang] = { words: words, masks: masks, nCommon: common.length, set: new Set(words) };
        return dicts[lang];
      });
      loading[lang].catch(function () { delete loading[lang]; });
    }
    return loading[lang];
  }

  var defs = {}, defsLoading = {};
  function loadDefs(lang) {
    if (!defsLoading[lang]) {
      defsLoading[lang] = fetch('defs-' + lang + '.txt').then(function (r) {
        if (!r.ok) throw new Error('defs ' + r.status);
        return r.text();
      }).then(function (t) {
        var m = new Map();
        t.split('\n').forEach(function (l) { var k = l.indexOf('\t'); m.set(l.slice(0, k), l.slice(k + 1)); });
        return (defs[lang] = m);
      });
      defsLoading[lang].catch(function () { delete defsLoading[lang]; });
    }
    return defsLoading[lang];
  }
  // -> { text, base, baseText }
  function meaning(lang, w) {
    var v = defs[lang] && defs[lang].get(w);
    if (!v) return null;
    if (v[0] !== '=') return { text: v };
    var p = v.split('\t'), b = p[0].slice(1), bt = defs[lang].get(b) || '';
    if (bt[0] === '=') bt = bt.split('\t')[1] || '';
    return { text: p[1] || '', base: b, baseText: bt };
  }

  // ---------- Finding words ----------
  // Tiles spelling `word`, or null. Works for QU and IJ faces too.
  function findPath(tiles, word) {
    var path = [];
    function step(i, at, used) {
      var t = tiles[i];
      if (word.substr(at, t.length) !== t) return false;
      path.push(i); at += t.length; used |= 1 << i;
      if (at === word.length) return true;
      for (var k = 0; k < NEAR[i].length; k++) {
        var n = NEAR[i][k];
        if (!(used & (1 << n)) && step(n, at, used)) return true;
      }
      path.pop();
      return false;
    }
    for (var s = 0; s < 16; s++) if (step(s, 0, 0)) return path;
    return null;
  }

  // Every allowed word in the grid: { common: [...], other: [...] }
  function solve(lang, tiles, commonOnly) {
    var d = dicts[lang], not = ~maskOf(tiles.join('')), out = { common: [], other: [] };
    var end = commonOnly ? d.nCommon : d.words.length;
    for (var k = 0; k < end; k++) {
      if (d.masks[k] & not) continue;
      if (findPath(tiles, d.words[k])) (k < d.nCommon ? out.common : out.other).push(d.words[k]);
    }
    return out;
  }

  function shuffle(a) {
    for (var k = a.length - 1; k > 0; k--) {
      var n = Math.floor(Math.random() * (k + 1)), x = a[k]; a[k] = a[n]; a[n] = x;
    }
    return a;
  }
  function throwDice(lang) {
    return shuffle(DICE[lang].slice()).map(function (d) {
      return d.split(' ')[Math.floor(Math.random() * 6)].toLowerCase();
    });
  }
  function newGrid(lang) {
    var best = null, bestN = -1;
    for (var k = 0; k < 40; k++) {
      var t = throwDice(lang), n = solve(lang, t, true).common.length;
      if (n > bestN) { best = t; bestN = n; }
      if (n >= MIN_COMMON[lang]) break;
    }
    return best;
  }

  function points(w) {
    var n = w.length;
    return n < 3 ? 0 : n <= 4 ? 1 : n === 5 ? 2 : n === 6 ? 3 : n === 7 ? 5 : 11;
  }

  return {
    DICE: DICE, NEAR: NEAR, dicts: dicts, loadDict: loadDict, loadDefs: loadDefs, meaning: meaning,
    findPath: findPath, solve: solve, throwDice: throwDice, newGrid: newGrid, points: points,
    isWord: function (lang, w) { return dicts[lang].set.has(w); }
  };
})();
