(function(){
  "use strict";

  const BOARD_SIZE_KEY = "2048modlab_boardsize";
  let SIZE = 4; // 4 (classic) or 3 (mini board); restored from localStorage just below
  try {
    const savedSize = parseInt(localStorage.getItem(BOARD_SIZE_KEY), 10);
    if (savedSize === 3 || savedSize === 4) SIZE = savedSize;
  } catch(e) {}
  const GAP = 10; // must match the grid-gap used for .board in style.css
  const DIR = { LEFT:0, DOWN:1, RIGHT:2, UP:3 };

  const TILE_BG = ["var(--bg0)","var(--bg2)","var(--bg4)","var(--bg8)","var(--bg16)","var(--bg32)","var(--bg64)",
                    "var(--bg128)","var(--bg256)","var(--bg512)","var(--bg1024)","var(--bg2048)","var(--bg4096)",
                    "var(--bg8192)","var(--bg16384)","var(--bg32768)","var(--bg65536)","var(--bg131072)"];
  const TILE_FG = ["var(--bg0)","var(--fg2)","var(--fg4)","var(--fg8)","var(--fg16)","var(--fg32)",
                    "var(--fg64)","var(--fg128)","var(--fg256)","var(--fg512)","var(--fg1024)","var(--fg2048)","var(--fg4096)",
                    "var(--fg8192)","var(--fg16384)","var(--fg32768)","var(--fg65536)","var(--fg131072)"];
  const TILE_SHADOW = ["rgba(0,0,0,0)","var(--shadow2)","var(--shadow4)","var(--shadow8)","var(--shadow16)","var(--shadow32)",
                    "var(--shadow64)","var(--shadow128)","var(--shadow256)","var(--shadow512)","var(--shadow1024)","var(--shadow2048)","var(--shadow4096)",
                    "var(--shadow8192)","var(--shadow16384)","var(--shadow32768)","var(--shadow65536)","var(--shadow131072)"];
  const TILE_OUTLINE = ["rgba(0,0,0,0)","var(--outline2)","var(--outline4)","var(--outline8)","var(--outline16)","var(--outline32)",
                    "var(--outline64)","var(--outline128)","var(--outline256)","var(--outline512)","var(--outline1024)","var(--outline2048)","var(--outline4096)",
                    "var(--outline8192)","var(--outline16384)","var(--outline32768)","var(--outline65536)","var(--outline131072)"];
  const MAX_TILE_IDX = TILE_BG.length - 1; // 131072

  // Tile values a .vth theme (and the theme-tab preview) can customize.
  const TILE_KEYS = [2,4,8,16,32,64,128,256,512,1024,2048,4096,8192,16384,32768,65536,131072];

  const MODS = [
    { key:"shy",        name:"Shy",       abbr:"SH", accent:"rgb(216, 148, 231)",
      desc:"New tiles spawn as far as possible from your big tiles.", incompatibleWith:["clingy"] },
    { key:"gravity",    name:"Gravity",   abbr:"GR", accent:"rgb(93,138,168)",
      desc:"Every move is performed repeatedly.", incompatibleWith:["sloth"] },
    { key:"touch",      name:"Touch",     abbr:"TC", accent:"rgb(0,150,136)",
      desc:"Only adjacent tiles can be merged." },
    { key:"blocked",    name:"Blocked",   abbr:"BL", accent:"rgb(40,36,30)",
      desc:"An unmergeable tile is spawned at the start of the game." },
    { key:"sloth",      name:"Sloth",     abbr:"SL", accent:"rgb(120, 100, 60)",
      desc:"Tiles only move one cell at a time.", incompatibleWith:["gravity"] },
    { key:"invisible",  name:"Invisible", abbr:"IV", accent:"rgb(150,140,140)",
      desc:"Only newly spawned tiles are shown." },
    { key:"coinflip",   name:"Coin Flip", abbr:"CF", accent:"rgb(212,175,55)",
      desc:"Spawnable tiles are equally likely to spawn.", incompatibleWith:["expert"] },
    { key:"greed",      name:"Greed",     abbr:"GD", accent:"rgb(60, 160, 80)",
      desc:"8's can also spawn: 2 (85%), 4 (10%), 8 (5%)." },
    { key:"volatile",   name:"Volatile",  abbr:"VL", accent:"rgb(252, 76, 228)",
      desc:"Two new tiles spawn after every move instead of one." },
    { key:"impatient",  name:"Impatient", abbr:"IM", accent:"rgb(255, 193, 7)",
      desc:"New tiles spawn before your move is performed, instead of after." },
    { key:"extrovert",  name:"Extrovert", abbr:"XT", accent:"rgb(255, 140, 66)",
      desc:"If the biggest tile sits in the same spot for 7 moves, it swaps with the tile in a fixed spot toward the center.",
      desc3:"If the biggest tile sits in the same spot for 7 moves, it teleports to the center of the board, swapping with whatever is there." },
    { key:"drunk",      name:"Drunk",     abbr:"DR", accent:"rgb(66, 133, 244)",
      desc:"You can't move in the same direction twice in a row." },
    { key:"doubledown", name:"Double Down", abbr:"DD", accent:"#38ff6d",
      desc:"You can't move opposite your previous move." },
    { key:"lockout",    name:"Lockout",   abbr:"LO", accent:"rgb(255, 79, 79)",
      desc:"A random direction is disabled every move." },
    { key:"offset",     name:"Offset",    abbr:"OS", accent:"#8B5CF6",
      desc:"Each tile is shown as its real value, the one above, or the one below. Re-rolled on every spawn and merge.", incompatibleWith:["invisible"] },
    { key:"clingy",     name:"Clingy",    abbr:"CL", accent:"rgb(255, 105, 180)",
      desc:"New tiles spawn as close as possible to your big tiles." },
    { key:"expert",     name:"Expert",    abbr:"EX", accent:"rgb(139, 0, 0)",
      desc:"Tiles are spawned to your disadvantage.", incompatibleWith:["coinflip"] },
    { key:"magician",   name:"Magician",  abbr:"MG", accent:"rgb(169, 54, 160)",
      desc:"Making the same merge twice spawns a temporary unmergeable block. Make unique merges to make it vanish." },
  ];

  // Build a symmetric incompatibility map so declaring the relationship on
  // just one side (e.g. only "coinflip" lists "expert") is enough - both
  // mods end up knowing about each other.
  const MOD_INCOMPATIBILITIES = {};
  MODS.forEach(m => { MOD_INCOMPATIBILITIES[m.key] = new Set(m.incompatibleWith || []); });
  MODS.forEach(m => {
    (m.incompatibleWith || []).forEach(otherKey => {
      if (MOD_INCOMPATIBILITIES[otherKey]) MOD_INCOMPATIBILITIES[otherKey].add(m.key);
    });
  });

  // The description to show for a mod on the current board size (a mod can
  // define desc3 to word itself differently on the 3x3 board).
  function modDesc(m){ return (SIZE === 3 && m.desc3) ? m.desc3 : m.desc; }

  let nextTileId = 1;

  const state = {
    board: null,          // grid of null | { id, value }
    magicCounter: null,   // grid of numbers, moves alongside board
    score:0, best:0, moveCount:0, gameOver:false,
    lastMergeValue:0,
    spawnLocs: [],
    lastMerges: [],        // [{consumedId, survivorId}] recorded during the most recent move, used to animate merges
    magicLog: [],   // history of merge values while Magician is active, newest first
    animationsEnabled: true,
    tapControlsEnabled: false,
    confirmRestartEnabled: false,
    theme: "light",
    lockedDir: null, // direction disabled this turn while Lockout is active
    lastMoveDir: null, // direction of the last move that actually changed the board, disabled this turn while Drunk is active
    mods: { gravity:false, invisible:false, magician:false, volatile:false, blocked:false, touch:false, coinflip:false, lockout:false, extrovert:false, expert:false, greed:false, sloth:false, shy:false, clingy:false, drunk:false, doubledown:false, impatient:false, offset:false },
    chaosMode: false,     // true once the "chaos" cheat code has been typed in the mods menu
    chaosLevel: 1,         // how many mods Chaos Mode keeps active at once (1-5)
    chaosActiveMods: [],   // keys of the mods Chaos Mode currently has switched on
    extrovertTracker: {}, // tile id -> { row, col, streak } for Extrovert's "stayed put" tracking
    spawnStats: { twos: 0, fours: 0, eights: 0 }, // count of real (non-sentinel) tile spawns, by value
    dirCounts: { 0:0, 1:0, 2:0, 3:0 }  // count of directional inputs received, keyed by DIR value
  };

  function loadBestScore() {
    try {
      const saved = localStorage.getItem(getBestScoreKey());
      state.best = saved ? parseInt(saved, 10) : 0;
    } catch(e) {
      state.best = 0;
    }
  }

  // ---------- persistence (save/restore + cross-tab sync) ----------
  // The full board (not just the best score) is persisted so that closing
  // the tab and coming back - or having the game open in several tabs at
  // once - doesn't lose progress. Every tab writes to the same localStorage
  // key after each move; other tabs pick up the change via the "storage"
  // event and re-render themselves to match, so all open instances of the
  // game always show the same, single, current board.
  const SAVE_KEY = "2048modlab_savegame";
  let restoringSave = false; // true while a save is being applied; guards against re-saving mid-restore

  // Copies a tile, carrying along its Offset roll (off: -1, 0 or +1) if it has one.
  function copyCell(cell){
    if (!cell) return null;
    const c = { id: cell.id, value: cell.value };
    if (typeof cell.off === "number") c.off = cell.off;
    return c;
  }

  function serializeBoard(grid){
    return grid.map(row => row.map(cell => copyCell(cell)));
  }

  function snapshotState(){
    return {
      size: SIZE,
      board: serializeBoard(state.board),
      magicCounter: state.magicCounter,
      score: state.score,
      best: state.best,
      moveCount: state.moveCount,
      gameOver: state.gameOver,
      lastMergeValue: state.lastMergeValue,
      spawnLocs: state.spawnLocs,
      magicLog: state.magicLog,
      lockedDir: state.lockedDir,
      lastMoveDir: state.lastMoveDir,
      mods: state.mods,
      chaosMode: state.chaosMode,
      chaosLevel: state.chaosLevel,
      chaosActiveMods: state.chaosActiveMods,
      extrovertTracker: state.extrovertTracker,
      spawnStats: state.spawnStats,
      dirCounts: state.dirCounts,
      nextTileId: nextTileId
    };
  }

  function saveGame(){
    if (restoringSave) return; // don't echo a just-applied remote save right back out
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(snapshotState()));
    } catch(e) {}
  }

  // Applies a previously-saved (or another tab's just-saved) snapshot to
  // the live state and redraws. Used both for the initial page load and
  // for picking up moves made in other open tabs.
  function applySnapshot(data){
    if (!data || !Array.isArray(data.board)) return false;

    restoringSave = true;
    revealReal = false;

    // Saves made before the 3x3 option existed carry no size, and were 4x4.
    const snapSize = data.size === 3 ? 3 : 4;
    if (snapSize !== SIZE) applyBoardSize(snapSize, true);

    state.board = data.board.map(row => row.map(cell => copyCell(cell)));
    state.magicCounter = Array.isArray(data.magicCounter) ? data.magicCounter : emptyGrid(0);
    state.score = typeof data.score === "number" ? data.score : 0;
    if (typeof data.best === "number") state.best = data.best;
    state.moveCount = typeof data.moveCount === "number" ? data.moveCount : 0;
    state.gameOver = !!data.gameOver;
    state.lastMergeValue = typeof data.lastMergeValue === "number" ? data.lastMergeValue : 0;
    state.spawnLocs = Array.isArray(data.spawnLocs) ? data.spawnLocs : [];
    state.magicLog = Array.isArray(data.magicLog) ? data.magicLog : [];
    state.lockedDir = (typeof data.lockedDir === "number") ? data.lockedDir : null;
    state.lastMoveDir = (typeof data.lastMoveDir === "number") ? data.lastMoveDir : null;
    if (data.mods) state.mods = Object.assign({}, state.mods, data.mods);
    state.chaosMode = !!data.chaosMode;
    state.chaosLevel = (typeof data.chaosLevel === "number" && data.chaosLevel >= 1 && data.chaosLevel <= 5) ? data.chaosLevel : 1;
    state.chaosActiveMods = Array.isArray(data.chaosActiveMods) ? data.chaosActiveMods : [];
    state.extrovertTracker = data.extrovertTracker && typeof data.extrovertTracker === "object" ? data.extrovertTracker : {};
    state.spawnStats = data.spawnStats && typeof data.spawnStats === "object"
      ? { twos: data.spawnStats.twos|0, fours: data.spawnStats.fours|0, eights: data.spawnStats.eights|0 }
      : { twos: 0, fours: 0, eights: 0 };
    state.dirCounts = data.dirCounts && typeof data.dirCounts === "object"
      ? { 0: data.dirCounts[0]|0, 1: data.dirCounts[1]|0, 2: data.dirCounts[2]|0, 3: data.dirCounts[3]|0 }
      : { 0:0, 1:0, 2:0, 3:0 };

    if (typeof data.nextTileId === "number") nextTileId = data.nextTileId;

    hideOverlay();
    stopAllMagicAnimations();
    tilesLayerEl.innerHTML = "";
    tileEls.clear();
    syncModCards();
    render();

    restoringSave = false;
    return true;
  }

  function loadGame(){
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      return applySnapshot(JSON.parse(raw));
    } catch(e){
      return false;
    }
  }

  // Fires in every OTHER tab whenever this key changes here - never in the
  // tab that made the change - which is exactly what's needed to mirror a
  // move made in one tab onto every other open instance.
  window.addEventListener("storage", (e) => {
    if (e.key !== SAVE_KEY || !e.newValue) return;
    try {
      applySnapshot(JSON.parse(e.newValue));
    } catch(err) {}
  });

  try {
    const savedAnim = localStorage.getItem("2048modlab_anim");
    if (savedAnim === "off") state.animationsEnabled = false;
  } catch(e) {}

  try {
    const savedTapControls = localStorage.getItem("2048modlab_tapcontrols");
    if (savedTapControls === "on") state.tapControlsEnabled = true;
  } catch(e) {}

  try {
    const savedTheme = localStorage.getItem("2048modlab_theme");
    if (savedTheme === "dark") state.theme = "dark";
  } catch(e) {}

  try {
    const savedConfirmRestart = localStorage.getItem("2048modlab_confirmrestart");
    if (savedConfirmRestart === "on") state.confirmRestartEnabled = true;
  } catch(e) {}

  try {
    const savedChaosLevel = parseInt(localStorage.getItem("2048modlab_chaoslevel"), 10);
    if (savedChaosLevel >= 1 && savedChaosLevel <= 5) state.chaosLevel = savedChaosLevel;
  } catch(e) {}

  // ---------- custom tile theme (.vth) ----------
  // Snapshot the CSS file's own light/dark tile colors *before* any custom
  // theme gets applied, so "Reset to Default" always has something true
  // to fall back to, and partial custom themes (e.g. only a few values
  // overridden) can be layered on top of the rest.
  function snapshotBuiltinTheme(mode){
    const prevAttr = document.documentElement.getAttribute("data-theme");
    document.documentElement.setAttribute("data-theme", mode);
    const cs = getComputedStyle(document.documentElement);
    const out = {};
    TILE_KEYS.forEach(v => {
      out[v] = {
        bg: cs.getPropertyValue(`--bg${v}`).trim(),
        fg: cs.getPropertyValue(`--fg${v}`).trim(),
        shadow: cs.getPropertyValue(`--shadow${v}`).trim() || "rgba(0,0,0,0)",
        outline: cs.getPropertyValue(`--outline${v}`).trim() || "rgba(0,0,0,0)",
        text: String(v)
      };
    });
    if (prevAttr === null) document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", prevAttr);
    return out;
  }

  const DEFAULT_THEME = {
    light: snapshotBuiltinTheme("light"),
    dark: snapshotBuiltinTheme("dark")
  };

  // { light:{2:{bg,fg,shadow,outline,text}, ...}, dark:{...} }, only the
  // values a person has actually overridden are present here. Anything not
  // in here falls back to DEFAULT_THEME.
  state.customTheme = null;

  // Converts a .vth file's JSON (per-mode objects keyed by "2".."65536"/"super",
  // each holding --tile-background / --tile-color / --tile-shadow-color /
  // --tile-outline-color / --tile-text) into our internal shape.
  function vthToInternal(vth){
    if (!vth || typeof vth !== "object") return null;
    const out = {};
    ["light","dark"].forEach(mode => {
      const src = vth[mode];
      if (!src || typeof src !== "object") return;
      const modeOut = {};
      Object.keys(src).forEach(key => {
        const v = key === "super" ? 131072 : parseInt(key, 10);
        if (!TILE_KEYS.includes(v)) return;
        const entry = src[key] || {};
        modeOut[v] = {
          bg: entry["--tile-background"] || null,
          fg: entry["--tile-color"] || null,
          shadow: entry["--tile-shadow-color"] || null,
          outline: entry["--tile-outline-color"] || null,
          text: (typeof entry["--tile-text"] === "string" && entry["--tile-text"]) || null
        };
      });
      if (Object.keys(modeOut).length) out[mode] = modeOut;
    });
    return Object.keys(out).length ? out : null;
  }

  // Converts our internal (possibly partial) custom theme + defaults back
  // into a full, portable .vth JSON structure for export.
  function internalToVth(){
    const vth = {};
    ["light","dark"].forEach(mode => {
      const eff = getEffectiveTheme(mode);
      const modeOut = {};
      TILE_KEYS.forEach(v => {
        const key = v === 131072 ? "super" : String(v);
        modeOut[key] = {
          "--tile-text": eff[v].text,
          "--tile-color": eff[v].fg,
          "--tile-background": eff[v].bg,
          "--tile-shadow-color": eff[v].shadow,
          "--tile-outline-color": eff[v].outline
        };
      });
      vth[mode] = modeOut;
    });
    return vth;
  }

  function getEffectiveTheme(mode){
    const base = DEFAULT_THEME[mode];
    const custom = state.customTheme && state.customTheme[mode];
    const eff = {};
    TILE_KEYS.forEach(v => {
      const b = base[v];
      const c = custom && custom[v];
      eff[v] = {
        bg: (c && c.bg) || b.bg,
        fg: (c && c.fg) || b.fg,
        shadow: (c && c.shadow) || b.shadow,
        outline: (c && c.outline) || b.outline,
        text: (c && c.text) || b.text
      };
    });
    return eff;
  }

  // Live lookup used while rendering tiles: value -> display text, kept in
  // sync with whichever theme (default or custom) is currently active.
  let currentTileText = {};

  function applyThemeVars(){
    const eff = getEffectiveTheme(state.theme);
    TILE_KEYS.forEach(v => {
      document.documentElement.style.setProperty(`--bg${v}`, eff[v].bg);
      document.documentElement.style.setProperty(`--fg${v}`, eff[v].fg);
      document.documentElement.style.setProperty(`--shadow${v}`, eff[v].shadow);
      document.documentElement.style.setProperty(`--outline${v}`, eff[v].outline);
      currentTileText[v] = eff[v].text;
    });
  }

  const CUSTOM_THEME_KEY = "2048modlab_customtheme";

  function saveCustomTheme(){
    try {
      if (state.customTheme) localStorage.setItem(CUSTOM_THEME_KEY, JSON.stringify(state.customTheme));
      else localStorage.removeItem(CUSTOM_THEME_KEY);
    } catch(e) {}
  }

  try {
    const raw = localStorage.getItem(CUSTOM_THEME_KEY);
    if (raw){
      const parsed = JSON.parse(raw);
      const sampleMode = parsed && (parsed.light || parsed.dark);
      const sampleEntry = sampleMode && Object.values(sampleMode)[0];
      // Already-internal storage (has bg/fg keys) vs a raw .vth file someone saved earlier.
      state.customTheme = (sampleEntry && ("bg" in sampleEntry || "fg" in sampleEntry))
        ? parsed
        : vthToInternal(parsed);
    }
  } catch(e) { state.customTheme = null; }

  function applyTheme(){
    document.documentElement.setAttribute("data-theme", state.theme);
    applyThemeVars();
  }
  applyTheme();


  // ---------- helpers ----------

  function getBestScoreKey() {
    const sizeTag = SIZE === 3 ? "_3x3" : ""; // 4x4 keeps the original keys so old scores survive
    if (state.chaosMode) return "2048modlab_best_chaos_lvl" + state.chaosLevel + sizeTag;

    const active = MODS
    .filter(mod => state.mods[mod.key])
    .map(mod => mod.key)
    .sort();            // ensures order doesn't matter

    return "2048modlab_best_" + active.join("_") + sizeTag;
  }

  function emptyGrid(fill){ return Array.from({length:SIZE}, () => Array(SIZE).fill(fill)); }

  function emptyCells(){
    const cells = [];
    for (let r=0;r<SIZE;r++) for (let c=0;c<SIZE;c++) if (state.board[r][c] === null) cells.push([r,c]);
    return cells;
  }

  // ---------- Shy / Clingy mods: distance-scored spawns ----------
  // Every candidate (empty) cell is scored against every non-empty cell:
  // the straight-line (Pythagorean) distance between the two is multiplied
  // by the non-empty cell's tile value, and those products are summed.
  //   Shy:    picks the candidate(s) with the highest score, so new tiles
  //           land far from the big tiles.
  //   Clingy: same, except each distance is first flipped to
  //           (farthest distance - distance), where the farthest distance
  //           is the largest candidate-to-tile distance on the current
  //           board. Near tiles now count the most, so new tiles land
  //           next to the big tiles.
  // Ties are kept, so the caller's random pick breaks them. The move
  // direction no longer matters. With no tiles on the board every score is
  // 0, so every cell ties and the spawn is uniformly random. Shy and Clingy
  // are marked incompatible, so only one branch is ever live at a time.
  // (The direction parameter is kept only so existing callers still work.)
  function shyFilterCells(cells, direction){
    if (!state.mods.shy && !state.mods.clingy) return cells;
    if (cells.length === 0) return cells;

    const tiles = [];
    for (let r=0;r<SIZE;r++){
      for (let c=0;c<SIZE;c++){
        const t = state.board[r][c];
        if (t !== null) tiles.push([r, c, t.value]);
      }
    }
    if (tiles.length === 0) return cells;

    // distances[i][j] = distance from candidate i to non-empty cell j
    const distances = cells.map(([r,c]) => tiles.map(([tr,tc]) => Math.hypot(r-tr, c-tc)));

    let farthest = 0;
    if (state.mods.clingy){
      for (const row of distances) for (const d of row) if (d > farthest) farthest = d;
    }

    const scores = distances.map(row => {
      let sum = 0;
      for (let j=0;j<tiles.length;j++){
        const d = state.mods.clingy ? farthest - row[j] : row[j];
        sum += d * tiles[j][2];
      }
      return sum;
    });

    const EPS = 1e-9; // floating-point tolerance so equal-by-symmetry cells still tie
    const best = Math.max(...scores);
    const filtered = cells.filter((_, i) => scores[i] >= best - EPS);
    return filtered.length > 0 ? filtered : cells;
  }

  function rotateRightOnce(grid){
    const t = emptyGrid(null);
    for (let r=0;r<SIZE;r++) for (let c=0;c<SIZE;c++) t[r][c] = grid[SIZE-1-c][r];
    return t;
  }

  function rotateTimes(n){
    for (let i=0;i<n;i++){
      state.board = rotateRightOnce(state.board);
      state.magicCounter = rotateRightOnce(state.magicCounter);
    }
  }

  function boardsEqual(a,b){
    for (let r=0;r<SIZE;r++){
      for (let c=0;c<SIZE;c++){
        const av = a[r][c], bv = b[r][c];
        if ((av === null) !== (bv === null)) return false;
        if (av && bv && (av.id !== bv.id || av.value !== bv.value)) return false;
      }
    }
    return true;
  }

  function cloneBoard(g){
    return g.map(row => row.map(cell => copyCell(cell)));
  }

  // ---------- Offset mod ----------
  const OFFSET_FADE_MS = 250;   // fade out / fade in time when displayed values change
  let revealReal = false;       // true while the eye button is held/hovered after a loss
  let fadeNext = false;         // next renderTiles() should crossfade tiles whose shown value changed

  // Each tile carries a hidden `off` of -1, 0 or +1: it is DISPLAYED as
  // value * 2^off. Purely cosmetic - merging, scoring and every other mod
  // still use the real value. The roll is redone whenever a tile spawns or
  // is the result of a merge.
  //   - A 2 is never shown as a 1, and 131072+ is never shown one step up.
  //   - Freshly spawned 2s and 4s are only ever shown as a 2 or a 4.
  //   - Freshly spawned 8s (Greed) are only ever shown as a 4 or an 8.
  function rollOffset(value, isSpawn){
    if (!(value >= 2)) return 0;               // obstacle / magic sentinels
    let opts = [-1, 0, 1];
    if (isSpawn && value === 2) opts = [0, 1];
    else if (isSpawn && value === 4) opts = [-1, 0];
    else if (isSpawn && value === 8) opts = [-1, 0];   // Greed's spawned 8s: shown as 4 or 8, never 16
    else if (value === 2) opts = [0, 1];
    else if (value >= 131072) opts = [-1, 0];
    return opts[Math.floor(Math.random() * opts.length)];
  }

  // Called wherever a tile is created by a merge.
  function setMergeOffset(cell){
    if (state.mods.offset) cell.off = rollOffset(cell.value, false);
    else delete cell.off;
  }

  // Called for the tiles a spawn just put at these flat (r*SIZE+c) indices.
  function applySpawnOffsets(locs){
    if (!state.mods.offset) return;
    (locs || []).forEach(loc => {
      const cell = state.board[Math.floor(loc / SIZE)][loc % SIZE];
      if (cell) cell.off = rollOffset(cell.value, true);
    });
  }

  // The number a tile should be drawn as. Tiles without a roll yet (older
  // saves, Chaos Mode switching Offset in mid-game, setBoard) get one lazily.
  function displayValue(cell){
    if (!cell || !state.mods.offset || revealReal || !(cell.value >= 2)) return cell ? cell.value : 0;
    if (typeof cell.off !== "number") cell.off = rollOffset(cell.value, false);
    return cell.off < 0 ? cell.value / 2 : (cell.off > 0 ? cell.value * 2 : cell.value);
  }

  // ---------- Expert mod: adversarial spawn engine ----------
  // The engine itself (Expert's expectiminimax spawn search) lives in
  // adversarial-engine.js, loaded as a separate <script> before this file.
  // It needs a few things from here -- the shared game state, the SIZE
  // constant, the live spawn-probability function, and some small
  // helpers -- so those are handed in as dependencies, and what comes back
  // is the same expertSpawn(direction) function this file used to define
  // inline.
  // Built for a specific SIZE, so applyBoardSize() rebuilds it on a size change.
  let expertSpawn;
  function buildExpertEngine(){
    ({ expertSpawn } = createAdversarialEngine({
      SIZE,
      state,
      currentSpawnProbs,
      shyFilterCells,
      emptyCells,
      recordSpawnStat,
      consumeTileId: () => nextTileId++
    }));
  }
  buildExpertEngine();


  // ---------- game setup ----------
  function newGame(){
    revealReal = false;
    if (state.chaosMode){
      state.chaosActiveMods.forEach(key => {
        if (key === "blocked") removeBlockedTiles();
        if (key === "magician") removeMagicTiles();
        state.mods[key] = false;
      });

      const picked = chaosPickModSet(state.chaosLevel);
      picked.forEach(key => { state.mods[key] = true; });
      state.chaosActiveMods = picked;
    }

    state.board = emptyGrid(null);
    state.magicCounter = emptyGrid(0);
    state.score = 0;
    state.moveCount = 0;
    state.gameOver = false;
    state.lastMergeValue = 0;
    state.spawnLocs = [];
    state.magicLog = [];
    state.lockedDir = null;
    state.lastMoveDir = null;
    state.extrovertTracker = {};
    state.spawnStats = { twos: 0, fours: 0, eights: 0 };
    state.dirCounts = { 0:0, 1:0, 2:0, 3:0 };

    const s1 = randomSpawn();
    const s2 = randomSpawn();
    state.spawnLocs = [s1, s2].filter(x => x !== null);
    applySpawnOffsets(state.spawnLocs);

    if (state.mods.blocked) randomSpawnBlock();

    pickLockout();

    hideOverlay();
    lossFlashEl.classList.remove("pulse");
    stopAllMagicAnimations();
    tilesLayerEl.innerHTML = "";
    tileEls.clear();
    render();
    saveGame();
  }

  // Returns the values a spawn can take on and their probabilities,
  // reflecting whichever of Greed / Coin Flip are currently active:
  //   neither:            2 (90%), 4 (10%)
  //   Coin Flip only:     2 (50%), 4 (50%)
  //   Greed only:         2 (85%), 4 (10%), 8 (5%)
  //   Greed + Coin Flip:  2, 4, 8 all equally likely
  // Expert's adversarial engine reads this same function so its search
  // stays consistent with what can actually spawn.
  function currentSpawnProbs(){
    if (state.mods.greed && state.mods.coinflip){
      return { values: [2,4,8], probs: [1/3, 1/3, 1/3] };
    }
    if (state.mods.greed){
      return { values: [2,4,8], probs: [0.85, 0.10, 0.05] };
    }
    if (state.mods.coinflip){
      return { values: [2,4], probs: [0.5, 0.5] };
    }
    return { values: [2,4], probs: [0.9, 0.1] };
  }

  function pickWeightedValue(values, probs){
    const r = Math.random();
    let cum = 0;
    for (let i=0;i<values.length;i++){
      cum += probs[i];
      if (r < cum) return values[i];
    }
    return values[values.length-1];
  }

  function recordSpawnStat(val){
    if (val === 4) state.spawnStats.fours++;
    else if (val === 8) state.spawnStats.eights++;
    else state.spawnStats.twos++;
  }

  function randomSpawn(direction){
    const cells = shyFilterCells(emptyCells(), direction);
    if (cells.length === 0) return null;
    const { values, probs } = currentSpawnProbs();
    const val = pickWeightedValue(values, probs);
    const [r,c] = cells[Math.floor(Math.random()*cells.length)];
    state.board[r][c] = { id: nextTileId++, value: val };
    recordSpawnStat(val);
    return r*SIZE + c;
  }

  function randomSpawnBlock(direction){
    const cells = shyFilterCells(emptyCells(), direction);
    if (cells.length === 0) return null;
    const [r,c] = cells[Math.floor(Math.random()*cells.length)];
    state.board[r][c] = { id: nextTileId++, value: 1 }; // sentinel: permanent obstacle tile
    return r*SIZE + c;
  }

  // Clears every obstacle tile (the Blocked mod's sentinel value) off the
  // board. Used when Chaos Mode switches away from Blocked, since those
  // tiles are only meant to exist while Blocked is the active mod.
  function removeBlockedTiles(){
    for (let r=0;r<SIZE;r++){
      for (let c=0;c<SIZE;c++){
        if (state.board[r][c] && state.board[r][c].value === 1){
          state.board[r][c] = null;
          state.magicCounter[r][c] = 0;
        }
      }
    }
  }

  // ---------- move + merge ----------
  const BLOCKED = 0, MOVED = 1, MERGED = 2;

  function moveTileLeft(row, col, merged, mergeValues){
    const b = state.board, m = state.magicCounter;
    if (col === 0) return BLOCKED;

    if (b[row][col-1] === null){
      b[row][col-1] = b[row][col];
      m[row][col-1] = m[row][col];
      b[row][col] = null;
      m[row][col] = 0;
      return MOVED;
    }

    if (state.mods.magician && (m[row][col] !== 0 || m[row][col-1] !== 0)) return BLOCKED;

    if (b[row][col-1].value !== b[row][col].value) return BLOCKED;

    if (!merged[row][col-1]){
      const preMergeValue = b[row][col].value;
      state.lastMerges.push({ consumedId: b[row][col].id, survivorId: b[row][col-1].id });
      b[row][col-1].value *= 2;
      setMergeOffset(b[row][col-1]);
      b[row][col] = null;
      merged[row][col-1] = 1;
      state.score += b[row][col-1].value;
      
      mergeValues.push(preMergeValue);
      return MERGED;
    }

    return BLOCKED;
  }

  // "Touch" mod merge rule: two tiles merge only if their ORIGINAL columns
  // were exactly one apart, i.e. nothing (not even an empty cell) separated
  // them. Either or both tiles may still slide to meet in the middle; that
  // doesn't disqualify the merge. A tile that already merged this move can't
  // merge again (no chains). Ported from 2048_touch.c's merge_row_left().
  function mergeRowTouchLeft(row, magicRow, mergeValues){
    const newRow = Array(SIZE).fill(null);
    const newMagic = Array(SIZE).fill(0);
    let writeIndex = 0;
    let lastOrigCol = -2;   // original column of the tile now at newRow[writeIndex-1]
    let lastMerged = false; // whether that tile already merged this move

    for (let col=0; col<SIZE; col++){
      const cell = row[col];
      if (cell === null) continue;

      const prev = writeIndex > 0 ? newRow[writeIndex-1] : null;
      const prevMagic = writeIndex > 0 && state.mods.magician && newMagic[writeIndex-1] !== 0;
      const curMagic = state.mods.magician && magicRow[col] !== 0;

      if (prev !== null &&
          !lastMerged &&
          !prevMagic && !curMagic &&
          prev.value === cell.value &&
          (col - lastOrigCol === 1)){
        // Same value, previous tile hasn't merged yet, and the two tiles
        // were originally touching (no gap between them).
        state.lastMerges.push({ consumedId: cell.id, survivorId: prev.id });
        newRow[writeIndex-1] = { id: prev.id, value: prev.value * 2 };
        setMergeOffset(newRow[writeIndex-1]);
        state.score += newRow[writeIndex-1].value;
        mergeValues.push(newRow[writeIndex-1].value);
        lastMerged = true;
        lastOrigCol = col;
      } else {
        newRow[writeIndex] = cell;
        newMagic[writeIndex] = magicRow[col];
        writeIndex += 1;
        lastMerged = false;
        lastOrigCol = col;
      }
    }

    for (let i=0; i<SIZE; i++){
      row[i] = newRow[i];
      magicRow[i] = newMagic[i];
    }
  }

  function moveAndMergeOnce(direction){
    const mergeValues = [];

    rotateTimes(direction);

    if (state.mods.touch){
      for (let row=0; row<SIZE; row++){
        mergeRowTouchLeft(state.board[row], state.magicCounter[row], mergeValues);
      }
    } else {
      const merged = emptyGrid(0);
      for (let row=0; row<SIZE; row++){
        for (let col=0; col<SIZE; col++){
          if (state.board[row][col] === null) continue;
          let tempCol = col;
          let ret;
          do{
            ret = moveTileLeft(row, tempCol, merged, mergeValues);
            if (ret === MOVED) tempCol -= 1;
          } while (ret === MOVED && !state.mods.sloth);
        }
      }
    }

    rotateTimes((4 - direction) % 4);
    return mergeValues;
  }

  // ---------- lockout mechanics ----------
  // Dry-runs a move on a scratch copy of the board to see whether it would
  // change anything, without touching real game state (score or the
  // in-progress merge log included).
  function wouldMoveChange(direction){
    const savedBoard = state.board;
    const savedMagic = state.magicCounter;
    const savedScore = state.score;
    const savedMerges = state.lastMerges;

    state.board = cloneBoard(savedBoard);
    state.magicCounter = savedMagic.map(row => row.slice());
    state.lastMerges = [];
    const before = cloneBoard(state.board);
    moveAndMergeOnce(direction);
    const changed = !boardsEqual(before, state.board);

    state.board = savedBoard;
    state.magicCounter = savedMagic;
    state.score = savedScore;
    state.lastMerges = savedMerges;
    return changed;
  }

  // Picks a random direction to disable for the upcoming move. Never locks
  // the player's only remaining legal move, and prefers not to lock a
  // direction Drunk/Double Down are already blocking -- locking one of
  // those would be redundant and would just get waived immediately anyway.
  function pickLockout(){
    if (!state.mods.lockout){ state.lockedDir = null; return; }

    const allDirs = [DIR.LEFT, DIR.RIGHT, DIR.UP, DIR.DOWN];
    const validDirs = allDirs.filter(d => wouldMoveChange(d));
    const restricted = restrictedDirs();

    let pool = allDirs.filter(d => !restricted.has(d));
    if (pool.length === 0) pool = allDirs;

    let candidates = pool;
    if (validDirs.length <= 1){
      candidates = pool.filter(d => d !== validDirs[0]);
      if (candidates.length === 0) candidates = allDirs.filter(d => d !== validDirs[0]);
    }

    if (candidates.length === 0){ state.lockedDir = null; return; }
    state.lockedDir = candidates[Math.floor(Math.random() * candidates.length)];
  }

  // ---------- extrovert mechanics ----------
  // Every cell has a fixed "home" cell it teleports to. The four center
  // cells are everyone's ultimate home and map to themselves; the twelve
  // outer cells each belong to one of the four corner "cliques" (the corner
  // plus its two orthogonal neighbors) and map to the center cell on the
  // opposite side of the board, mirrored through the middle.
  const EXTROVERT_TARGETS = {
    4: [
      [[2,2],[2,2],[2,1],[2,1]],
      [[2,2],[1,1],[1,2],[2,1]],
      [[1,2],[2,1],[2,2],[1,1]],
      [[1,2],[1,2],[1,1],[1,1]]
    ],
    // 3x3: there's only one center cell, so every tile's home is that cell.
    3: [
      [[1,1],[1,1],[1,1]],
      [[1,1],[1,1],[1,1]],
      [[1,1],[1,1],[1,1]]
    ]
  };
  const EXTROVERT_STREAK_NEEDED = 8;

  // Extrovert's position tracking runs whenever the mod itself is on, and
  // also passively throughout all of Chaos Mode (per its own special rule),
  // even on moves where some other mod is the one currently switched on.
  function extrovertIsTracking(){
    return state.mods.extrovert || state.chaosMode;
  }
  
  function extrovertIsActive(){
      return state.mods.extrovert;
  }

  // Snaps the grid and the tiles layer to whole pixels. With fluid 1fr tracks
  // the cell size is fractional; the browser pixel-snaps painted backgrounds
  // but not transformed (composited) tiles, so the two disagree by up to a
  // pixel and the error grows toward the bottom-right. Using an integer cell
  // size and an integer origin makes both land on identical pixels.
  let lastLayoutKey = "";
  let gridCell = 0;
  function layoutBoard(){
    const sq = document.getElementById("boardSquare");
    const PAD = 12;
    const w = sq.clientWidth, h = sq.clientHeight;
    const inner = Math.min(w, h) - PAD*2;
    const cell = Math.max(0, Math.floor((inner - GAP*(SIZE-1)) / SIZE));
    const size = cell*SIZE + GAP*(SIZE-1);
    const rect = sq.getBoundingClientRect();
    // centre the grid in the leftover space, then nudge the origin onto a
    // whole device pixel so cells and tiles share the same pixel grid
    const dpr = window.devicePixelRatio || 1;
    let left = PAD + Math.floor((w - PAD*2 - size) / 2);
    let top  = PAD + Math.floor((h - PAD*2 - size) / 2);
    left += (Math.round((rect.left + left) * dpr) / dpr) - (rect.left + left);
    top  += (Math.round((rect.top  + top)  * dpr) / dpr) - (rect.top  + top);
    const key = [size, left.toFixed(3), top.toFixed(3)].join("|");
    gridCell = cell;
    if (key === lastLayoutKey) return;
    lastLayoutKey = key;
    for (const el of [cellGridEl, tilesLayerEl]){
      el.style.inset = "auto";
      el.style.left = left + "px";
      el.style.top = top + "px";
      el.style.width = size + "px";
      el.style.height = size + "px";
    }
  }

  function measureGrid(){
    layoutBoard();
    const cell = gridCell + "px";
    const pos = (r,c) => ({
      x: (c*(gridCell+GAP)) + "px",
      y: (r*(gridCell+GAP)) + "px"
    });
    return { cell, pos };
  }

  // Briefly rings the given cell to call out a teleport swap.
  function spawnExtrovertGlow(r, c){
    const g = measureGrid();
    const cell = g.cell;
    const {x, y} = g.pos(r, c);

    const glow = document.createElement("div");
    glow.className = "extrovert-glow";
    glow.style.width = cell;
    glow.style.height = cell;
    glow.style.transform = `translate(${x}, ${y})`;
    tilesLayerEl.appendChild(glow);
    setTimeout(() => glow.remove(), 650);
  }

  // Called once per successful move. Finds whichever tile(s) currently hold
  // the board's highest value, tracks how many moves in a row each has sat
  // in the same cell, and teleport-swaps any that have overstayed their
  // welcome (7+ moves) with the tile at their fixed home cell.
  function processExtrovert(){
    if (!extrovertIsTracking()){
      state.extrovertTracker = {};
      return;
    }

    let maxVal = 0;
    for (let r=0;r<SIZE;r++){
      for (let c=0;c<SIZE;c++){
        const cell = state.board[r][c];
        if (cell && cell.value > 1 && cell.value > maxVal) maxVal = cell.value;
      }
    }
    if (maxVal === 0) return;

    const stillHolding = new Set();

    for (let r=0;r<SIZE;r++){
      for (let c=0;c<SIZE;c++){
        // Skip tracking a tile that's already on its home cell (the four
        // center cells on 4x4, the single center cell on 3x3).
        const home = EXTROVERT_TARGETS[SIZE][r][c];
        if (home[0] === r && home[1] === c) continue;

        const cell = state.board[r][c];
        if (!cell || cell.value !== maxVal) continue;

        const id = cell.id;
        stillHolding.add(id);
        const prev = state.extrovertTracker[id];

        if (prev && prev.row === r && prev.col === c){
          prev.streak += 1;
          prev.value = maxVal;
          prev.id = id;
        } else {
          state.extrovertTracker[id] = { id:id, row:r, col:c, streak:1, value:maxVal };
        }

        if (
            extrovertIsActive() &&
            state.extrovertTracker[id].streak >= EXTROVERT_STREAK_NEEDED
        ){
          const [tr, tc] = EXTROVERT_TARGETS[SIZE][r][c];
          delete state.extrovertTracker[id];

          if (tr !== r || tc !== c){
            const other = state.board[tr][tc];
            state.board[r][c] = other;
            state.board[tr][tc] = cell;

            const tmpMagic = state.magicCounter[r][c];
            state.magicCounter[r][c] = state.magicCounter[tr][tc];
            state.magicCounter[tr][tc] = tmpMagic;

            if (other) delete state.extrovertTracker[other.id];

            spawnExtrovertGlow(r, c);
            spawnExtrovertGlow(tr, tc);
          }
        }
      }
    }

    for (const idKey in state.extrovertTracker){
      if (!stillHolding.has(Number(idKey))) delete state.extrovertTracker[idKey];
    }
  }

  // ---------- chaos mode ----------
  // Picks `count` mods at random, skipping any that would be incompatible
  // with a mod already chosen for this set, so Chaos Mode never lands on
  // two mutually-exclusive mods (e.g. Coin Flip + Expert) at once.
  function chaosPickModSet(count, excludeKeys){
    const exclude = excludeKeys || [];
    const keys = MODS.map(m => m.key).filter(k => !exclude.includes(k));
    // Fisher-Yates shuffle so the pick order is unbiased.
    for (let i = keys.length - 1; i > 0; i--){
      const j = Math.floor(Math.random() * (i + 1));
      [keys[i], keys[j]] = [keys[j], keys[i]];
    }
    const chosen = [];
    for (const k of keys){
      if (chosen.length >= count) break;
      if (chosen.some(c => MOD_INCOMPATIBILITIES[c].has(k))) continue;
      chosen.push(k);
    }
    return chosen;
  }

  // Turns Chaos Mode on (picking a fresh random set of state.chaosLevel
  // mods) or off (dropping whatever mods it currently has active). Always
  // starts a fresh game after, same as toggling a mod square by hand.
  function setChaosMode(on){
    state.chaosMode = on;
    MODS.forEach(m => state.mods[m.key] = false);
    state.chaosActiveMods = [];

    loadBestScore();
    newGame();       // newGame() picks the starting mod set itself when chaosMode is true
    syncModCards();  // sync AFTER, so the menu reflects whatever newGame() landed on
  }

  // Changes how many mods Chaos Mode keeps active at once (1-5), then
  // re-rolls a fresh set at the new size and starts a new game with it.
  function setChaosLevel(level){
    level = Math.max(1, Math.min(5, level|0));
    state.chaosLevel = level;
    try { localStorage.setItem("2048modlab_chaoslevel", String(level)); } catch(e) {}

    if (state.chaosMode){
      loadBestScore();
      newGame();
      syncModCards();
    }
  }

  // Called once per successful move while Chaos Mode is active. Each mod
  // currently active in the chaos set independently has a 10% chance to be
  // swapped out for a different random mod (still respecting incompatibility
  // with whatever else remains in the set). Returns true if Blocked just got
  // newly switched in, so the caller can spawn an obstacle tile in place of
  // this move's normal spawn.
  function maybeChaosSwitch(){
    if (!state.chaosMode) return false;

    const current = state.chaosActiveMods.slice();
    let blockedNewlyAdded = false;
    const hadOffset = !!state.mods.offset;

    for (let i = 0; i < current.length; i++){
      if (Math.random() >= 0.10) continue;

      const oldKey = current[i];
      const rest = current.filter((k, j) => j !== i);
      const incompatibleWithRest = MODS.map(m => m.key).filter(k => rest.some(r => MOD_INCOMPATIBILITIES[r].has(k)));
      const [newKey] = chaosPickModSet(1, [oldKey, ...rest, ...incompatibleWithRest]);
      if (!newKey) continue; // no valid replacement available, leave this slot as-is

      state.mods[oldKey] = false;
      if (oldKey === "blocked") removeBlockedTiles();
      if (oldKey === "magician") removeMagicTiles();

      state.mods[newKey] = true;
      if (newKey === "blocked") blockedNewlyAdded = true;
      current[i] = newKey;
    }

    state.chaosActiveMods = current;
    if (hadOffset !== !!state.mods.offset) fadeNext = true; // Offset just switched on/off: fade the tiles' displayed values
    return blockedNewlyAdded;
  }

  // ---------- magician mechanics ----------
  function getHighestTile(){
    let highest = 0;
    for (let r=0;r<SIZE;r++) for (let c=0;c<SIZE;c++){
      const cell = state.board[r][c];
      if (state.magicCounter[r][c] === 0 && cell && cell.value > highest) highest = cell.value;
    }
    return highest;
  }

  function magicCounterValue(highest){
    if (highest < 4) return 1;
    let counter = Math.floor(Math.log2(highest) + 1e-6) - 1;
    if (counter < 1) counter = 1;
    return counter;
  }

  function spawnMagicBlock(){
    const cells = emptyCells();
    if (cells.length === 0) return;
    const [r,c] = cells[Math.floor(Math.random()*cells.length)];
    const highest = getHighestTile();
    state.board[r][c] = { id: nextTileId++, value: -1 }; // magic sentinel
    state.magicCounter[r][c] = magicCounterValue(highest);
  }

  // Clears every magic (TV-static) sentinel tile off the board. Used when
  // Chaos Mode switches away from Magician, since those tiles only make
  // sense while Magician is the active mod.
  function removeMagicTiles(){
    for (let r=0;r<SIZE;r++){
      for (let c=0;c<SIZE;c++){
        if (state.magicCounter[r][c] !== 0){
          state.board[r][c] = null;
          state.magicCounter[r][c] = 0;
        }
      }
    }
  }

  function processMagic(mergeValues){
    let decrementThisMove = false;
    let spawnsNeeded = 0;

    for (let i=0;i<mergeValues.length;i++){
      let isDup = false;
      if (state.lastMergeValue === mergeValues[i]) isDup = true;
      for (let j=0;j<i;j++){ if (mergeValues[j] === mergeValues[i]){ isDup = true; break; } }
      if (isDup) spawnsNeeded++; else decrementThisMove = true;
    }

    if (mergeValues.length > 0) state.lastMergeValue = mergeValues[mergeValues.length-1];

    if (decrementThisMove && spawnsNeeded === 0){
      for (let r=0;r<SIZE;r++){
        for (let c=0;c<SIZE;c++){
          if (state.magicCounter[r][c] > 0){
            state.magicCounter[r][c]--;
            if (state.magicCounter[r][c] === 0) state.board[r][c] = null;
          }
        }
      }
    }

    for (let i=0;i<spawnsNeeded;i++) spawnMagicBlock();
  }

  // ---------- loss detection ----------
  function isLost(){
    for (let r=0;r<SIZE;r++){
      for (let c=0;c<SIZE;c++){
        const cur = state.board[r][c];
        if (cur === null) return false;
        const curMagic = state.mods.magician && state.magicCounter[r][c] !== 0;
        if (r !== SIZE-1){
          const down = state.board[r+1][c];
          if (down){
            const downMagic = state.mods.magician && state.magicCounter[r+1][c] !== 0;
            if (!curMagic && !downMagic && cur.value === down.value) return false;
          }
        }
        if (c !== SIZE-1){
          const right = state.board[r][c+1];
          if (right){
            const rightMagic = state.mods.magician && state.magicCounter[r][c+1] !== 0;
            if (!curMagic && !rightMagic && cur.value === right.value) return false;
          }
        }
      }
    }
    return true;
  }

  // Returns the direction opposite to the one given (LEFT<->RIGHT, UP<->DOWN).
  function oppositeDir(direction){
    return (direction + 2) % 4;
  }

  // The set of directions currently forbidden by Drunk/Double Down
  // (independent of whether each direction would even change the board).
  // Lockout is deliberately excluded here -- it has its own exception below
  // and should not be released just because Drunk/Double Down happen to be
  // trapping the player elsewhere.
  function restrictedDirs(){
    const restricted = new Set();
    if (state.mods.drunk && state.lastMoveDir !== null) restricted.add(state.lastMoveDir);
    if (state.mods.doubledown && state.lastMoveDir !== null) restricted.add(oppositeDir(state.lastMoveDir));
    return restricted;
  }

  // True if `direction` is a legal move (changes the board) and every other
  // direction is either blocked off by Drunk/Double Down or wouldn't change
  // the board anyway -- i.e. it's the player's only real way to move.
  // Lockout uses this on its own, so it only ever lets a move through when
  // it's truly the last resort (accounting for what Drunk/Double Down are
  // doing), rather than being disabled just because a bypass fired elsewhere.
  function isOnlyLegalMove(direction){
    if (!wouldMoveChange(direction)) return false;
    const allDirs = [DIR.LEFT, DIR.RIGHT, DIR.UP, DIR.DOWN];
    const restricted = restrictedDirs();
    return allDirs.every(d => d === direction || restricted.has(d) || !wouldMoveChange(d));
  }

  // True if, once every currently-active Drunk/Double Down restriction is
  // applied, no direction is left that both changes the board and is
  // unrestricted. In that case neither of those mods should block anything
  // this move -- otherwise, between them, they could trap the player with
  // zero legal moves even though each mod individually still sees "another
  // direction" as playable.
  function noUnrestrictedMoveLeft(){
    const allDirs = [DIR.LEFT, DIR.RIGHT, DIR.UP, DIR.DOWN];
    const restricted = restrictedDirs();
    return allDirs.every(d => restricted.has(d) || !wouldMoveChange(d));
  }

  // Places this move's new tile(s) on the board (obstacle/expert/random,
  // doubled up under Volatile), honoring whatever Chaos Mode rolled for
  // this move. Shared by the normal spawn-after-move flow and Impatient's
  // spawn-before-move flow -- both just call this at different points
  // relative to moveAndMergeOnce. Returns the flat indices spawned into.
  function spawnForMove(direction){
    const justSpawned = [];

    const chaosSwitchedToBlocked = state.chaosMode ? maybeChaosSwitch() : false;

    if (chaosSwitchedToBlocked){
      // Blocked just got dealt in by Chaos Mode: its obstacle tile takes
      // priority over the normal random spawn this move.
      const sB = randomSpawnBlock(direction);
      if (sB !== null) justSpawned.push(sB);
    } else {
      const s1 = state.mods.expert ? expertSpawn(direction) : randomSpawn(direction);
      if (s1 !== null) justSpawned.push(s1);
      if (state.mods.volatile){
        const s2 = state.mods.expert ? expertSpawn(direction) : randomSpawn(direction);
        if (s2 !== null) justSpawned.push(s2);
      }
    }

    applySpawnOffsets(justSpawned);
    return justSpawned;
  }

  // Impatient's spawned tile(s) may still slide or get merged away during
  // the move that follows them, so their original spawn position (a flat
  // r*SIZE+c index) can go stale. This walks each spawned tile's id
  // forward through this move's merge chain (state.lastMerges) to find
  // whatever id it ended up as -- itself, if it survived unmerged, or the
  // survivor it merged into otherwise -- and returns the current on-board
  // locations of those ids, so Invisible keeps revealing the right cells.
  function resolveSpawnLocs(ids){
    if (!ids || ids.length === 0) return [];
    const consumedToSurvivor = new Map();
    for (const m of state.lastMerges) consumedToSurvivor.set(m.consumedId, m.survivorId);

    const resolvedIds = new Set();
    ids.forEach(id => {
      let cur = id;
      const seen = new Set();
      while (consumedToSurvivor.has(cur) && !seen.has(cur)){
        seen.add(cur);
        cur = consumedToSurvivor.get(cur);
      }
      resolvedIds.add(cur);
    });

    const locs = [];
    for (let r=0;r<SIZE;r++){
      for (let c=0;c<SIZE;c++){
        const cell = state.board[r][c];
        if (cell && resolvedIds.has(cell.id)) locs.push(r*SIZE + c);
      }
    }
    return locs;
  }

  // ---------- top level move ----------
  function handleMove(direction){
    if (state.gameOver) return;
    if (modalOverlay.classList.contains("show")) return;
    if (infoModalOverlay.classList.contains("show")) return;

    if (state.mods.lockout && state.lockedDir === direction && !isOnlyLegalMove(direction)) return;

    if (!noUnrestrictedMoveLeft()){
      if (state.mods.drunk && state.lastMoveDir === direction) return;
      if (state.mods.doubledown && state.lastMoveDir !== null && oppositeDir(state.lastMoveDir) === direction) return;
    }

    let justSpawned = [];
    let impatientSpawnedIds = null;

    // Impatient spawns its new tile(s) BEFORE the slide/merge instead of
    // after. It only does so when this move would actually change the
    // board -- wouldMoveChange dry-runs the move on a scratch copy, same
    // check the real move uses below, just done up front here so nothing
    // is conjured onto the board for a no-op move. Because the spawn
    // lands on the board ahead of the move, Expert's adversarial search
    // (which already maximizes over all four directions when judging how
    // good a resulting position is for the player, regardless of which
    // direction is passed in) ends up picking the worst spawn against any
    // direction the player could take, not just the one about to be
    // played -- exactly the harder, direction-agnostic version of Expert
    // that makes sense once the tile shows up before the move does.
    if (state.mods.impatient && wouldMoveChange(direction)){
      justSpawned = spawnForMove(direction);
      state.spawnLocs = justSpawned;
      impatientSpawnedIds = justSpawned
        .map(loc => {
          const cell = state.board[Math.floor(loc / SIZE)][loc % SIZE];
          return cell ? cell.id : null;
        })
        .filter(id => id !== null);
    }

    const before = cloneBoard(state.board);
    state.lastMerges = [];
    let mergeValues = moveAndMergeOnce(direction);

    if (state.mods.gravity){
      let gravityBoard = cloneBoard(state.board);
      while (true){
        mergeValues = mergeValues.concat(moveAndMergeOnce(direction));
        if (boardsEqual(gravityBoard, state.board)) break;
        gravityBoard = cloneBoard(state.board);
      }
    }

    const changed = !boardsEqual(before, state.board);

    if (impatientSpawnedIds && impatientSpawnedIds.length){
      // Re-locate Impatient's spawn(s) now that the move has actually
      // played out, since they may have slid or merged elsewhere.
      state.spawnLocs = resolveSpawnLocs(impatientSpawnedIds);
    }

    if (changed){
      state.dirCounts[direction] = (state.dirCounts[direction] || 0) + 1;

      if (state.mods.magician){
        processMagic(mergeValues);
        
        // ONLY update the log if a merge actually happened this turn
        if (mergeValues.length > 0) {
          state.magicLog = [...mergeValues].sort((a, b) => b - a);
        }
        // If mergeValues.length is 0, we do NOTHING, 
        // leaving the old state.magicLog exactly as it was.
      }

      if (!state.mods.impatient){
        justSpawned = spawnForMove(direction);
        state.spawnLocs = justSpawned;
      }

      state.moveCount += 1;
      if (state.score > state.best){
        state.best = state.score;
        try { localStorage.setItem(getBestScoreKey(), String(state.best)); } catch(e) {}
      }

      processExtrovert();
      state.lastMoveDir = direction;
      pickLockout();
    }

    const wasGameOver = state.gameOver;
    if (isLost()){
      state.gameOver = true;
    }

    render();

    if (state.gameOver){
      if (!wasGameOver) triggerLossFlash();
    }

    saveGame();
  }

  // ---------- rendering ----------
  const cellGridEl = document.getElementById("cellGrid");
  const eyeBtnEl = document.getElementById("eyeBtn");
  const tilesLayerEl = document.getElementById("tilesLayer");
  const scoreValEl = document.getElementById("scoreVal");
  const bestValEl = document.getElementById("bestVal");
  const movesValEl = document.getElementById("movesVal");
  const overlayEl = document.getElementById("overlay");
  const overlayTitleEl = document.getElementById("overlayTitle");
  const overlaySubEl = document.getElementById("overlaySub");
  const activeModsRow = document.getElementById("activeModsRow");
  const modalOverlay = document.getElementById("modalOverlay");
  const infoModalOverlay = document.getElementById("infoModalOverlay");
  const magicLogEl = document.getElementById("magicLog");
  const magicLogListEl = document.getElementById("magicLogList");
  const extrovertLogEl = document.getElementById("extrovertLog");
  const extrovertLogListEl = document.getElementById("extrovertLogList");
  const overlayCloseBtn = document.getElementById("overlayClose");
  const confirmRestartOverlayEl = document.getElementById("confirmRestartOverlay");
  const confirmRestartCloseBtn = document.getElementById("confirmRestartClose");
  const confirmRestartCancelBtn = document.getElementById("confirmRestartCancel");
  const confirmRestartConfirmBtn = document.getElementById("confirmRestartConfirm");
  const boardWrapEl = document.getElementById("boardWrap");
  const lossFlashEl = document.getElementById("lossFlash");
  const lockoutGlowEls = {
    [DIR.LEFT]:  document.getElementById("lockoutGlowLeft"),
    [DIR.RIGHT]: document.getElementById("lockoutGlowRight"),
    [DIR.UP]:    document.getElementById("lockoutGlowUp"),
    [DIR.DOWN]:  document.getElementById("lockoutGlowDown"),
  };
  const drunkGlowEls = {
    [DIR.LEFT]:  document.getElementById("drunkGlowLeft"),
    [DIR.RIGHT]: document.getElementById("drunkGlowRight"),
    [DIR.UP]:    document.getElementById("drunkGlowUp"),
    [DIR.DOWN]:  document.getElementById("drunkGlowDown"),
  };
  const doubledownGlowEls = {
    [DIR.LEFT]:  document.getElementById("doubledownGlowLeft"),
    [DIR.RIGHT]: document.getElementById("doubledownGlowRight"),
    [DIR.UP]:    document.getElementById("doubledownGlowUp"),
    [DIR.DOWN]:  document.getElementById("doubledownGlowDown"),
  };
  const tapZoneEls = {
    [DIR.UP]:    document.getElementById("tapZoneUp"),
    [DIR.DOWN]:  document.getElementById("tapZoneDown"),
    [DIR.LEFT]:  document.getElementById("tapZoneLeft"),
    [DIR.RIGHT]: document.getElementById("tapZoneRight"),
  };

  // static empty cell backgrounds, rebuilt whenever the board size changes
  function buildCellBackgrounds(){
    cellGridEl.innerHTML = "";
    for (let i=0;i<SIZE*SIZE;i++){
      const d = document.createElement("div");
      d.className = "cell-bg";
      cellGridEl.appendChild(d);
    }
    document.documentElement.style.setProperty("--n", String(SIZE));
  }
  buildCellBackgrounds();

  // persistent DOM tile elements keyed by tile id, so CSS transitions can
  // animate a tile moving between renders instead of it being torn down
  // and rebuilt from scratch every time.
  const tileEls = new Map();

  // Switches the live board dimension (3 or 4): resizes the grid, rebuilds the
  // Expert engine for the new size and forces a re-layout. It does NOT touch
  // the game itself; callers either start a new game or load a matching save.
  function applyBoardSize(n, fromSave){
    SIZE = (n === 3) ? 3 : 4;
    try { localStorage.setItem(BOARD_SIZE_KEY, String(SIZE)); } catch(e) {}
    lastLayoutKey = "";
    buildCellBackgrounds();
    buildExpertEngine();
    tilesLayerEl.innerHTML = "";
    tileEls.clear();
    if (typeof syncBoardSizeButtons === "function") syncBoardSizeButtons();
    if (!fromSave && typeof renderModDescPanel === "function") renderModDescPanel();
  }

  // ---------- magic tile TV-static animation ----------
  // Each magic tile gets its own <canvas> driving a noise effect (per-pixel
  // crossfade between random bytes), keyed by the tile's persistent DOM
  // element so it survives re-renders and only tears down when the tile
  // itself is removed from the board.
  const magicAnimators = new Map(); // el -> { raf }

  function stopMagicAnimation(el){
    const anim = magicAnimators.get(el);
    if (anim){
      cancelAnimationFrame(anim.raf);
      magicAnimators.delete(el);
    }
  }

  function stopAllMagicAnimations(){
    for (const el of Array.from(magicAnimators.keys())) stopMagicAnimation(el);
  }

  function startMagicAnimation(el, canvas){
    const ctx = canvas.getContext("2d");
    const w = canvas.width, h = canvas.height;
    const n = w * h;

    const img = ctx.createImageData(w, h);
    const d = img.data;
    const bufA = new Uint8Array(n);
    const bufB = new Uint8Array(n);
    for (let i=0;i<n;i++){
      bufA[i] = Math.floor(Math.random()*256);
      bufB[i] = Math.floor(Math.random()*256);
    }

    const progress = new Float32Array(n);
    const speeds = new Float32Array(n);
    for (let i=0;i<n;i++){
      progress[i] = Math.random();
      speeds[i] = 0.5 + Math.random()*0.5;
    }

    const anim = { raf: null };
    magicAnimators.set(el, anim);

    function frame(){
      for (let i=0;i<n;i++){
        progress[i] += 0.02 * speeds[i];
        if (progress[i] >= 1){
          bufA[i] = bufB[i];
          bufB[i] = Math.floor(Math.random()*256);
          progress[i] -= 1;
        }
        const v = (bufA[i] + (bufB[i]-bufA[i]) * progress[i]) / 255;
        const r = (v*100 + 20) | 0;
        const g = (v*10) | 0;
        const b = (v*120 + 50) | 0;
        const p = i*4;
        d[p]=r; d[p+1]=g; d[p+2]=b; d[p+3]=255;
      }
      ctx.putImageData(img, 0, 0);
      if (magicAnimators.has(el)) anim.raf = requestAnimationFrame(frame);
    }
    anim.raf = requestAnimationFrame(frame);
  }

  // Dynamic font sizing: scales down as the display text gets longer, so a
  // custom-themed tile with a word or emoji label (instead of a plain
  // number) still fits and stays readable, without needing preset classes
  // tied to digit counts.
  function computeTileFontSize(text){
    const len = String(text).length;
    if (len <= 2) return "clamp(18px, 6.7vw, 50px)";
    if (len === 3) return "clamp(16px, 5.9vw, 44px)";
    if (len === 4) return "clamp(12px, 4.5vw, 34px)";
    if (len === 5) return "clamp(11px, 4vw, 30px)";
    if (len === 6) return "clamp(9px, 3.2vw, 24px)";
    const scale = Math.max(0.28, 6 / len);
    const minPx = Math.max(7, Math.round(9 * scale));
    const vw = Math.max(1.8, 3.2 * scale).toFixed(2);
    const maxPx = Math.max(12, Math.round(24 * scale));
    return `clamp(${minPx}px, ${vw}vw, ${maxPx}px)`;
  }

  function styleTileContent(el, cellData, isMagic, magicVal){
    el.classList.remove("block", "magic");
    el.style.background = "";
    el.style.color = "";
    el.style.boxShadow = "";
    el.style.textShadow = "";
    el.style.outline = "";

    // 1. Ensure the container centers content
    el.style.display = "flex";
    el.style.alignItems = "center";
    el.style.justifyContent = "center";
    el.style.padding = "10px";
    el.style.boxSizing = "border-box"; // Keeps the padding inside the tile
    el.style.textAlign = "center";
    el.style.wordBreak = "break-word"; // Ensures long text wraps correctly

    el.style.lineHeight = "1.2";

    // 2. Define the text logic (skipped for magic tiles: their content is
    // a canvas + counter label, not plain text, and is built/updated in
    // the isMagic branch below. Writing plain text here first would wipe
    // out that canvas/label on every re-render, since el.textContent
    // clears all child nodes -- including ones already correctly built.)
    const shownValue = displayValue(cellData);
    if (!isMagic){
      const text = String(shownValue);
      el.textContent = text;

      // 3. Define font size calculation
      // Base size logic: scale down if the text is long,
      // but use Math.max(20, ...) to enforce the minimum.
      const baseSize = Math.max(45 - text.length * 2, 20);
      el.style.fontSize = Math.max(20, baseSize) + "px";
    }

    if (isMagic){
      el.classList.add("magic");
      if (!el._magicCanvas){
        el.innerHTML = "";
        const canvas = document.createElement("canvas");
        canvas.width = 50;
        canvas.height = 50;
        el.appendChild(canvas);
        const label = document.createElement("span");
        label.className = "magic-label";
        el.appendChild(label);
        el._magicCanvas = canvas;
        el._magicLabel = label;
        startMagicAnimation(el, canvas);
      }
      el._magicLabel.textContent = String(magicVal);
      return;
    }

    if (el._magicCanvas){
      stopMagicAnimation(el);
      el._magicCanvas = null;
      el._magicLabel = null;
      el.innerHTML = "";
    }

    if (cellData.value === 1){
      el.classList.add("block");
      el.textContent = "VERY ANNOYING BLOCK!";
      // The generic font-size calculation above (based on the 1-character
      // string "1") set an inline font-size that would override the small
      // clamp() defined for .tile.block in CSS. Clear it so the CSS rule
      // (sized to actually fit "VERY ANNOYING BLOCK!" inside the tile) applies.
      el.style.fontSize = "";
    } else {
      const idx = shownValue >= 131072 ? MAX_TILE_IDX : Math.log2(shownValue);
      const tileValue = TILE_KEYS[idx - 1];
      const displayText = (currentTileText[tileValue]) || String(shownValue);
      el.style.background = TILE_BG[idx];
      el.style.color = TILE_FG[idx];
      el.style.boxShadow = `inset 0 0 0 2px ${TILE_OUTLINE[idx]}, 0 0 14px 3px ${TILE_SHADOW[idx]}`;
      el.style.fontSize = computeTileFontSize(displayText);
      el.textContent = displayText;
    }
  }

  // Animation timing, matching the reference 2048 project:
  //  - tiles slide with a 100ms ease-in-out transform transition
  //  - a merge plays AFTER the slide: the two tiles arrive under each other,
  //    then the merged tile pops scale 0 -> 1.2 -> 1 over 200ms (ease)
  const SLIDE_MS = 100;
  const SLIDE_EASE = "ease-in-out";
  const POP_MS = 200;
  //  - a newly spawned tile waits for the slide (100ms), then fades/scales
  //    in from 0 over 200ms (ease)
  const APPEAR_MS = 200;

  // Merged-away / removed tiles that are still playing their exit animation.
  const dyingEls = new Set();

  // Instantly completes whatever animation is still playing: pending merge
  // content swaps are applied, pop/appear animations are dropped, tiles snap
  // to their final cells and leftover merged-away tiles are removed. Called
  // at the start of every render so a new move skips the previous animation.
  function finishAnimations(){
    for (const el of tileEls.values()){
      if (el._pulseTimeout){
        clearTimeout(el._pulseTimeout);
        el._pulseTimeout = null;
      }
      if (el._pendingSwap){
        const swap = el._pendingSwap;
        el._pendingSwap = null;
        swap();
      }
      if (el._popAnim){
        el._popAnim.cancel();
        el._popAnim = null;
      }
      if (el._fadeAnim){
        el._fadeAnim.onfinish = null;
        el._fadeAnim.cancel();
        el._fadeAnim = null;
      }
      if (el._fadeGhost){
        el._fadeGhost.remove();
        el._fadeGhost = null;
      }
      el.style.transition = "none"; // cancels any running slide transition
    }
    for (const el of dyingEls){
      if (el._removeTimeout){
        clearTimeout(el._removeTimeout);
        el._removeTimeout = null;
      }
      el.remove();
    }
    dyingEls.clear();
    void tilesLayerEl.offsetWidth; // commit the snap before the next render
  }

  // Crossfades a tile straight from its old displayed value to its new one
  // (no empty cell in between): the tile is restyled immediately, and a
  // "ghost" copy of its OLD look is laid over it and faded out, revealing the
  // new look underneath. Used by Offset when its display changes without the
  // tile itself changing (Chaos Mode toggling Offset, or the eye button).
  function fadeSwapTile(el, swapFn){
    const cs = getComputedStyle(el);
    const old = {
      text: el.textContent, bg: cs.backgroundColor, color: cs.color,
      shadow: cs.boxShadow, size: cs.fontSize, text_shadow: cs.textShadow
    };
    swapFn();
    const ghost = document.createElement("div");
    ghost.textContent = old.text;
    Object.assign(ghost.style, {
      position: "absolute", top: "0", left: "0", right: "0", bottom: "0",
      display: "flex", alignItems: "center", justifyContent: "center",
      boxSizing: "border-box", padding: "10px", textAlign: "center",
      wordBreak: "break-word", lineHeight: "1.2", borderRadius: "inherit",
      pointerEvents: "none", fontFamily: "inherit", fontWeight: "inherit",
      background: old.bg, color: old.color, boxShadow: old.shadow,
      fontSize: old.size, textShadow: old.text_shadow
    });
    el.appendChild(ghost);
    el._fadeGhost = ghost;
    el._fadeAnim = ghost.animate([{ opacity: 1 }, { opacity: 0 }],
      { duration: OFFSET_FADE_MS, easing: "ease", fill: "forwards" });
    el._fadeAnim.onfinish = () => {
      ghost.remove();
      el._fadeGhost = null;
      el._fadeAnim = null;
    };
  }

  function renderTiles(animate){
    finishAnimations();
    const doFade = fadeNext && animate;
    fadeNext = false;

    const grid = measureGrid();
    const cell = grid.cell;

    const showAll = !state.mods.invisible || state.moveCount === 0 || state.gameOver;
    const visibleSet = new Set(state.spawnLocs);
    const newIds = new Set();

    // Where each surviving tile is headed this render, keyed by id. Consumed
    // (merged-away) tiles use this to find their survivor's landing spot so
    // they can slide there too, instead of just fading out where they stood.
    const targetPos = new Map();
    const consumedToSurvivor = new Map();
    for (const m of state.lastMerges) consumedToSurvivor.set(m.consumedId, m.survivorId);

    for (let r=0;r<SIZE;r++){
      for (let c=0;c<SIZE;c++){
        const cellData = state.board[r][c];
        if (!cellData) continue;

        const loc = r*SIZE + c;
        const isMagic = state.mods.magician && state.magicCounter[r][c] !== 0;
        const magicVal = state.magicCounter[r][c];

        // Tiles hidden by the Invisible mod are simply not rendered at all,
        // so they are pixel-for-pixel identical to an empty cell behind them.
        // Magic blocks are always shown even under Invisible, since they're
        // a standing hazard the player needs to track, not something new
        // to memorize each move.
        if (!showAll && !isMagic && !visibleSet.has(loc)) continue;

        const {x, y} = grid.pos(r, c);
        targetPos.set(cellData.id, {x, y});

        let el = tileEls.get(cellData.id);
        const isNew = !el;
        if (isNew){
          el = document.createElement("div");
          el.className = "tile";
          tilesLayerEl.appendChild(el);
          tileEls.set(cellData.id, el);
        }

        // A tile can get re-rendered (moved/merged again) before a previous
        // render's delayed pulse-reset timeout has fired. If that stale
        // timeout is left pending, it will later stomp this tile's transform
        // back to an old position, visually overlapping whatever now
        // occupies that cell. Cancel it every time the tile is touched.
        if (el._pulseTimeout){
          clearTimeout(el._pulseTimeout);
          el._pulseTimeout = null;
        }
        if (el._popAnim){
          el._popAnim.cancel();
          el._popAnim = null;
        }

        el.style.width = cell;
        el.style.height = cell;

        el.style.display = "flex";
        el.style.alignItems = "center";
        el.style.justifyContent = "center";
        el.style.padding = "10px";
        el.style.boxSizing = "border-box";
        el.style.textAlign = "center";

        // A merged tile keeps showing its OLD value while it slides; the new
        // (doubled) value only appears when the pop starts.
        const prevValue = isNew ? NaN : Number(el.dataset.value);
        const valueChanged = !isNew && !Number.isNaN(prevValue) && prevValue !== cellData.value;
        const deferContent = valueChanged && animate;
        const shownNow = displayValue(cellData);
        const shownBefore = el.dataset.shown;
        const wantFade = doFade && !isNew && !deferContent && !isMagic && cellData.value > 1 &&
                         shownBefore !== undefined && Number(shownBefore) !== shownNow;
        if (wantFade){
          fadeSwapTile(el, () => styleTileContent(el, cellData, isMagic, magicVal));
        } else if (!deferContent){
          styleTileContent(el, cellData, isMagic, magicVal);
        }
        el.dataset.shown = String(shownNow);

        if (isNew){
          // Sit in the final cell immediately, invisible, and appear after
          // the slide has finished (animation-delay + backwards fill).
          el.style.transition = "none";
          el.style.opacity = "1";
          el.style.transform = `translate(${x}, ${y}) scale(1)`;
          if (animate){
            const base = `translate(${x}, ${y})`;
            el._popAnim = el.animate([
              { opacity: 0, transform: `${base} scale(0)` },
              { opacity: 1, transform: `${base} scale(1)` }
            ], { duration: APPEAR_MS, delay: SLIDE_MS, easing: "ease", fill: "backwards" });
            el._popAnim.onfinish = () => { el._popAnim = null; };
          }
        } else {
          el.style.zIndex = valueChanged ? "2" : "1";
          el.style.opacity = "1";
          if (deferContent){
            // Slide into the merge cell, then pop in with the new value.
            el.style.transition = `transform ${SLIDE_MS}ms ${SLIDE_EASE}`;
            el.style.transform = `translate(${x}, ${y}) scale(1)`;
            el._pendingSwap = () => styleTileContent(el, cellData, isMagic, magicVal);
            el._pulseTimeout = setTimeout(() => {
              el._pulseTimeout = null;
              el._pendingSwap = null;
              styleTileContent(el, cellData, isMagic, magicVal);
              const base = `translate(${x}, ${y})`;
              el._popAnim = el.animate([
                { transform: `${base} scale(0)` },
                { transform: `${base} scale(1.2)`, offset: 0.5 },
                { transform: `${base} scale(1)` }
              ], { duration: POP_MS, easing: "ease" });
              el._popAnim.onfinish = () => { el._popAnim = null; };
            }, SLIDE_MS);
          } else {
            el.style.transition = animate ? `transform ${SLIDE_MS}ms ${SLIDE_EASE}` : "none";
            el.style.transform = `translate(${x}, ${y}) scale(1)`;
          }
        }

        el.dataset.value = String(cellData.value);
        newIds.add(cellData.id);
      }
    }

    // remove tiles that no longer exist (consumed by a merge, or now hidden)
    for (const [id, el] of Array.from(tileEls.entries())){
      if (newIds.has(id)) continue;
      tileEls.delete(id);
      stopMagicAnimation(el);
      if (el._pulseTimeout){
        clearTimeout(el._pulseTimeout);
        el._pulseTimeout = null;
      }
      const survivorId = consumedToSurvivor.get(id);
      const target = survivorId !== undefined ? targetPos.get(survivorId) : null;

      if (animate && target){
        // Merged-away tile: slide under the survivor, stay visible while the
        // merged tile pops over it, then clean up once the pop is done.
        el.style.zIndex = "1";
        el.style.transition = `transform ${SLIDE_MS}ms ${SLIDE_EASE}`;
        el.style.transform = `translate(${target.x}, ${target.y}) scale(1)`;
        dyingEls.add(el);
        el._removeTimeout = setTimeout(() => {
          el._removeTimeout = null;
          dyingEls.delete(el);
          el.remove();
        }, SLIDE_MS + POP_MS);
      } else if (animate){
        const curTransform = el.style.transform || "";
        el.style.transition = "opacity .15s ease, transform .15s ease";
        el.style.opacity = "0";
        el.style.transform = curTransform.replace(/scale\([^)]*\)/, "").trim() + " scale(0.6)";
        dyingEls.add(el);
        el._removeTimeout = setTimeout(() => {
          el._removeTimeout = null;
          dyingEls.delete(el);
          el.remove();
        }, 160);
      } else {
        el.remove();
      }
    }
  }

  function render(){
    const eyeOn = !!(state.gameOver && state.mods.offset);
    if (!eyeOn){ revealReal = false; eyeBtnEl.classList.remove("holding"); }
    eyeBtnEl.hidden = !eyeOn;

    scoreValEl.textContent = state.score;
    bestValEl.textContent = state.best;
    movesValEl.textContent = state.moveCount;

    renderTiles(state.animationsEnabled);
    renderModChips();
    renderMagicLog();
    renderExtrovertLog();
    renderDirGlows();
  }

  // Renders both the Lockout (red) and Drunk (blue) directional glows.
  // They're independent overlays on the same four edges, so if a single
  // direction happens to be disabled by both mods at once, the two
  // semi-transparent gradients simply sit on top of each other -- no
  // special-casing needed, their colors blend automatically wherever
  // they overlap.
  function renderDirGlows(){
    // Duration is a CSS custom property so it can snap to 0 when
    // animations are disabled, matching the rest of the game's instant mode.
    boardWrapEl.style.setProperty(
      "--lockout-fade",
      state.animationsEnabled ? ".25s" : "0s"
    );
    boardWrapEl.style.setProperty(
      "--drunk-fade",
      state.animationsEnabled ? ".25s" : "0s"
    );
    boardWrapEl.style.setProperty(
      "--doubledown-fade",
      state.animationsEnabled ? ".25s" : "0s"
    );

    let lockedDir = (state.mods.lockout && state.lockedDir !== null) ? state.lockedDir : null;
    let drunkDir = (state.mods.drunk && state.lastMoveDir !== null) ? state.lastMoveDir : null;
    let doubledownDir = (state.mods.doubledown && state.lastMoveDir !== null) ? oppositeDir(state.lastMoveDir) : null;

    if (lockedDir !== null && isOnlyLegalMove(lockedDir)) lockedDir = null;
    if (noUnrestrictedMoveLeft()){
      drunkDir = null;
      doubledownDir = null;
    }

    for (const dir in lockoutGlowEls){
      // Object keys from a computed-key literal are strings, so compare loosely.
      lockoutGlowEls[dir].classList.toggle("active", lockedDir !== null && Number(dir) === lockedDir);
      drunkGlowEls[dir].classList.toggle("active", drunkDir !== null && Number(dir) === drunkDir);
      doubledownGlowEls[dir].classList.toggle("active", doubledownDir !== null && Number(dir) === doubledownDir);
    }
  }

  // ---------- expected score ----------
  // a(x) = 0                                                     for x = 0
  // a(x) = ((log2(x)-1)*x)^0.9 + ((log2(x)-2)*x)^0.1              for x > 0
  // Fractional powers of a negative base are undefined over the reals, so
  // the sign is pulled out and applied afterward (sign(v) * |v|^p) rather
  // than letting Math.pow silently return NaN.
  function signedPow(v, p){
    if (v === 0) return 0;
    return Math.sign(v) * Math.pow(Math.abs(v), p);
  }

  function expectedTileScore(x) {
      if (!x || x <= 0) return 0;
      const L = Math.log2(x);
      return ((L - 1) * x * 0.9) + ((L - 2) * x * 0.1);
  }

  // Sums a(x) over every real numbered tile on the board. Sentinel tiles
  // (Blocked's obstacle, value 1, and Magician's TV-static block, value -1)
  // aren't real 2048 tiles, so they're skipped rather than fed into a(x).
  function boardExpectedScore(){
    let total = 0;
    for (let r=0;r<SIZE;r++){
      for (let c=0;c<SIZE;c++){
        const cell = state.board[r][c];
        if (!cell) continue;
        if (cell.value === 1 || cell.value === -1) continue;
        total += expectedTileScore(cell.value);
      }
    }
    return total;
  }

  // ---------- info modal ----------
  const infoBtn = document.getElementById("infoBtn");
  const infoModalClose = document.getElementById("infoModalClose");
  const miniBoardEl = document.getElementById("miniBoard");
  const statGridSpawnsEl = document.getElementById("statGridSpawns");
  const statGridDirsEl = document.getElementById("statGridDirs");
  const statGridScoreEl = document.getElementById("statGridScore");

  function statRow(label, value){
    return `<div class="stat-row"><span class="stat-label">${label}</span><span class="stat-value">${value}</span></div>`;
  }

  function pct(n, d){
    if (!d) return "0%";
    return (n / d * 100).toFixed(1) + "%";
  }

  function renderMiniBoard() {
    let html = "";
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const cell = state.board[r][c];
        const isMagic = state.mods.magician && state.magicCounter[r][c] !== 0;

        // 1. Always show magic sentinel tiles
        if (isMagic) {
          html += `<div class="mini-cell mini-magic">${state.magicCounter[r][c]}</div>`;
          continue;
        }

        // 2. Check for Invisible mod:
        // If invisible is active, only show the cell if it is in spawnLocs.
        // spawnLocs stores flat indices (r*SIZE+c), matching how the main
        // board's renderTiles() tracks them - NOT [r,c] pairs.
        const isNewlySpawned = state.spawnLocs.includes(r * SIZE + c);
        if (state.mods.invisible && !isNewlySpawned && !state.gameOver  ) {
          html += `<div class="mini-cell"></div>`;
          continue;
        }

        // 3. Render standard tiles or empty cells
        if (!cell || cell.value <= 0) {
          html += `<div class="mini-cell"></div>`;
        } else if (cell.value === 1) {
          html += `<div class="mini-cell mini-block">&#9632;</div>`;
        } else {
          const shown = displayValue(cell);
          const idx = shown >= 131072 ? MAX_TILE_IDX : Math.log2(shown);
          const bg = TILE_BG[idx] || "var(--bg0)";
          const fg = TILE_FG[idx] || "var(--fg2)";
          html += `<div class="mini-cell" style="background:${bg}; color:${fg};">${shown}</div>`;
        }
      }
    }
    miniBoardEl.innerHTML = html;
  }

  function renderInfoModal(){
    renderMiniBoard();

    // ---- moves ----
    const dc = state.dirCounts;
    const totalDirs = (dc[DIR.UP]||0) + (dc[DIR.DOWN]||0) + (dc[DIR.LEFT]||0) + (dc[DIR.RIGHT]||0);
    statGridDirsEl.innerHTML =
      statRow("Up", `${dc[DIR.UP]||0} (${pct(dc[DIR.UP]||0, totalDirs)})`) +
      statRow("Down", `${dc[DIR.DOWN]||0} (${pct(dc[DIR.DOWN]||0, totalDirs)})`) +
      statRow("Left", `${dc[DIR.LEFT]||0} (${pct(dc[DIR.LEFT]||0, totalDirs)})`) +
      statRow("Right", `${dc[DIR.RIGHT]||0} (${pct(dc[DIR.RIGHT]||0, totalDirs)})`) +
      statRow("Total moves", totalDirs);

    // ---- spawns ----
    const twos = state.spawnStats.twos, fours = state.spawnStats.fours, eights = state.spawnStats.eights || 0;
    const totalSpawns = twos + fours + eights;
    let fourRateLabel, eightRateLabel;
    if (state.mods.expert){
      fourRateLabel = "Adversarial (variable)";
      eightRateLabel = state.mods.greed ? "Adversarial (variable)" : null;
    } else {
      const probs = currentSpawnProbs();
      const idx4 = probs.values.indexOf(4), idx8 = probs.values.indexOf(8);
      fourRateLabel = (probs.probs[idx4]*100).toFixed(1).replace(/\.0$/, "") + "%";
      eightRateLabel = idx8 === -1 ? null : (probs.probs[idx8]*100).toFixed(1).replace(/\.0$/, "") + "%";
    }

    statGridSpawnsEl.innerHTML =
      statRow("2 spawns", twos) +
      statRow("4 spawns", fours) +
      (state.mods.greed ? statRow("8 spawns", eights) : "") +
      statRow("Total spawns", totalSpawns) +
      statRow("Current 4 spawn rate", fourRateLabel) +
      statRow("Observed 4 spawn rate", pct(fours, totalSpawns)) +
      (eightRateLabel !== null ? statRow("Current 8 spawn rate", eightRateLabel) : "") +
      (state.mods.greed ? statRow("Observed 8 spawn rate", pct(eights, totalSpawns)) : "");

    // ---- expected score ----
    const expected = boardExpectedScore();
    const diff = state.score - expected;
    const ratio = expected !== 0 ? pct(state.score, expected) : "N/A";
    statGridScoreEl.innerHTML =
      statRow("Current score", state.score) +
      statRow("Expected score", expected.toFixed(2)) +
      statRow("Difference", diff.toFixed(2)) +
      statRow("Ratio", ratio);
  }

  function openInfoModal(){
    renderInfoModal();
    infoModalOverlay.classList.add("show");
  }
  function closeInfoModal(){ infoModalOverlay.classList.remove("show"); }

  infoBtn.addEventListener("click", openInfoModal);
  infoModalClose.addEventListener("click", closeInfoModal);
  infoModalOverlay.addEventListener("click", (e) => {
    if (e.target === infoModalOverlay) closeInfoModal();
  });

  // Shows every currently-tracked biggest tile, its cell, and how many more
  // moves it can sit still before Extrovert teleports it home. Visible
  // whenever tracking is actually happening (mod on, or passively during
  // Chaos Mode), same condition processExtrovert() uses.
  function renderExtrovertLog(){
    const active = extrovertIsActive();
    extrovertLogEl.classList.toggle("show", active);
    if (!active) return;

    const entries = Object.values(state.extrovertTracker);
    if (entries.length === 0){
      extrovertLogListEl.innerHTML = `<p class="log-empty">Tracking the largest tile&hellip;</p>`;
      return;
    }

    // Inside renderExtrovertLog function
    extrovertLogListEl.innerHTML = entries
      .sort((a, b) => b.streak - a.streak)
      .map(entry => {
        const remaining = Math.max(0, EXTROVERT_STREAK_NEEDED - entry.streak);
        const rowLabel = entry.row + 1, colLabel = entry.col + 1;
        const countText = remaining === 0 ? "next move!" : `${remaining} move${remaining === 1 ? "" : "s"}`;
        
        // Add logic to get the correct colors based on the tile value
        let shownVal = entry.value;
        if (state.mods.offset){
          for (let r=0;r<SIZE;r++) for (let c=0;c<SIZE;c++){
            const cell = state.board[r][c];
            if (cell && cell.id === Number(entry.id)) shownVal = displayValue(cell);
          }
        }
        const idx = shownVal >= 131072 ? MAX_TILE_IDX : Math.log2(shownVal);
        const style = `background: ${TILE_BG[idx]}; color: ${TILE_FG[idx]};`;

        return `<div class="extrovert-item" style="${style}">
                  <span class="ext-value">${shownVal}</span>
                  <span class="ext-loc">R${rowLabel}C${colLabel}</span>
                  <span class="ext-count">${countText}</span>
                </div>`;
      })
      .join("");
  }

  function renderMagicLog(){
    magicLogEl.classList.toggle("show", !!state.mods.magician);
    if (!state.mods.magician) return;

    if (state.magicLog.length === 0){
      magicLogListEl.innerHTML = `<p class="log-empty">No merges yet.</p>`;
      return;
    }

    // Map through all merge values from the turn and style them like tiles
    magicLogListEl.innerHTML = state.magicLog
    .sort((a, b) => b - a)
      .map(val => {
        // Because 'val' is now the input (e.g., 4), 
        // this index will point to the '4' tile's color/style
        const idx = val >= 131072 ? MAX_TILE_IDX : Math.log2(val);
        return `<span class="log-item" style="background: ${TILE_BG[idx]}; color: ${TILE_FG[idx]};">
                  ${val}
                </span>`;
      })
      .join("");
  }

  // Tab title: "2048 +GRVL" when mods are on (abbreviations in mods-menu
  // order), otherwise the page's original title.
  const BASE_TAB_TITLE = document.title;
  function updateTabTitle(){
    const abbrs = MODS.filter(m => state.mods[m.key]).map(m => m.abbr).join("");
    document.title = abbrs ? "2048 +" + abbrs : BASE_TAB_TITLE;
  }

  function renderModChips(){
    updateTabTitle();
    activeModsRow.innerHTML = "";
    if (state.chaosMode){
      const chaosChip = document.createElement("span");
      chaosChip.className = "mod-chip chaos-chip";
      chaosChip.textContent = "Chaos Mode";
      activeModsRow.appendChild(chaosChip);
    }
    MODS.forEach(m => {
      if (!state.mods[m.key]) return;
      const chip = document.createElement("span");
      chip.className = "mod-chip";
      chip.style.background = m.accent;
      chip.textContent = m.name;
      activeModsRow.appendChild(chip);
    });
  }

  function showOverlay(){
    overlayTitleEl.textContent = "Game Over";
    overlaySubEl.textContent = state.score > 0
      ? `No more moves left. Final score: ${state.score}.`
      : "No more moves left on the board.";
    overlayEl.classList.add("show");
  }
  function hideOverlay(){ overlayEl.classList.remove("show"); }

  // Restarting wipes the current board and score, so when the "Confirm
  // Restart" setting is on we show a small confirmation dialog first
  // rather than restarting immediately. This guards against accidental
  // taps on New Game / R while a game is actually in progress.
  function showConfirmRestartOverlay(){ confirmRestartOverlayEl.classList.add("show"); }
  function hideConfirmRestartOverlay(){ confirmRestartOverlayEl.classList.remove("show"); }

  function requestNewGame(){
    if (state.confirmRestartEnabled && !state.gameOver && (state.score > 0 || state.moveCount > 0)){
      showConfirmRestartOverlay();
      return;
    }
    newGame();
  }

  confirmRestartConfirmBtn.addEventListener("click", () => {
    hideConfirmRestartOverlay();
    newGame();
  });
  confirmRestartCancelBtn.addEventListener("click", hideConfirmRestartOverlay);
  confirmRestartCloseBtn.addEventListener("click", hideConfirmRestartOverlay);
  confirmRestartOverlayEl.addEventListener("click", (e) => {
    if (e.target === confirmRestartOverlayEl) hideConfirmRestartOverlay();
  });

  function triggerLossFlash(){
    // Restart the animation even if a previous pulse is still fading out.
    lossFlashEl.classList.remove("pulse");
    void lossFlashEl.offsetWidth; // force reflow
    lossFlashEl.classList.add("pulse");
  }

  // reposition tiles (no animation) if the layout size changes
  window.addEventListener("resize", () => renderTiles(false));
  if (window.ResizeObserver){
    new ResizeObserver(() => renderTiles(false)).observe(document.getElementById("boardSquare"));
  }

  // ---------- input ----------
  const KEY_DIR = {
    ArrowLeft: DIR.LEFT,
    ArrowRight: DIR.RIGHT,
    ArrowUp: DIR.UP,
    ArrowDown: DIR.DOWN,

    a: DIR.LEFT, A: DIR.LEFT,
    d: DIR.RIGHT, D: DIR.RIGHT,
    w: DIR.UP, W: DIR.UP,
    s: DIR.DOWN, S: DIR.DOWN,

    h: DIR.LEFT, H: DIR.LEFT,
    j: DIR.DOWN, J: DIR.DOWN,
    k: DIR.UP, K: DIR.UP,
    l: DIR.RIGHT, L: DIR.RIGHT,

    Numpad4: DIR.LEFT,
    Numpad6: DIR.RIGHT,
    Numpad8: DIR.UP,
    Numpad2: DIR.DOWN,
  };

  window.addEventListener("keydown", (e) => {
    if (e.target.tagName === 'INPUT') return;
    if (e.key === "Escape" && modalOverlay.classList.contains("show")){
      closeModal();
      return;
    }
    if (e.key === "Escape" && infoModalOverlay.classList.contains("show")){
      closeInfoModal();
      return;
    }
    if (e.key in KEY_DIR){
      e.preventDefault();
      handleMove(KEY_DIR[e.key]);
    }
  });

  const boardWrap = document.getElementById("boardWrap");
  let touchStartX = 0, touchStartY = 0, touching = false;

  boardWrap.addEventListener("touchstart", (e) => {
    if (state.tapControlsEnabled) return;
    touching = true;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  }, {passive:true});

  boardWrap.addEventListener("touchend", (e) => {
    if (state.tapControlsEnabled) return;
    if (!touching) return;
    touching = false;
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;
    const absX = Math.abs(dx), absY = Math.abs(dy);
    if (Math.max(absX, absY) < 24) return;
    if (absX > absY){
      handleMove(dx > 0 ? DIR.RIGHT : DIR.LEFT);
    } else {
      handleMove(dy > 0 ? DIR.DOWN : DIR.UP);
    }
  }, {passive:true});

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modalOverlay.classList.contains("show")){
      closeModal();
      return;
    }

    if (e.key === "Escape" && confirmRestartOverlayEl.classList.contains("show")){
      hideConfirmRestartOverlay();
      return;
    }
  
    // Add this block to handle 'R' for restart
    if (e.key === "r" || e.key === "R") {
      if (e.target.tagName === 'INPUT') return  
      requestNewGame();
      return;
    }
  });

  document.getElementById("newGameBtn").addEventListener("click", requestNewGame);
  document.getElementById("overlayRestart").addEventListener("click", newGame);
  overlayCloseBtn.addEventListener("click", hideOverlay);
  overlayEl.addEventListener("click", (e) => {
    if (e.target === overlayEl) hideOverlay();
  });
  document.getElementById("resetModsBtn").addEventListener("click", () => {
    state.chaosMode = false;
    state.chaosActiveMods = [];
    MODS.forEach(m => state.mods[m.key] = false);
    syncModCards();
    loadBestScore();
    newGame();
  });

  // ---------- settings modal ----------
  const settingsBtn = document.getElementById("settingsBtn");
  const modalClose = document.getElementById("modalClose");

  function openModal(){
    modalOverlay.classList.add("show");
    chaosKeyBuffer = "";
    syncModCards();
  }
  function closeModal(){ modalOverlay.classList.remove("show"); }

  settingsBtn.addEventListener("click", openModal);
  modalClose.addEventListener("click", closeModal);
  modalOverlay.addEventListener("click", (e) => {
    if (e.target === modalOverlay) closeModal();
  });

  // ---------- chaos mode cheat code ----------
  // While the Mods tab of the menu is open, typing the letters "chaos" in
  // sequence toggles Chaos Mode on/off, cheat-code style.
  let chaosKeyBuffer = "";

  function isModsTabOpen(){
    const modsPanel = document.querySelector('.tab-panel[data-panel="mods"]');
    return modalOverlay.classList.contains("show") && modsPanel && !modsPanel.hidden;
  }

  window.addEventListener("keydown", (e) => {
    if (!isModsTabOpen()){
      chaosKeyBuffer = "";
      return;
    }
    if (e.key.length === 1 && /[a-z]/i.test(e.key)){
      chaosKeyBuffer = (chaosKeyBuffer + e.key.toLowerCase()).slice(-5);
      if (chaosKeyBuffer === "chaos"){
        chaosKeyBuffer = "";
        setChaosMode(!state.chaosMode);
      }
    } else {
      chaosKeyBuffer = "";
    }
  });

  // ---------- chaos mode title tap toggle ----------
  // Tapping/clicking the "2048" title 5 times within 2 seconds toggles
  // Chaos Mode, same effect as the "chaos" keyboard cheat code above.
  // Uses a plain "click" listener (fires for touch taps and mouse clicks
  // alike) rather than the Pointer Events API.
  const titleH1 = document.getElementById("titleH1");
  let titleTapCount = 0;
  let titleTapResetTimer = null;

  titleH1.addEventListener("click", () => {
    titleTapCount += 1;

    clearTimeout(titleTapResetTimer);
    titleTapResetTimer = setTimeout(() => {
      titleTapCount = 0;
    }, 2000);

    if (titleTapCount >= 5){
      titleTapCount = 0;
      clearTimeout(titleTapResetTimer);
      setChaosMode(!state.chaosMode);
    }
  });

  // ---------- modal tabs (Mods / Settings) ----------
  const modalTabsEl = document.getElementById("modalTabs");
  const tabPanels = document.querySelectorAll(".tab-panel");

  modalTabsEl.querySelectorAll(".modal-tab-btn").forEach(tabBtn => {
    tabBtn.addEventListener("click", () => {
      const target = tabBtn.dataset.tab;
      modalTabsEl.querySelectorAll(".modal-tab-btn").forEach(b => {
        b.classList.toggle("active", b === tabBtn);
      });
      tabPanels.forEach(panel => {
        panel.hidden = panel.dataset.panel !== target;
      });
    });
  });

  // ---------- animation setting ----------
  const animSegment = document.getElementById("animSegment");

  function syncAnimButtons(){
    animSegment.querySelectorAll(".seg-btn").forEach(btn => {
      const isOn = btn.dataset.val === "on";
      btn.classList.toggle("active", isOn === state.animationsEnabled);
    });
  }

  animSegment.querySelectorAll(".seg-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      state.animationsEnabled = btn.dataset.val === "on";
      syncAnimButtons();
      try { localStorage.setItem("2048modlab_anim", btn.dataset.val); } catch(e) {}
    });
  });

  // ---------- board size button ----------
  // Sits left of "Mods & Settings"; each tap flips between 4x4 and 3x3 and
  // starts a new game. Best scores are kept separately per size.
  const boardSizeBtn = document.getElementById("boardSizeBtn");

  function syncBoardSizeButtons(){
    boardSizeBtn.textContent = SIZE + " \u00d7 " + SIZE;
  }

  boardSizeBtn.addEventListener("click", () => {
    applyBoardSize(SIZE === 4 ? 3 : 4);
    loadBestScore();
    newGame();
    boardSizeBtn.blur();
  });

  // ---------- theme setting ----------
  const themeSegment = document.getElementById("themeSegment");

  function syncThemeButtons(){
    themeSegment.querySelectorAll(".seg-btn").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.val === state.theme);
    });
  }

  themeSegment.querySelectorAll(".seg-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      state.theme = btn.dataset.val;
      syncThemeButtons();
      applyTheme();
      try { localStorage.setItem("2048modlab_theme", state.theme); } catch(e) {}
    });
  });

  // ---------- theme tab: custom .vth tile theme upload, editing + preview ----------
  const vthFileInput = document.getElementById("vthFileInput");
  const resetThemeBtn = document.getElementById("resetThemeBtn");
  const exportThemeBtn = document.getElementById("exportThemeBtn");
  const themeStatusEl = document.getElementById("themeStatus");
  const themeSwatchLightEl = document.getElementById("themeSwatchLight");
  const themeSwatchDarkEl = document.getElementById("themeSwatchDark");
  const themeEditorEl = document.getElementById("themeEditor");
  const themeEditorTitleEl = document.getElementById("themeEditorTitle");
  const editTileText = document.getElementById("editTileText");
  const editTileBg = document.getElementById("editTileBg");
  const editTileFg = document.getElementById("editTileFg");
  const editTileShadow = document.getElementById("editTileShadow");
  const editTileOutline = document.getElementById("editTileOutline");
  const editClearBtn = document.getElementById("editClearBtn");
  const editCancelBtn = document.getElementById("editCancelBtn");

  let editingCell = null; // { mode, value } while the editor panel is open

  // Preview swatches are much smaller than real board tiles, and their
  // container is tiny relative to the viewport, so vw units (used for real
  // tiles) would all collapse to roughly the same size here. Container
  // query units (cqi = 1% of the swatch's own width) instead reproduce the
  // same shrink-as-text-grows shape as computeTileFontSize, just scaled
  // down to fit a swatch about a sixth the size of a real tile.
  function computeSwatchFontSize(text){
    const len = String(text).length;
    if (len <= 2) return "clamp(8px, 42cqi, 16px)";
    if (len === 3) return "clamp(7px, 36cqi, 14px)";
    if (len === 4) return "clamp(6px, 28cqi, 12px)";
    if (len === 5) return "clamp(6px, 24cqi, 11px)";
    if (len === 6) return "clamp(5px, 20cqi, 10px)";
    const scale = Math.max(0.3, 6 / len);
    const minPx = Math.max(4, Math.round(5 * scale));
    const cqi = Math.max(8, 20 * scale).toFixed(2);
    const maxPx = Math.max(6, Math.round(9 * scale));
    return `clamp(${minPx}px, ${cqi}cqi, ${maxPx}px)`;
  }

  function renderThemeSwatchRow(container, mode){
    const eff = getEffectiveTheme(mode);
    container.innerHTML = "";
    TILE_KEYS.forEach(v => {
      const t = eff[v];
      const sw = document.createElement("div");
      sw.className = "theme-swatch";
      sw.style.background = t.bg;
      sw.style.color = t.fg;
      sw.style.boxShadow = `inset 0 0 0 1px rgba(255,255,255,0.20), inset 0 0 0 2px ${t.outline}, 0 0 8px 2px ${t.shadow}`;
      sw.style.fontSize = computeSwatchFontSize(t.text);
      sw.textContent = t.text;
      sw.title = `Click to customize ${v} (${mode} mode)`;
      sw.addEventListener("click", () => openCellEditor(mode, v));
      container.appendChild(sw);
    });
  }

  function renderThemePreview(){
    renderThemeSwatchRow(themeSwatchLightEl, "light");
    renderThemeSwatchRow(themeSwatchDarkEl, "dark");
  }

  function setThemeStatus(text, isError){
    themeStatusEl.textContent = text;
    themeStatusEl.classList.toggle("error", !!isError);
  }

  function openCellEditor(mode, value){
    editingCell = { mode, value };
    const eff = getEffectiveTheme(mode)[value];
    themeEditorTitleEl.textContent = `Editing ${value} — ${mode === "light" ? "Light" : "Dark"} mode`;
    editTileText.value = eff.text;
    editTileBg.value = eff.bg;
    editTileFg.value = eff.fg;
    editTileShadow.value = eff.shadow;
    editTileOutline.value = eff.outline;
    themeEditorEl.hidden = false;
    themeEditorEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function closeCellEditor(){
    editingCell = null;
    themeEditorEl.hidden = true;
  }

  // Reads whatever's currently in the editor fields and commits it straight
  // to the custom theme — called on every keystroke/change so edits are
  // saved continuously as the person types, with no separate "Save" step.
  function commitEditorValues(){
    if (!editingCell) return;
    const { mode, value } = editingCell;
    if (!state.customTheme) state.customTheme = {};
    if (!state.customTheme[mode]) state.customTheme[mode] = {};
    state.customTheme[mode][value] = {
      text: editTileText.value.trim() || String(value),
      bg: editTileBg.value.trim() || null,
      fg: editTileFg.value.trim() || null,
      shadow: editTileShadow.value.trim() || null,
      outline: editTileOutline.value.trim() || null
    };
    saveCustomTheme();
    applyThemeVars();
    renderThemePreview();
    setThemeStatus(`Customized tile ${value} (${mode} mode) — saved.`);
  }

  [editTileText, editTileBg, editTileFg, editTileShadow, editTileOutline].forEach(input => {
    input.addEventListener("input", commitEditorValues);
  });

  editClearBtn.addEventListener("click", () => {
    if (!editingCell) return;
    const { mode, value } = editingCell;
    if (state.customTheme && state.customTheme[mode]){
      delete state.customTheme[mode][value];
      if (!Object.keys(state.customTheme[mode]).length) delete state.customTheme[mode];
      if (!Object.keys(state.customTheme).length) state.customTheme = null;
    }
    saveCustomTheme();
    applyThemeVars();
    renderThemePreview();
    setThemeStatus(`Reverted tile ${value} (${mode} mode) to default.`);
    closeCellEditor();
  });

  // Changes are already saved live as you type, so this button just closes
  // the panel — there's nothing left to discard.
  editCancelBtn.addEventListener("click", closeCellEditor);

  renderThemePreview();

  vthFileInput.addEventListener("change", () => {
    const file = vthFileInput.files && vthFileInput.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      let parsed;
      try {
        parsed = JSON.parse(reader.result);
      } catch(e) {
        setThemeStatus("Couldn't read that file — make sure it's a valid .vth/JSON theme.", true);
        vthFileInput.value = "";
        return;
      }

      const internal = vthToInternal(parsed);
      if (!internal){
        setThemeStatus("That file didn't have any recognizable tile colors in it.", true);
        vthFileInput.value = "";
        return;
      }

      state.customTheme = internal;
      saveCustomTheme();
      applyThemeVars();
      renderThemePreview();
      closeCellEditor();
      setThemeStatus(`Loaded custom theme: ${file.name}`);
      vthFileInput.value = "";
    };
    reader.onerror = () => {
      setThemeStatus("Couldn't read that file.", true);
      vthFileInput.value = "";
    };
    reader.readAsText(file);
  });

  resetThemeBtn.addEventListener("click", () => {
    state.customTheme = null;
    saveCustomTheme();
    applyThemeVars();
    renderThemePreview();
    closeCellEditor();
    setThemeStatus("Using default theme.");
  });

  exportThemeBtn.addEventListener("click", () => {
    const vth = internalToVth();
    const blob = new Blob([JSON.stringify(vth, null, 4)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "my-2048-theme.vth";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setThemeStatus("Exported current theme to my-2048-theme.vth.");
  });

  if (state.customTheme) setThemeStatus("Using a loaded custom theme.");

  // ---------- touch controls setting ----------
  const tapControlsSegment = document.getElementById("tapControlsSegment");

  function syncTapControlsButtons(){
    tapControlsSegment.querySelectorAll(".seg-btn").forEach(btn => {
      const isOn = btn.dataset.val === "on";
      btn.classList.toggle("active", isOn === state.tapControlsEnabled);
    });
  }

  function syncTapZones(){
    for (const dir in tapZoneEls){
      tapZoneEls[dir].classList.toggle("enabled", state.tapControlsEnabled);
    }
  }

  tapControlsSegment.querySelectorAll(".seg-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      state.tapControlsEnabled = btn.dataset.val === "on";
      syncTapControlsButtons();
      syncTapZones();
      try { localStorage.setItem("2048modlab_tapcontrols", btn.dataset.val); } catch(e) {}
    });
  });

  // ---------- confirm restart setting ----------
  const confirmRestartSegment = document.getElementById("confirmRestartSegment");

  function syncConfirmRestartButtons(){
    confirmRestartSegment.querySelectorAll(".seg-btn").forEach(btn => {
      const isOn = btn.dataset.val === "on";
      btn.classList.toggle("active", isOn === state.confirmRestartEnabled);
    });
  }

  confirmRestartSegment.querySelectorAll(".seg-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      state.confirmRestartEnabled = btn.dataset.val === "on";
      syncConfirmRestartButtons();
      try { localStorage.setItem("2048modlab_confirmrestart", btn.dataset.val); } catch(e) {}
    });
  });

  // Tapping/clicking an edge zone moves in that direction, same as a
  // keypress or swipe. Use pointerdown (not click) so the move fires the
  // instant the press begins rather than waiting for release. Object keys
  // from the computed-key literal above are strings, so Number() them
  // back into DIR values.
  for (const dir in tapZoneEls){
    tapZoneEls[dir].addEventListener("pointerdown", (e) => {
      if (!state.tapControlsEnabled) return;
      e.preventDefault();
      handleMove(Number(dir));
    });
  }

  // ---------- mods panel ----------
  // Each mod is a square button showing a two-letter abbreviation.
  // Clicking toggles the mod on/off; active mods tilt 10deg clockwise
  // and brighten so it's clear at a glance which are selected.
  const modListEl = document.getElementById("modList");
  const modDescPanelEl = document.getElementById("modDescPanel");
  const chaosLevelSection = document.getElementById("chaosLevelSection");
  const chaosLevelSegment = document.getElementById("chaosLevelSegment");

  MODS.forEach(m => {
    const square = document.createElement("button");
    square.type = "button";
    square.className = "mod-square";
    square.style.setProperty("--accent", m.accent);
    square.dataset.key = m.key;
    square.setAttribute("aria-label", m.name);
    square.innerHTML = `<span class="abbr">${m.abbr}</span>`;
    modListEl.appendChild(square);
  });

  modListEl.querySelectorAll(".mod-square").forEach(square => {
    square.addEventListener("click", () => {
      if (state.chaosMode) return; // mods are picked automatically while Chaos Mode is running
      const key = square.dataset.key;
      state.mods[key] = !state.mods[key];
      if (state.mods[key]){
        // Turning a mod on automatically turns off anything incompatible with it.
        MOD_INCOMPATIBILITIES[key].forEach(otherKey => { state.mods[otherKey] = false; });
      }
      syncModCards();
      loadBestScore();
      newGame();
    });
  });

  function syncModCards(){
    // A mod is "incompatible-locked" (grayed out) if it isn't itself active
    // but some currently active mod lists it as incompatible. It's still
    // clickable - clicking it turns it on and turns off whatever it conflicts with.
    const incompatibleLocked = new Set();
    MODS.forEach(m => {
      if (state.mods[m.key]){
        MOD_INCOMPATIBILITIES[m.key].forEach(otherKey => incompatibleLocked.add(otherKey));
      }
    });

    MODS.forEach(m => {
      const square = modListEl.querySelector(`.mod-square[data-key="${m.key}"]`);
      square.classList.toggle("active", state.mods[m.key]);
      square.classList.toggle("chaos-locked", state.chaosMode);
      square.classList.toggle("incompatible", incompatibleLocked.has(m.key) && !state.mods[m.key]);
    });

    chaosLevelSection.hidden = !state.chaosMode;
    if (state.chaosMode){
      chaosLevelSegment.querySelectorAll(".seg-btn").forEach(btn => {
        btn.classList.toggle("active", parseInt(btn.dataset.val, 10) === state.chaosLevel);
      });
    }

    renderModDescPanel();
  }

  chaosLevelSegment.querySelectorAll(".seg-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      if (!state.chaosMode) return;
      setChaosLevel(parseInt(btn.dataset.val, 10));
      syncModCards();
    });
  });

  function renderModDescPanel(){
    if (state.chaosMode){
      const activeMods = MODS.filter(m => state.chaosActiveMods.includes(m.key));
      modDescPanelEl.innerHTML = `<div class="mod-desc-item chaos-desc"><b>Chaos Mode:</b> keeping ${state.chaosLevel} mod${state.chaosLevel === 1 ? "" : "s"} active at once, each with a 10% chance per move to swap to a different random mod. Type "chaos" again to turn it off.</div>` +
        activeMods.map(m => `<div class="mod-desc-item"><b>${m.name}:</b> ${modDesc(m)}</div>`).join("");
      return;
    }
    const active = MODS.filter(m => state.mods[m.key]);
    if (active.length === 0){
      modDescPanelEl.innerHTML = `<p class="mod-desc-empty">Select a mod to see its description.</p>`;
      return;
    }
    modDescPanelEl.innerHTML = active
      .map(m => `<div class="mod-desc-item"><b>${m.name}:</b> ${modDesc(m)}</div>`)
      .join("");
  }

  window.setBoard = function(values) {
    let id = 1;

    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const v = values[r][c];

        if (v === 0 || v === null) {
          state.board[r][c] = null;
        } else {
            state.board[r][c] = {
              id: id++,
              value: v
            };
          }

          state.magicCounter[r][c] = 0;
        }
      }

      render();
      saveGame();
    };

  // ---------- Offset: reveal real values after a loss ----------
  // Hover (mouse) or press-and-hold (touch) the eye to see the real values;
  // moving off / releasing fades back to the Offset display.
  function setReveal(on){
    if (!(state.gameOver && state.mods.offset)) on = false;
    if (revealReal === on) return;
    revealReal = on;
    fadeNext = true;
    eyeBtnEl.classList.toggle("holding", on);
    render();
  }
  eyeBtnEl.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") setReveal(true); });
  eyeBtnEl.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") setReveal(false); });
  eyeBtnEl.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); setReveal(true); });
  ["pointerup", "pointercancel"].forEach(t => {
    eyeBtnEl.addEventListener(t, (e) => { if (e.pointerType !== "mouse") setReveal(false); });
  });
  ["touchstart", "touchend", "touchmove"].forEach(t => {
    eyeBtnEl.addEventListener(t, (e) => e.stopPropagation(), { passive: true }); // keep the board's swipe handler out of it
  });
  eyeBtnEl.addEventListener("contextmenu", (e) => e.preventDefault()); // no long-press menu on mobile
  window.addEventListener("blur", () => setReveal(false));

  // ---------- boot ----------
  syncModCards();
  syncAnimButtons();
  syncBoardSizeButtons();
  syncThemeButtons();
  syncTapControlsButtons();
  syncTapZones();
  syncConfirmRestartButtons();
  loadBestScore();
  if (!loadGame()) newGame();
})();