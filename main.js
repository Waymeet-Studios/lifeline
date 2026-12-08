/* Lifeline
   Original one-thumb rescue game. All art is drawn here. Tones are generated
   after the first tap. No remote addresses and no downloaded files.

   Query flags are for review. They are not buttons on the title screen.
   Empty query string: none of these helpers run.

   ?level=1
     Level 1, First Night. This is also the game when ?level= is left off.
     Play opens the level screen. Level 1 is the only night that can be played.
   ?level=classic
     The version 1.2 round, kept for regression: ground villagers, 20 catches,
     and a loss when no villagers are left. It is not on any menu.
   ?level=2  ?level=3  ?level=4  ?level=5
     Those nights are not built. The screen says Coming soon. A bot prints
     a not-built-yet line and does not play.

   ?bot=idle
     Presses Play. In level mode it also picks Level 1. The ship never moves.
     Auto-fire stays on. That is a game rule, not a player action.
   ?bot=fixed
     Presses Play, then slides back and forth. One full field width takes
     about 2.5 seconds. It reverses at the edges and does not react.
   ?bot=chase
     Level mode: slides under a drifting astronaut and fires the net, else
     under the nearest carrier. It does not dodge.
     Classic: slides toward a falling villager, else a carrier that is holding
     one. It does not dodge.
   ?bot=stall
     Level mode: sits under the newest carrier and shoots it. It does not
     fire the net and it does not dodge.
     Classic: stays under the newest Hook that has not grabbed yet.
   ?bot=laststand
     Classic: sits under the last walking villager and steps aside for bombs
     and Darts.
     Level mode: same movement as hide.
   ?bot=react
     Level mode: the chase path, and it steps aside for threats. It fires
     the net when the shot lines up with a drifting astronaut.
     Classic: the chase path, and it dodges bombs, Darts, and fragments.
   ?bot=sloppy
     Level mode. Chase, but it sees the world 0.35 seconds late. It fires
     the net.
   ?bot=defend
     Level mode. Stall, plus stepping aside for threats. It does not fire
     the net.
   ?bot=hide
     Level mode. Parks in a corner picked by the seed and steps aside for
     threats. It does not fire the net.
   ?bot=camp
     Level mode only. Stands at center, steps aside for threats, and fires
     the net whenever the line is home. It does not chase.
   ?bot=human
     Level mode only. The same path as sloppy: a chase that sees the world
     0.35 seconds late, then fires the net.
   ?bot=lead
     Level mode only. Dodges, then sits on the predicted catch point and
     fires the net only when that aim is exact.

   Level mode sizes itself to the visible screen. Landscape (wider than tall)
   is the layout the night is balanced for. It is not keyed on width alone,
   so a wide portrait screen keeps the portrait tuning. A slider in the
   bottom left moves the mech. A tap on the right half throws the net.
   Classic mode stays on the 390 by 844 field.

   ?bot=lag20  ?bot=lag30
     Level mode. A chase seen 0.20 or 0.30 seconds late, at the tuned bot
     speed, then the net. The portrait slider itself is 1.25 times faster.
   ?bot=noisy
     Level mode. Chase with aim noise of plus or minus 20 pixels.
   ?bot=noisy30
     Level mode. Chase with aim noise of plus or minus 30 pixels.
   ?bot=thumb
     Level mode. Same aim as a 0.25 second lag. It holds the proportional
     slider the way a finger would, and the guns fire only while that thumb
     is down. The net is the net button.
   ?bot=hand
     Level mode. A chase seen 0.30 seconds late on the same proportional
     slider. The thumb stays down for the whole night, so the guns keep
     firing between nudges. The net is the net button.
   ?bot=perfect
     Level mode. Teleports under the current catch and fires the net.
     Used to check that all 12 astronauts can be saved.
   ?insets=0,47,21,47
     With ?test=1, pads the frame top, right, bottom, left in CSS pixels.
     A real phone uses env(safe-area-inset-*) instead.

   ?seed=12345
     Pins the first round. The next Play again uses the next seed in the series.
     With no seed flag, the visit picks a seed from the clock.
   ?test=1
     Desk helpers on window.__lifeline. Off when the query string is empty.
     Classic helpers: snapshot, start, fastForward, pause, resume, setShipX,
     holdAt, releasePointer, spawnFalling, spawnAlien, clearField, freezeSpawns,
     setCatches, setSeed, hurt, wipe, keepWalkers, stressParticles.
     Level mode snapshot also returns level, wave index and count, wave clock,
     humans, carriers, Darts, saved, lost, kills, hits, score parts, stars,
     and phase. Also setLevel, skipToWave, spawnCarrier, spawnDart, resetSave,
     and peekSave. fastForward(seconds) steps one sixtieth of a second.
   ?nosave=1
     With ?test=1, do not write the saved bests. A bot run never writes,
     even without this flag.

   When a bot run ends, one result line is written to the console and the overlay.
*/

'use strict';

(function () {
  var W = 390;
  var H = 844;
  var GROUND = 748;
  var WALK_Y = 734;
  var SHIP_Y = 726;
  var SHIP_H = 28;
  var SHIP_TOP = SHIP_Y - SHIP_H / 2;
  var CEILING = 48;
  var VIS_HALF = 23;
  var MOVE_SPEED = 0.75 * W;
  var playerSpeed = 1.6 * W;
  var SLIDER_SPEED = 1;
  var MECH_EASE = 0.15;
  var NET_RADIUS = 18;
  var NET_WIDE = 1.5;
  var FIRE_EVERY = 1 / 6;
  var SHOT_SPEED = SHIP_TOP / 0.55;
  var V_GRAV = 400;
  var HOVER_GAP = 118;
  var P_GRAV = 720;
  var PART_CAP = 499;
  var HOOK_APPROACH = 640;
  var SHELL_APPROACH = 460;
  var SHARD_APPROACH = 360;
  var DART_SPEED = 620;
  var BOMB_SPEED = 300;
  var T_FIRST = 0.8;
  var T_SECOND = 2.2;
  var T_RESPAWN = 1.2;
  var SPAWN_GAP = 1.25;
  var STEP = 1 / 60;

  var RULES = {
    saveLow: 100,
    saveMid: 150,
    saveTop: 200,
    kill: 4,
    perfect: 300,
    noHit: 300,
    maxCarry: 60,
    minOther: 100,
    breather: 2.5,
    arm: 0.8,
    clearBeat: 1.2,
    backstop: 280,
    sway: 12,
    grabRadius: 30,
    snatchSpeed: 60,
    snatchTime: 14,
    descend: 170,
    edge: 10,
    jitter: 0.3,
    margin: 28
  };

  // Original Level 1 shapes. Offsets are pixels from the group center:
  // x across the line of flight, y up the sky (negative is higher).
  var FORMATIONS = [
    {
      name: 'line',
      slots3: [[-34, 0], [0, 0], [34, 0]],
      slots4: [[-51, 0], [-17, 0], [17, 0], [51, 0]]
    },
    {
      name: 'vee',
      slots3: [[-36, -16], [0, 12], [36, -16]],
      slots4: [[-48, -18], [-16, 10], [16, 10], [48, -18]]
    },
    {
      name: 'wave',
      slots3: [[-36, 14], [0, -14], [36, 14]],
      slots4: [[-51, 12], [-17, -12], [17, 12], [51, -12]]
    },
    {
      name: 'step',
      slots3: [[-34, 16], [0, 0], [34, -16]],
      slots4: [[-51, 18], [-17, 6], [17, -6], [51, -18]]
    }
  ];

  function formationByName(name) {
    var i;
    for (i = 0; i < FORMATIONS.length; i++) if (FORMATIONS[i].name === name) return FORMATIONS[i];
    return FORMATIONS[0];
  }

  function buildNightWaves() {
    // Times are before the landscape 1.25 stretch. A formation attacks,
    // then a carrier crosses in the quiet after that dive.
    function roundT(t) { return Math.round(t * 10) / 10; }
    function wave(stage) {
      var shapes = stage === 0 ? ['line', 'vee', 'wave'] : ['line', 'vee', 'wave', 'step'];
      var count = stage === 0 ? 3 : 4;
      var dives = stage === 0 ? 2 : (stage === 2 ? 3 : 2);
      var speed = stage === 0 ? 150 : stage === 1 ? 156 : 162;
      var ships = [];
      var t = 1.5;
      var i;
      for (i = 0; i < shapes.length; i++) {
        ships.push({
          t: roundT(t),
          kind: 'form',
          shape: shapes[i],
          side: i % 2 ? 'R' : 'L',
          lane: 124,
          speed: speed,
          count: count,
          dives: dives
        });
        t += 6.2;
        ships.push({
          t: roundT(t),
          kind: 'carrier',
          dir: i % 2 ? 'L' : 'R',
          lane: 72,
          speed: 60
        });
        t += 9.2;
      }
      var placed = shapes.length;
      while (placed < 4) {
        ships.push({
          t: roundT(t),
          kind: 'carrier',
          dir: placed % 2 ? 'R' : 'L',
          lane: 72,
          speed: 60
        });
        t += 8.4;
        placed += 1;
      }
      return ships;
    }
    return [
      { name: 'First Night', ships: wave(0) },
      { name: 'First Night', ships: wave(1) },
      { name: 'First Night', ships: wave(2) }
    ];
  }

  var LEVELS = [
    {
      id: 1,
      name: 'First Night',
      humans: 12,
      locked: false,
      fallSpeed: 110,
      sway: 12,
      dartSpeed: 400,
      warnTime: 0,
      margin: 28,
      descend: 170,
      drift: 64,
      netSpeed: 560,
      netReel: 720,
      netRadius: 18,
      waves: buildNightWaves()
    },
    { id: 2, name: 'Hard Shells', humans: 15, locked: true },
    { id: 3, name: 'Bomb Run', humans: 15, locked: true },
    { id: 4, name: 'Splinters', humans: 18, locked: true },
    { id: 5, name: 'The Long Night', humans: 21, locked: true }
  ];


  var PALETTE = {
    hook: ['#ff2d95', '#ffd0e6', '#ff7ad2', '#fff6ea'],
    dart: ['#ff7a1a', '#ffd2a8', '#ffc233', '#fff6ea'],
    shell: ['#d07bff', '#f4d9ff', '#8a4fd6', '#fff6ea'],
    shard: ['#c6ff3a', '#f4ffd0', '#2ef5e6', '#fff6ea'],
    rain: ['#7af6ff', '#e7fdff', '#2ef5e6', '#fff6ea'],
    gunner: ['#2ef5e6', '#e7fdff', '#ffc233', '#fff6ea'],
    strafer: ['#ff7a1a', '#ffd2a8', '#fff6ea', '#ffc233'],
    splat: ['#ff2d95', '#fff6ea', '#ff7a1a'],
    hit: ['#ffc233', '#fff6ea', '#ff7a1a']
  };

  var HOMES = [
    { x: 46, yard: 'left', color: '#ff2d95', dir: 1 },
    { x: 80, yard: 'left', color: '#2ef5e6', dir: -1 },
    { x: 112, yard: 'left', color: '#c6ff3a', dir: 1 },
    { x: 278, yard: 'right', color: '#ff7a1a', dir: -1 },
    { x: 316, yard: 'right', color: '#d07bff', dir: 1 },
    { x: 350, yard: 'right', color: '#fff6ea', dir: -1 }
  ];

  var STARS = [];
  var HOUSES = [
    { x: 16, w: 30, h: 36, win: '#2ef5e6' },
    { x: 58, w: 22, h: 48, win: '#ffc233' },
    { x: 156, w: 28, h: 26, win: '#ff2d95' },
    { x: 206, w: 36, h: 40, win: '#c6ff3a' },
    { x: 292, w: 24, h: 52, win: '#d07bff' },
    { x: 338, w: 34, h: 30, win: '#ff7a1a' }
  ];

  var params = new URLSearchParams(window.location.search);
  var levelParam = params.get('level');
  var gameMode = 'level';
  var lockedLevel = 0;
  var levelId = 1;
  if (levelParam === 'classic') gameMode = 'classic';
  else if (levelParam === '2' || levelParam === '3' || levelParam === '4' || levelParam === '5') {
    gameMode = 'locked';
    lockedLevel = parseInt(levelParam, 10);
    levelId = lockedLevel;
  }
  var botName = params.get('bot');
  if (botName === 'human' || botName === 'delayed') botName = 'sloppy';
  var classicBotOk = botName === 'idle' || botName === 'fixed' || botName === 'react' || botName === 'chase' || botName === 'stall' || botName === 'laststand';
  var levelBotOk = classicBotOk || botName === 'sloppy' || botName === 'defend' || botName === 'hide' || botName === 'camp' || botName === 'lead' || botName === 'noisy' || botName === 'noisy30' || botName === 'lag20' || botName === 'lag30' || botName === 'thumb' || botName === 'hand' || botName === 'perfect';
  var botMode = '';
  if (gameMode === 'classic') {
    if (classicBotOk) botMode = botName;
  } else if (levelBotOk) botMode = botName;
  var testMode = params.get('test') === '1';
  var nosave = params.get('nosave') === '1';
  var seedText = params.get('seed');
  var baseSeed = (seedText && /^-?\d+$/.test(seedText)) ? (Math.abs(parseInt(seedText, 10)) || 1) : ((Date.now() % 1000000000) || 1);

  var frameEl = document.getElementById('frame');
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var stageEl = document.getElementById('stage');
  var hudEl = document.getElementById('hud');
  var scoreEl = document.getElementById('score');
  var bestEl = document.getElementById('best');
  var villageEl = document.getElementById('village');
  var hullEl = document.getElementById('hull');
  var hintEl = document.getElementById('hint');
  var overlayEl = document.getElementById('overlay');
  var titleEl = document.getElementById('title');
  var line1El = document.getElementById('line1');
  var line2El = document.getElementById('line2');
  var statsEl = document.getElementById('stats');
  var actionBtn = document.getElementById('action');
  var botEl = document.getElementById('bot-result');
  var muteBtn = document.getElementById('mute');
  var pauseBtn = document.getElementById('pause');
  var turnEl = document.getElementById('turn');
  var levelListEl = document.getElementById('level-list');
  var levelsBtn = document.getElementById('action-levels');
  var nextBtn = document.getElementById('action-next');
  var bannerEl = document.getElementById('banner');
  var calloutEl = document.getElementById('callout');
  var dockEl = document.getElementById('dock');
  var stickEl = document.getElementById('stick');
  var stickThumbEl = document.getElementById('stick-thumb');
  var netHintEl = document.getElementById('net-hint');
  var netBtn = document.getElementById('net-btn');
  var testInsets = null;
  if (testMode && params.get('insets')) {
    var insetBits = params.get('insets').split(',');
    if (insetBits.length === 4) testInsets = insetBits;
  }
  var humansEl = document.getElementById('humans');
  var waveLineEl = document.getElementById('wave-line');
  var vmarks = [];
  var hmarks = [];

  var phase = 'title';
  var ended = false;
  var time = 0;
  var backdropTime = 0;
  var score = 0;
  var bestScore = 0;
  var bestTime = null;
  var catches = 0;
  var integrity = 3;
  var invuln = 0;
  var shipX = W / 2;
  var fixedDir = 1;
  var villagers = [];
  var aliens = [];
  var fragments = [];
  var bombs = [];
  var shots = [];
  var particles = [];
  var floaters = [];
  var fireCd = 0.2;
  var shakeT = 0;
  var shakeMag = 0;
  var sideToggle = false;
  var spawnedFirst = false;
  var spawnedSecond = false;
  var hookQueue = 0;
  var hookWait = 0;
  var wasWave1 = true;
  var spawnCd = 1.15;
  var carrierCursor = 0;
  var mixCursor = 0;
  var introducedDart = false;
  var introducedRain = false;
  var introducedShell = false;
  var introducedShard = false;
  var emptyKills = 0;
  var sinceCatch = 0;
  var crisisCursor = 0;
  var burstQ = [];
  var spawnSerial = 1;
  var currentSeed = 1;
  var firstHookAt = 0.8;
  var secondHookAt = 2.2;
  var partFree = [];
  var partLive = [];
  var freeze = false;
  var roundIndex = 0;
  var rngState = 123456789;
  var allowSound = true;
  var muted = false;
  var audioCtx = null;
  var pointerId = null;
  var pointerHeld = false;
  var pointerTarget = W / 2;
  var keyLeft = false;
  var keyRight = false;
  var lastRescue = W / 2;
  var dodgeWatch = null;
  var baseScaleX = 1;
  var baseScaleY = 1;
  var rafOn = true;
  var rafId = 0;
  var lastTs = 0;
  var acc = 0;
  var chosenLevel = 1;
  var levelDef = LEVELS[0];
  var schedule = [];
  var waveIndex = 0;
  var waveTime = 0;
  var subphase = 'arm';
  var breatherT = 0;
  var clearBeatT = 0;
  var humans = [];
  var savedN = 0;
  var lostN = 0;
  var kills = 0;
  var hits = 0;
  var savePoints = 0;
  var killPoints = 0;
  var perfectBonus = 0;
  var nohitBonus = 0;
  var stars = 0;
  var warnings = [];
  var enemyShots = [];
  var netLine = null;
  var wantNet = false;
  var hitLog = [];
  var maxPartSeen = 0;
  var offscreenShots = 0;
  var minShotSee = 99;
  var levelScaleX = 1;
  var levelScaleY = 1;
  var wideLayout = false;
  var launchedN = 0;
  var enteredN = 0;
  var stickPointer = null;
  var stickDir = 0;
  var stickTouch = false;
  var keyFire = false;
  var botThumb = false;
  var mechVel = 0;
  var paused = false;
  var bannerMain = '';
  var niceT = 0;
  var gotNice = false;
  var airGrabs = 0;
  var lostHow = { edge: 0, ground: 0, exit: 0 };
  var backstopUsed = false;
  var wave1ClearAt = null;
  var hideHome = W / 2;
  var sloppyQ = [];
  var noiseState = 1;
  var noiseOff = 0;
  var noiseT = 0;
  var newBest = false;
  var speedBad = [];
  var maxCarrySeen = 0;
  var minOtherSeen = 1e9;
  var otherSeen = 0;
  var saveData = { v: 1, levels: {} };


  (function buildPool() {
    var i;
    for (i = 0; i < PART_CAP; i++) {
      partFree.push({
        x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0,
        life: 0, max: 1, size: 4, color: '#fff6ea', flash: false
      });
    }
  })();

  (function buildStars() {
    var s = 97;
    var i;
    for (i = 0; i < 46; i++) {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      var x = 8 + (s % 374);
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      var y = 12 + (s % 620);
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      STARS.push({
        x: x,
        y: y,
        size: (s % 4 === 0) ? 2 : 1,
        hue: s % 4,
        phase: (s % 60) / 10
      });
    }
  })();

  function rnd() {
    rngState ^= rngState << 13;
    rngState ^= rngState >>> 17;
    rngState ^= rngState << 5;
    return ((rngState >>> 0) % 100000) / 100000;
  }

  function reseed(n) {
    rngState = (n >>> 0) || 1;
    currentSeed = rngState;
  }

  function pace() {
    return Math.min(1, catches / 12);
  }

  function dryLevel() {
    if (sinceCatch < 16) return 0;
    var t = (sinceCatch - 16) / 12;
    if (t > 1) t = 1;
    return t;
  }

  function walkerCount() {
    var n = 0;
    var i;
    for (i = 0; i < villagers.length; i++) {
      if (villagers[i].state === 'walk' && villagers[i].safe <= 0) n += 1;
    }
    return n;
  }

  function crisisNow() {
    return dryLevel() > 0 || (catches >= 4 && walkerCount() <= 2);
  }

  function spawnGap() {
    var heat = Math.min(1, emptyKills / 8);
    var dry = dryLevel();
    var gap = 2.05 - 0.2 * pace() - 0.7 * heat - 0.85 * dry;
    if (crisisNow() && catches >= 4) gap -= 0.35;
    if (gap < 0.55) gap = 0.55;
    return gap * (0.9 + rnd() * 0.2);
  }

  function bombSpeed() {
    return 380 + Math.min(220, catches * 6 + emptyKills * 10 + dryLevel() * 160);
  }

  function bombEvery() {
    var gap = 2.1 - catches * 0.025 - emptyKills * 0.05 - dryLevel() * 0.9;
    if (crisisNow() && catches >= 4 && gap > 1.15) gap = 1.15;
    if (gap < 0.7) gap = 0.7;
    return gap;
  }

  function clamp(v, a, b) {
    if (v < a) return a;
    if (v > b) return b;
    return v;
  }

  function minX() { return VIS_HALF; }
  function maxX() { return W - VIS_HALF; }

  function bandFor(y) {
    var third = GROUND / 3;
    if (y < third) return 3;
    if (y < third * 2) return 2;
    return 1;
  }

  function makeVillagers() {
    villagers = [];
    var i;
    for (i = 0; i < HOMES.length; i++) {
      var h = HOMES[i];
      villagers.push({
        id: i,
        yard: h.yard,
        color: h.color,
        homeX: h.x,
        x: h.x,
        y: WALK_Y,
        prevY: WALK_Y,
        dir: h.dir,
        state: 'walk',
        targeted: false,
        safe: 0,
        vy: 0,
        band: 0,
        beamFrom: WALK_Y,
        beamT: 0
      });
    }
  }

  function makeAlien(kind, extra) {
    var a = {
      kind: kind,
      x: 0,
      y: -36,
      hp: 1,
      maxHp: 1,
      state: 'seek',
      target: null,
      hold: null,
      dead: false,
      cracked: false,
      approach: HOOK_APPROACH,
      riseTime: 5.5,
      hoverTime: 0.22,
      riseVy: 0,
      timer: 0,
      phase: 0,
      age: 0,
      vx: 0,
      aimX: 0,
      bombCd: 1.8
    };
    if (extra) {
      var k;
      for (k in extra) {
        if (Object.prototype.hasOwnProperty.call(extra, k)) a[k] = extra[k];
      }
    }
    return a;
  }

  function resetRound() {
    if (gameMode !== 'classic') { resetLevelRound(); return; }
    roundIndex += 1;
    ended = false;
    time = 0;
    score = 0;
    catches = 0;
    integrity = 3;
    invuln = 0;
    shipX = W / 2;
    fixedDir = 1;
    lastRescue = shipX;
    dodgeWatch = null;
    fireCd = 0.25;
    shakeT = 0;
    shakeMag = 0;
    spawnedFirst = false;
    spawnedSecond = false;
    hookQueue = 0;
    hookWait = 0;
    wasWave1 = true;
    spawnCd = 1.15;
    carrierCursor = 0;
    mixCursor = 0;
    introducedDart = false;
    introducedRain = false;
    introducedShell = false;
    introducedShard = false;
    emptyKills = 0;
    sinceCatch = 0;
    crisisCursor = 0;
    burstQ = [];
    freeze = false;
    reseed((baseSeed + (roundIndex - 1) * 9973) >>> 0);
    sideToggle = rnd() < 0.5;
    firstHookAt = 0.68 + rnd() * 0.24;
    secondHookAt = 1.95 + rnd() * 0.42;
    aliens.length = 0;
    fragments.length = 0;
    bombs.length = 0;
    shots.length = 0;
    clearParts();
    floaters.length = 0;
    makeVillagers();
    phase = 'play';
    overlayEl.hidden = true;
    syncHud();
    hintEl.hidden = false;
    hintEl.classList.remove('gone');
    botEl.textContent = '';
    titleEl.textContent = '';
    line1El.textContent = '';
    line2El.textContent = '';
    statsEl.textContent = '';
  }

  function showTitle() {
    phase = 'title';
    overlayEl.hidden = false;
    hintEl.hidden = true;
    titleEl.className = '';
    line1El.className = '';
    statsEl.className = '';
    titleEl.textContent = 'Lifeline';
    if (gameMode === 'classic') {
      line1El.textContent = 'Shoot the ship, catch the friend.';
      line2El.textContent = "Don't let them vanish into the sky.";
    } else {
      line1El.textContent = 'Shoot the ship. Net the astronaut.';
      line2El.textContent = 'First night on the Moon.';
    }
    statsEl.textContent = '';
    actionBtn.hidden = false;
    actionBtn.textContent = 'Play';
    if (levelListEl) levelListEl.hidden = true;
    if (levelsBtn) levelsBtn.hidden = true;
    if (nextBtn) nextBtn.hidden = true;
    if (bannerEl) bannerEl.hidden = true;
    if (calloutEl) calloutEl.hidden = true;
    botEl.textContent = '';
  }

  function formatTime(t) {
    if (t === null || t === undefined) return 'none';
    return t.toFixed(1) + 's';
  }

  function showEnd(kind) {
    if (ended) return;
    ended = true;
    if (score > bestScore) bestScore = score;
    if (kind === 'win') {
      phase = 'win';
      if (bestTime === null || time < bestTime) bestTime = time;
      titleEl.textContent = 'Village saved!';
      line1El.textContent = 'Time ' + time.toFixed(1) + 's';
      line2El.textContent = 'Best time ' + formatTime(bestTime);
      statsEl.textContent = 'Score ' + score + '    Best ' + bestScore;
      sndWin();
    } else {
      phase = 'over';
      titleEl.textContent = kind === 'ship' ? 'Ship down!' : "They're gone!";
      line1El.textContent = 'Score ' + score;
      line2El.textContent = 'Best ' + bestScore;
      statsEl.textContent = '';
      sndOver();
    }
    actionBtn.textContent = 'Play again';
    overlayEl.hidden = false;
    syncHud();
    hintEl.classList.add('gone');
    if (botMode) {
      var result = kind === 'win' ? 'win' : 'lose';
      var cause = kind === 'win' ? 'village-saved' : kind === 'ship' ? 'ship-down' : 'theyre-gone';
      var line = 'bot=' + botMode + ' result=' + result + ' cause=' + cause +
        ' time=' + time.toFixed(1) + ' score=' + score;
      console.log(line);
      botEl.textContent = line;
    }
    syncHud();
  }

  function ensureAudio() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') {
        var pending = audioCtx.resume();
        if (pending && pending.catch) pending.catch(function () {});
      }
    } catch (err) {}
  }

  function tone(freq, dur, type, vol, freq2, when) {
    if (!allowSound || muted || !audioCtx || audioCtx.state !== 'running') return;
    try {
      var t0 = audioCtx.currentTime + (when || 0);
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (freq2) osc.frequency.exponentialRampToValueAtTime(Math.max(1, freq2), t0 + dur);
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(0.02, dur));
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.03);
    } catch (err) {}
  }

  function sndShot() { tone(920, 0.025, 'square', 0.016); }
  function sndBoom() {
    tone(280, 0.13, 'sawtooth', 0.045, 70);
    tone(140, 0.15, 'square', 0.03, 48, 0.02);
  }
  function sndCatch(pts) {
    tone(640 + pts * 120, 0.08, 'sine', 0.055);
    tone(900 + pts * 90, 0.11, 'sine', 0.045, null, 0.07);
  }
  function sndThud() { tone(98, 0.16, 'triangle', 0.06, 52); }
  function sndHit() { tone(540, 0.08, 'square', 0.05, 170); }
  function sndOver() {
    tone(392, 0.14, 'triangle', 0.05);
    tone(220, 0.26, 'triangle', 0.06, null, 0.14);
  }
  function sndWin() {
    tone(523, 0.09, 'sine', 0.05);
    tone(659, 0.09, 'sine', 0.05, null, 0.09);
    tone(784, 0.16, 'sine', 0.055, null, 0.18);
  }

  function updateMute() {
    muteBtn.textContent = muted ? 'Sound off' : 'Sound on';
    muteBtn.setAttribute('aria-pressed', muted ? 'true' : 'false');
    muteBtn.setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off');
  }

  function clearParts() {
    var i;
    for (i = partLive.length - 1; i >= 0; i--) partFree.push(partLive[i]);
    partLive.length = 0;
    burstQ = [];
  }

  function flushBursts(maxN) {
    var made = 0;
    while (burstQ.length && made < maxN) {
      var job = burstQ[0];
      var p = takePart();
      var ang = rnd() * Math.PI * 2;
      var speed = job.big ? (160 + rnd() * 280) : (50 + rnd() * 90);
      var life = job.lifeOverride || (job.big ? (1.2 + rnd() * 0.8) : (0.28 + rnd() * 0.22));
      var size = job.tiny ? 2 : (job.chunky ? (5 + Math.floor(rnd() * 4)) : (job.big ? (4 + Math.floor(rnd() * 4)) : (3 + Math.floor(rnd() * 2))));
      p.x = job.x;
      p.y = job.y;
      p.px = job.x;
      p.py = job.y;
      p.vx = Math.cos(ang) * speed;
      p.vy = Math.sin(ang) * speed - (job.big ? 90 : 16);
      p.life = life;
      p.max = life;
      p.size = size;
      p.color = job.colors[Math.floor(rnd() * job.colors.length)];
      p.flash = !!job.lifeOverride;
      job.left -= 1;
      made += 1;
      if (job.left <= 0) burstQ.shift();
    }
  }

  function takePart() {
    var p = partFree.length ? partFree.pop() : partLive.shift();
    partLive.push(p);
    return p;
  }

  function burst(x, y, colors, count, big, chunky, lifeOverride, tiny) {
    burstQ.push({
      x: x,
      y: y,
      colors: colors,
      left: count,
      big: big,
      chunky: chunky,
      lifeOverride: lifeOverride || 0,
      tiny: !!tiny
    });
  }

  function burstCount(kind) {
    if (kind === 'shell') return 150;
    if (kind === 'rain') return 124;
    if (kind === 'shard') return 116;
    if (kind === 'dart') return 78;
    return 96;
  }

  function firework(x, y, kind) {
    var colors = PALETTE[kind] || PALETTE.hook;
    var chunky = kind === 'shell' || kind === 'rain' || kind === 'shard';
    burst(x, y, colors, burstCount(kind), true, chunky);
    burst(x, y, ['#fff6ea', colors[0], colors[1] || '#fff6ea'], chunky ? 16 : 10, true, true, 0.16);
    shakeT = 0.16;
    shakeMag = Math.min(6, shakeMag + (chunky ? 5 : 4));
    sndBoom();
  }

  function spark(x, y, kind) {
    var colors = PALETTE[kind] || PALETTE.hit;
    burst(x, y, colors, 6 + Math.floor(rnd() * 3), false, false);
  }

  function updatePresentation(dt) {
    flushBursts(80);
    var i;
    for (i = partLive.length - 1; i >= 0; i--) {
      var p = partLive[i];
      p.px = p.x;
      p.py = p.y;
      if (!p.flash) p.vy += P_GRAV * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) {
        partLive.splice(i, 1);
        partFree.push(p);
      }
    }
    for (i = floaters.length - 1; i >= 0; i--) {
      floaters[i].life -= dt;
      floaters[i].y -= 28 * dt;
      if (floaters[i].life <= 0) floaters.splice(i, 1);
    }
    if (shakeT > 0) {
      shakeT -= dt;
      if (shakeT <= 0) {
        shakeT = 0;
        shakeMag = 0;
      }
    }
  }

  function anyoneLeft() {
    var i;
    for (i = 0; i < villagers.length; i++) {
      var s = villagers[i].state;
      if (s === 'walk' || s === 'beam' || s === 'carried' || s === 'fall') return true;
    }
    return false;
  }

  function pickTarget() {
    var left = [];
    var right = [];
    var i;
    for (i = 0; i < villagers.length; i++) {
      var v = villagers[i];
      if (v.state !== 'walk' || v.safe > 0 || v.targeted) continue;
      if (v.yard === 'left') left.push(v);
      else right.push(v);
    }
    if (!left.length && !right.length) return null;
    var yard;
    if (!left.length) yard = 'right';
    else if (!right.length) yard = 'left';
    else {
      var dl = Math.abs(shipX - 77);
      var dr = Math.abs(shipX - 315);
      if (Math.abs(dl - dr) >= 36) yard = dl > dr ? 'left' : 'right';
      else if (left.length !== right.length) yard = left.length > right.length ? 'left' : 'right';
      else {
        yard = sideToggle ? 'right' : 'left';
        sideToggle = !sideToggle;
      }
    }
    var pool = yard === 'left' ? left : right;
    var best = pool[0];
    for (i = 1; i < pool.length; i++) {
      if (yard === 'left') {
        if (pool[i].x < best.x) best = pool[i];
      } else if (pool[i].x > best.x) best = pool[i];
    }
    return best;
  }

  function countKind(kind) {
    var n = 0;
    var i;
    for (i = 0; i < aliens.length; i++) {
      if (!aliens[i].dead && aliens[i].kind === kind) n++;
    }
    return n;
  }

  function maxShips() {
    if (catches >= 4 && walkerCount() <= 2) return 4;
    if (dryLevel() > 0.3) return 4;
    if (catches < 4 && emptyKills < 3) return 2;
    if (catches < 8) return 3;
    return 4;
  }

  function spawnCarrier(kind) {
    if (aliens.length >= maxShips()) return false;
    var target = pickTarget();
    if (!target) return false;
    target.targeted = true;
    var boost = 1 + Math.min(0.45, catches * 0.025) + Math.min(0.35, emptyKills * 0.05);
    var approach = HOOK_APPROACH * boost;
    var riseTime = 5.5;
    var hoverTime = 0.22;
    var hp = 1;
    if (kind === 'shell') {
      approach = SHELL_APPROACH * boost;
      riseTime = 7;
      hoverTime = 0.3;
      hp = 2;
    } else if (kind === 'shard') {
      approach = SHARD_APPROACH * boost;
      riseTime = 6;
      hoverTime = 0.45;
    }
    var crisis = crisisNow() && sinceCatch > 4;
    var sideEntry = kind !== 'shard' && (emptyKills >= 5 || crisis);
    if (crisis) riseTime *= 0.4;
    var x = target.x + (rnd() - 0.5) * 22;
    var y = -28 - rnd() * 36;
    if (sideEntry) {
      x = target.yard === 'left' ? -28 : W + 28;
      y = target.y - HOVER_GAP;
    }
    aliens.push(makeAlien(kind, {
      x: x,
      y: y,
      hp: hp,
      maxHp: hp,
      state: 'seek',
      target: target,
      approach: approach,
      riseTime: riseTime,
      hoverTime: hoverTime,
      phase: rnd() * 6.2,
      sideEntry: sideEntry,
      serial: spawnSerial
    }));
    spawnSerial += 1;
    return true;
  }

  function spawnDart() {
    if (aliens.length >= maxShips()) return false;
    var fromLeft = rnd() < 0.5;
    var ox = fromLeft ? -18 : W + 18;
    var oy = 160 + rnd() * 280;
    var aimX = shipX;
    var aimY = SHIP_Y;
    var dx = aimX - ox;
    var dy = aimY - oy;
    var len = Math.sqrt(dx * dx + dy * dy) || 1;
    var speed = 520 + Math.min(300, catches * 14 + emptyKills * 18 + dryLevel() * 180);
    aliens.push(makeAlien('dart', {
      x: ox,
      y: oy,
      hp: 1,
      maxHp: 1,
      state: 'dive',
      aimX: aimX,
      age: 0,
      dive: true,
      ox: ox,
      oy: oy,
      dirX: dx / len,
      dirY: dy / len,
      px: -dy / len,
      py: dx / len,
      speed: speed,
      phase: rnd() * 6.2,
      serial: spawnSerial
    }));
    spawnSerial += 1;
    return true;
  }

  function spawnRain() {
    if (aliens.length >= maxShips()) return false;
    var cap = dryLevel() > 0.55 ? 2 : 1;
    if (countKind('rain') >= cap) return false;
    var dir = rnd() < 0.5 ? -1 : 1;
    aliens.push(makeAlien('rain', {
      x: 50 + rnd() * (W - 100),
      y: 96 + rnd() * 36,
      hp: 2,
      maxHp: 2,
      state: 'patrol',
      vx: dir * (100 + Math.min(50, catches * 3)),
      bombCd: 0.45 + rnd() * 0.5,
      serial: spawnSerial
    }));
    spawnSerial += 1;
    return true;
  }

  function hazardKind() {
    var darts = countKind('dart');
    var rains = countKind('rain');
    var dartOK = catches >= 4 || emptyKills >= 3;
    var rainOK = catches >= 10 || emptyKills >= 6;
    if (rainOK && rains === 0) return 'rain';
    if (dartOK && darts < 1) return 'dart';
    return '';
  }

  function carrierKind() {
    if (catches >= 8 && !introducedShell) return 'shell';
    if (catches >= 12 && !introducedShard) return 'shard';
    var list = ['hook', 'hook'];
    if (catches >= 8) list.push('shell');
    if (catches >= 12) list.push('shard');
    return list[Math.floor(rnd() * list.length)];
  }

  function abductionPressure() {
    var n = 0;
    var i;
    for (i = 0; i < aliens.length; i++) {
      var a = aliens[i];
      if (a.dead) continue;
      if (a.kind !== 'hook' && a.kind !== 'shell' && a.kind !== 'shard') continue;
      if (a.state === 'leave') continue;
      if (a.hold || a.target) n += 1;
    }
    return n;
  }

  function chooseKind() {
    if (catches >= 4 && !introducedDart) return 'dart';
    if (catches >= 8 && !introducedShell) return 'shell';
    if (catches >= 10 && !introducedRain) return 'rain';
    if (catches >= 12 && !introducedShard) return 'shard';
    var dry = dryLevel();
    var walkers = walkerCount();
    var pressure = abductionPressure();
    var crisis = dry > 0 || (catches >= 4 && walkers <= 2);
    var dartCap = crisis && dry > 0.4 ? 2 : 1;
    var rainCap = crisis && dry > 0.55 ? 2 : 1;
    var dartOK = catches >= 4 || emptyKills >= 3 || dry > 0;
    var rainOK = catches >= 10 || emptyKills >= 6 || dry > 0.3;
    if (crisis) {
      crisisCursor += 1;
      var slot = crisisCursor % 4;
      if (slot === 0 && walkers > 0) return carrierKind();
      if ((slot === 1 || countKind('dart') < dartCap) && dartOK && countKind('dart') < dartCap) return 'dart';
      if (rainOK && countKind('rain') < rainCap) return 'rain';
      if (dartOK && countKind('dart') < dartCap) return 'dart';
      if (walkers > 0 && pressure < 1) return carrierKind();
      return hazardKind() || (walkers > 0 ? carrierKind() : '');
    }
    if (walkers > 0 && pressure < 1) {
      mixCursor += 1;
      if (mixCursor % 3 === 0) {
        var opened = hazardKind();
        if (opened) return opened;
      }
      return carrierKind();
    }
    mixCursor += 1;
    if (walkers === 0 || mixCursor % 2 === 0) {
      var haz = hazardKind();
      if (haz) return haz;
    }
    if (walkers === 0) return hazardKind() || '';
    return carrierKind();
  }

  function spawnChosen(kind) {
    var ok = false;
    if (kind === 'dart') ok = spawnDart();
    else if (kind === 'rain') ok = spawnRain();
    else if (kind === 'hook' || kind === 'shell' || kind === 'shard') ok = spawnCarrier(kind);
    if (ok && kind === 'dart') introducedDart = true;
    if (ok && kind === 'rain') introducedRain = true;
    if (ok && kind === 'shell') introducedShell = true;
    if (ok && kind === 'shard') introducedShard = true;
    return ok;
  }

  function armHookRespawn() {
    if (catches >= 4) return;
    hookQueue += 1;
    var delay = emptyKills >= 2 ? 0.4 : T_RESPAWN;
    if (hookWait <= 0 || delay < hookWait) hookWait = delay;
  }

  function updateWave1(dt) {
    if (!spawnedFirst && time + 1e-6 >= firstHookAt) {
      if (spawnCarrier('hook')) spawnedFirst = true;
    }
    if (!spawnedSecond && time + 1e-6 >= secondHookAt) {
      if (countKind('hook') < 2 && spawnCarrier('hook')) spawnedSecond = true;
    }
    if (hookQueue > 0) {
      hookWait -= dt;
      if (hookWait <= 0) {
        if (countKind('hook') >= 2 || aliens.length >= maxShips()) hookWait = 0.22;
        else if (spawnCarrier('hook')) {
          hookQueue -= 1;
          hookWait = hookQueue > 0 ? (emptyKills >= 2 ? 0.4 : T_RESPAWN) : 0;
        } else hookWait = 0.3;
      }
    }
  }

  function updateSpawner(dt) {
    if (freeze || phase !== 'play') return;
    if (catches < 4 && emptyKills < 2) {
      wasWave1 = true;
      updateWave1(dt);
      return;
    }
    if (catches < 4) updateWave1(dt);
    if (wasWave1 && catches >= 4) {
      wasWave1 = false;
      spawnCd = Math.min(spawnCd, 0.7);
    }
    spawnCd -= dt;
    if (spawnCd > 0) return;
    if (aliens.length >= maxShips()) {
      spawnCd = 0.22;
      return;
    }
    var kind = chooseKind();
    if (catches < 4) {
      if (emptyKills >= 4 && countKind('dart') < 1) kind = 'dart';
      else if (emptyKills >= 6 && countKind('rain') < 1) kind = 'rain';
      else kind = 'hook';
    }
    var ok = spawnChosen(kind);
    if (!ok && kind !== 'dart' && kind !== 'rain') ok = spawnChosen(hazardKind());
    spawnCd = ok ? spawnGap() : 0.32;
  }

  function releaseFall(v, a) {
    if (!v || v.state === 'gone') return;
    v.state = 'fall';
    v.targeted = false;
    v.safe = 0;
    v.x = a.x;
    v.y = a.y + 22;
    v.prevY = v.y;
    v.vy = 16;
    v.band = bandFor(v.y);
    if (a.hold === v) a.hold = null;
  }

  function destroyAlien(a) {
    if (!a || a.dead) return;
    var empty = !a.hold;
    a.dead = true;
    if (a.hold) releaseFall(a.hold, a);
    if (a.target && a.target.state === 'walk') a.target.targeted = false;
    if (empty && (a.kind === 'hook' || a.kind === 'shell' || a.kind === 'shard')) {
      emptyKills += 1;
      if (spawnCd > 0.45) spawnCd = 0.45;
    }
    if (a.kind === 'shard') {
      var dirs = [-1, 1];
      var n;
      for (n = 0; n < dirs.length; n++) {
        if (fragments.length >= 4) break;
        var s = dirs[n];
        fragments.push({
          x: a.x + s * 24,
          y: a.y + 6,
          vx: s * 190,
          vy: 150,
          w: 10,
          h: 10,
          gone: false
        });
      }
      firework(a.x, a.y, 'shard');
      burst(a.x - 42, a.y + 12, PALETTE.shard, 64, true, true);
      burst(a.x + 42, a.y + 12, PALETTE.shard, 64, true, true);
    } else {
      firework(a.x, a.y, a.kind);
    }
    if (catches < 4 && (a.kind === 'hook' || a.kind === 'shell')) armHookRespawn();
  }

  function exitAlien(a) {
    if (!a || a.dead) return;
    a.dead = true;
    if (a.hold) {
      a.hold.state = 'gone';
      a.hold.targeted = false;
      a.hold = null;
      sndThud();
    }
    if (a.target && a.target.state === 'walk') a.target.targeted = false;
    if (catches < 4 && a.kind === 'hook') armHookRespawn();
  }

  function hitAlien(a, x, y) {
    if (!a || a.dead) return;
    a.hp -= 1;
    if (a.hp > 0) {
      a.cracked = true;
      spark(x, y, a.kind);
      return;
    }
    destroyAlien(a);
  }

  function artScale() {
    return wideLayout ? 0.75 : 1;
  }

  function bodyOf(a) {
    var b;
    if (a.kind === 'hook') b = { w: 32, h: 40 };
    else if (a.kind === 'dart') b = { w: 20, h: 28 };
    else if (a.kind === 'fighter') b = { w: 26, h: 16 };
    else if (a.kind === 'shell') b = { w: 56, h: 34 };
    else if (a.kind === 'shard') b = { w: 30, h: 30 };
    else if (a.kind === 'gunner') b = { w: 40, h: 24 };
    else if (a.kind === 'strafer') b = { w: 30, h: 18 };
    else b = { w: 76, h: 22 };
    var s = artScale();
    return { w: b.w * s, h: b.h * s };
  }

  function mechBox() {
    var u = MECH_U;
    var top = SHIP_Y + 10 - 54 * u;
    var bot = SHIP_Y + 10;
    return { cx: shipX, cy: (top + bot) / 2, hw: 40 * u, hh: (bot - top) / 2 };
  }

  function hitsPlayer(x, y, w, h) {
    if (gameMode === 'classic') {
      return Math.abs(x - shipX) * 2 < (w + 26) && Math.abs(y - SHIP_Y) * 2 < (h + 14);
    }
    var m = mechBox();
    return Math.abs(x - m.cx) * 2 < (w + m.hw * 2) && Math.abs(y - m.cy) * 2 < (h + m.hh * 2);
  }

  function hurtShip() {
    if (gameMode !== 'classic') { hurtShipLevel(false); return; }
    if (invuln > 0 || phase !== 'play') return;
    integrity -= 1;
    invuln = 0.8;
    spark(shipX, SHIP_Y, 'hit');
    sndHit();
    if (integrity <= 0) showEnd('ship');
  }

  function catchVillager(v) {
    var pts = v.band || 1;
    score += pts;
    if (score > bestScore) bestScore = score;
    catches += 1;
    v.state = 'walk';
    v.targeted = false;
    v.safe = 0.45;
    v.x = v.homeX;
    v.y = WALK_Y;
    v.prevY = WALK_Y;
    v.vy = 0;
    v.band = 0;
    floaters.push({
      x: shipX,
      y: SHIP_TOP - 8,
      text: '+' + pts,
      life: 0.75,
      max: 0.75,
      color: pts >= 3 ? '#ff2d95' : pts === 2 ? '#2ef5e6' : '#c6ff3a'
    });
    sndCatch(pts);
    sinceCatch *= 0.45;
    if (catches >= 20) showEnd('win');
  }

  function startBeam(a) {
    var v = a.target;
    if (!v || v.state !== 'walk') {
      a.state = 'leave';
      a.hold = null;
      a.riseVy = 240;
      return;
    }
    v.state = 'beam';
    v.beamFrom = v.y;
    v.beamT = 0;
    v.targeted = true;
    a.hold = v;
    a.state = 'beam';
    a.timer = 0.6;
    a.x = v.x;
  }

  function stepCarrier(a, dt) {
    if (a.state === 'rise' || a.state === 'leave') {
      if (!a.riseVy) a.riseVy = (a.y + 30) / (a.riseTime || 5.5);
      a.y -= a.riseVy * dt;
      if (a.hold && a.state === 'rise') {
        a.hold.x = a.x;
        a.hold.y = a.y + 22;
        a.hold.prevY = a.hold.y;
      }
      if (a.y < -32) exitAlien(a);
      return;
    }
    if (a.state === 'seek' && a.sideEntry) {
      if (!a.target || a.target.state !== 'walk') {
        if (a.target && a.target.state === 'walk') a.target.targeted = false;
        a.target = null;
        var sideNext = pickTarget();
        if (!sideNext) {
          a.state = 'leave';
          a.riseVy = 240;
          return;
        }
        a.target = sideNext;
        sideNext.targeted = true;
      }
      a.y = a.target.y - HOVER_GAP;
      var stepX = 480 * dt;
      var gapX = a.target.x - a.x;
      if (gapX > stepX) a.x += stepX;
      else if (gapX < -stepX) a.x -= stepX;
      else {
        a.x = a.target.x;
        a.state = 'hover';
        a.timer = Math.min(0.16, a.hoverTime);
      }
      return;
    }
    if (a.state === 'seek') {
      if (!a.target || a.target.state !== 'walk') {
        if (a.target && a.target.state === 'walk') a.target.targeted = false;
        a.target = null;
        var next = pickTarget();
        if (!next) {
          a.state = 'leave';
          a.riseVy = 240;
          return;
        }
        a.target = next;
        next.targeted = true;
      }
      var goalX = a.target.x;
      if (a.kind === 'shard') goalX += Math.sin(time * 2.2 + a.phase) * 26;
      a.y += a.approach * dt;
      var dx = goalX - a.x;
      var mx = a.approach * dt;
      if (dx > mx) dx = mx;
      if (dx < -mx) dx = -mx;
      a.x += dx;
      if (a.y >= a.target.y - HOVER_GAP) {
        a.y = a.target.y - HOVER_GAP;
        a.state = 'hover';
        a.timer = a.hoverTime;
      }
      return;
    }
    if (a.state === 'hover') {
      a.timer -= dt;
      if (a.target && a.target.state === 'walk') {
        var hx = a.target.x - a.x;
        var hs = 100 * dt;
        if (hx > hs) hx = hs;
        if (hx < -hs) hx = -hs;
        a.x += hx;
      } else {
        startBeam(a);
        return;
      }
      if (a.timer <= 0) startBeam(a);
      return;
    }
    if (a.state === 'beam') {
      var v = a.hold;
      a.timer -= dt;
      if (!v || v.state === 'gone') {
        a.hold = null;
        a.state = 'leave';
        a.riseVy = 220;
        return;
      }
      var k = 1 - Math.max(0, a.timer) / 0.6;
      if (k < 0) k = 0;
      if (k > 1) k = 1;
      v.x = a.x;
      v.y = v.beamFrom + ((a.y + 22) - v.beamFrom) * k;
      v.prevY = v.y;
      if (a.timer <= 0) {
        v.state = 'carried';
        a.state = 'rise';
        a.riseVy = (a.y + 32) / a.riseTime;
      }
    }
  }

  function stepDart(a, dt) {
    a.age += dt;
    if (a.dive) {
      var along = a.speed * a.age;
      var damp = 1 - a.age / 0.5;
      if (damp < 0) damp = 0;
      var wob = Math.sin(a.age * 15 + a.phase) * 26 * damp;
      a.x = a.ox + a.dirX * along + a.px * wob;
      a.y = a.oy + a.dirY * along + a.py * wob;
    } else {
      var dampOld = 1 - a.age / 0.85;
      if (dampOld < 0) dampOld = 0;
      a.x = a.aimX + Math.sin(a.age * 11) * 58 * dampOld;
      a.y += DART_SPEED * dt;
    }
    if (hitsPlayer(a.x, a.y, 22, 36)) {
      hurtShip();
      exitAlien(a);
      return;
    }
    if (a.y > GROUND + 30 || a.x < -80 || a.x > W + 80 || a.age > 2.4) exitAlien(a);
  }

  function stepRain(a, dt) {
    a.x += a.vx * dt;
    if (a.x < 46) {
      a.x = 46;
      a.vx = Math.abs(a.vx);
    } else if (a.x > W - 46) {
      a.x = W - 46;
      a.vx = -Math.abs(a.vx);
    }
    a.bombCd -= dt;
    if (a.bombCd <= 0) {
      a.bombCd = bombEvery();
      var dropX = shipX;
      bombs.push({
        x: dropX,
        y: a.y + 16,
        prevY: a.y + 16,
        w: 12,
        h: 14,
        vy: bombSpeed(),
        gone: false
      });
    }
  }

  function stepAliens(dt) {
    var i;
    for (i = 0; i < aliens.length; i++) {
      var a = aliens[i];
      if (a.dead) continue;
      if (a.kind === 'dart') stepDart(a, dt);
      else if (a.kind === 'rain') stepRain(a, dt);
      else stepCarrier(a, dt);
    }
  }

  function purgeAliens() {
    var i;
    for (i = aliens.length - 1; i >= 0; i--) {
      if (aliens[i].dead) aliens.splice(i, 1);
    }
  }

  function stepShots(dt) {
    var i;
    for (i = shots.length - 1; i >= 0; i--) {
      var s = shots[i];
      s.prevY = s.y;
      s.y -= s.vy * dt;
      if (s.vx) {
        s.prevX = s.x;
        s.x += s.vx * dt;
      }
      if (s.y + s.h < -12) shots.splice(i, 1);
    }
  }

  function collideShots() {
    var i, j;
    for (i = shots.length - 1; i >= 0; i--) {
      var s = shots[i];
      var hit = false;
      for (j = 0; j < aliens.length; j++) {
        var a = aliens[j];
        if (a.dead) continue;
        var b = bodyOf(a);
        if (Math.abs(s.x - a.x) * 2 > s.w + b.w) continue;
        var top = Math.min(s.prevY, s.y);
        var bot = Math.max(s.prevY, s.y) + s.h;
        var aTop = a.y - b.h / 2;
        var aBot = a.y + b.h / 2;
        if (bot >= aTop && top <= aBot) {
          hitAlien(a, s.x, a.y);
          hit = true;
          break;
        }
      }
      if (hit) shots.splice(i, 1);
    }
  }

  function stepWalkers(dt) {
    var i;
    for (i = 0; i < villagers.length; i++) {
      var v = villagers[i];
      if (v.safe > 0) v.safe -= dt;
      if (v.state !== 'walk') continue;
      var lo = v.yard === 'left' ? 36 : 272;
      var hi = v.yard === 'left' ? 118 : 356;
      v.x += v.dir * 20 * dt;
      if (v.x < lo) { v.x = lo; v.dir = 1; }
      if (v.x > hi) { v.x = hi; v.dir = -1; }
      v.y = WALK_Y;
      v.prevY = v.y;
    }
  }

  function stepFalls(dt) {
    var i;
    for (i = 0; i < villagers.length; i++) {
      if (phase !== 'play') return;
      var v = villagers[i];
      if (v.state !== 'fall') continue;
      v.prevY = v.y;
      v.vy += V_GRAV * dt;
      v.y += v.vy * dt;
      var catchHalf = VIS_HALF + 12;
      var catchTop = SHIP_TOP - 12;
      var catchBot = SHIP_TOP + 22;
      if (Math.abs(v.x - shipX) <= catchHalf && v.prevY <= catchBot && v.y >= catchTop) {
        catchVillager(v);
        continue;
      }
      if (v.y >= GROUND - 4) {
        v.state = 'gone';
        v.targeted = false;
        spark(v.x, GROUND - 2, 'splat');
        sndThud();
      }
    }
  }

  function stepHazards(dt) {
    var i;
    for (i = bombs.length - 1; i >= 0; i--) {
      var b = bombs[i];
      b.prevY = b.y;
      b.y += b.vy * dt;
      if (hitsPlayer(b.x, b.y, b.w, b.h) || (b.prevY < SHIP_Y && b.y >= SHIP_Y && Math.abs(b.x - shipX) * 2 < (b.w + 26))) {
        hurtShip();
        bombs.splice(i, 1);
        continue;
      }
      if (b.y > GROUND) {
        spark(b.x, GROUND - 2, 'dart');
        bombs.splice(i, 1);
      }
    }
    for (i = fragments.length - 1; i >= 0; i--) {
      var f = fragments[i];
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vy += 90 * dt;
      if (hitsPlayer(f.x, f.y, f.w, f.h)) {
        hurtShip();
        fragments.splice(i, 1);
        continue;
      }
      if (f.y > H + 20 || f.x < -40 || f.x > W + 40) fragments.splice(i, 1);
    }
  }

  function slideTo(x, dt, speed) {
    var dx = x - shipX;
    var step = speed * dt;
    if (Math.abs(dx) <= step) shipX = x;
    else shipX += (dx < 0 ? -step : step);
    shipX = clamp(shipX, minX(), maxX());
  }

  function nearestFallX() {
    var best = null;
    var bestD = 1e9;
    var i;
    for (i = 0; i < villagers.length; i++) {
      var v = villagers[i];
      if (v.state !== 'fall') continue;
      var d = Math.abs(v.x - shipX);
      if (d < bestD || (d === bestD && best !== null && v.x < best)) {
        bestD = d;
        best = v.x;
      }
    }
    return best;
  }

  function nearestHoldX() {
    var best = null;
    var bestD = 1e9;
    var i;
    for (i = 0; i < aliens.length; i++) {
      var a = aliens[i];
      if (a.dead || !a.hold) continue;
      var d = Math.abs(a.x - shipX);
      if (d < bestD || (d === bestD && best !== null && a.x < best)) {
        bestD = d;
        best = a.x;
      }
    }
    return best;
  }

  function watchAlive(obj) {
    if (!obj) return false;
    if (obj.dead || obj.gone) return false;
    if (aliens.indexOf(obj) >= 0) return obj.y < SHIP_Y + 16;
    if (bombs.indexOf(obj) >= 0) return obj.y < SHIP_Y + 16;
    if (fragments.indexOf(obj) >= 0) return obj.y < SHIP_Y + 16;
    return false;
  }

  function findThreat(rescueX) {
    var best = null;
    var bestDy = 1e9;
    function look(obj, predictX) {
      var dy = SHIP_Y - obj.y;
      if (dy < 0 || dy > 420) return;
      if (Math.abs(predictX - shipX) > 34 && Math.abs(predictX - rescueX) > 34) return;
      if (dy < bestDy) {
        bestDy = dy;
        best = obj;
      }
    }
    var i;
    for (i = 0; i < bombs.length; i++) look(bombs[i], bombs[i].x);
    for (i = 0; i < fragments.length; i++) {
      var f = fragments[i];
      var lead = f.vy > 40 ? (SHIP_Y - f.y) / f.vy : 0.2;
      if (lead < 0) lead = 0;
      look(f, f.x + f.vx * lead);
    }
    for (i = 0; i < aliens.length; i++) {
      var a = aliens[i];
      if (a.dead || a.kind !== 'dart') continue;
      look(a, a.aimX);
    }
    return best;
  }

  function chaseX() {
    var fall = nearestFallX();
    if (fall !== null) return fall;
    var hold = nearestHoldX();
    if (hold !== null) return hold;
    return shipX;
  }

  function stallX() {
    var best = null;
    var bestN = -1;
    var i;
    for (i = 0; i < aliens.length; i++) {
      var a = aliens[i];
      if (a.dead || a.kind !== 'hook') continue;
      if (a.state === 'rise' || a.state === 'leave' || a.state === 'beam') continue;
      if ((a.serial || 0) >= bestN) {
        bestN = a.serial || 0;
        best = a;
      }
    }
    if (!best) return shipX;
    if (best.target && typeof best.target.x === 'number') return best.target.x;
    return best.x;
  }

  function threatXs() {
    var list = [];
    var i;
    for (i = 0; i < bombs.length; i++) {
      if (bombs[i].y < SHIP_Y && SHIP_Y - bombs[i].y < 220) list.push(bombs[i].x);
    }
    for (i = 0; i < aliens.length; i++) {
      var a = aliens[i];
      if (a.dead || a.kind !== 'dart' || a.y > SHIP_Y + 8) continue;
      if (SHIP_Y - a.y < 240) list.push(typeof a.aimX === 'number' ? a.aimX : a.x);
    }
    for (i = 0; i < fragments.length; i++) {
      var f = fragments[i];
      if (f.y >= SHIP_Y || SHIP_Y - f.y > 200) continue;
      var lead = f.vy > 30 ? (SHIP_Y - f.y) / f.vy : 0.12;
      list.push(f.x + f.vx * Math.max(0, lead));
    }
    return list;
  }

  function catchImminent() {
    var i;
    var catchHalf = VIS_HALF + 12;
    for (i = 0; i < villagers.length; i++) {
      var v = villagers[i];
      if (v.state !== 'fall') continue;
      if (Math.abs(v.x - shipX) <= catchHalf && v.y > SHIP_TOP - 48 && v.y < SHIP_TOP + 24) return true;
    }
    return false;
  }

  function dodgeAround(anchor) {
    var impacts = threatXs();
    if (!impacts.length) return anchor;
    function blocked(x) {
      var n;
      for (n = 0; n < impacts.length; n++) {
        if (Math.abs(x - impacts[n]) < 40) return true;
      }
      return false;
    }
    if (!blocked(anchor)) return anchor;
    var shifts = [84, -84, 120, -120, 160, -160];
    var s;
    for (s = 0; s < shifts.length; s++) {
      var x = clamp(anchor + shifts[s], minX(), maxX());
      if (!blocked(x)) return x;
    }
    return clamp(anchor - 84, minX(), maxX());
  }

  function lastAnchor() {
    var best = null;
    var bestN = -1;
    var i;
    for (i = 0; i < aliens.length; i++) {
      var a = aliens[i];
      if (a.dead) continue;
      if (a.kind !== 'hook' && a.kind !== 'shell' && a.kind !== 'shard') continue;
      if (a.state === 'rise' || a.state === 'leave' || a.state === 'beam') continue;
      if (!a.target || a.target.state !== 'walk') continue;
      if ((a.serial || 0) >= bestN) {
        bestN = a.serial || 0;
        best = a.target;
      }
    }
    if (best) return best.x;
    var pick = null;
    for (i = 0; i < villagers.length; i++) {
      var v = villagers[i];
      if (v.state !== 'walk') continue;
      if (!pick || v.x > pick.x) pick = v;
    }
    if (pick) return pick.x;
    return shipX;
  }

  function laststandX() {
    return dodgeAround(lastAnchor());
  }

  function reactX() {
    var rescue = chaseX();
    if (catchImminent()) return rescue;
    return dodgeAround(rescue);
  }

  function control(dt) {
    if (gameMode !== 'classic') { levelControl(dt); return; }
    if (botMode === 'idle') return;
    if (botMode === 'fixed') {
      shipX += fixedDir * (W / 2.5) * dt;
      if (shipX >= maxX()) {
        shipX = maxX();
        fixedDir = -1;
      } else if (shipX <= minX()) {
        shipX = minX();
        fixedDir = 1;
      }
      return;
    }
    if (botMode === 'stall') {
      slideTo(stallX(), dt, MOVE_SPEED);
      return;
    }
    if (botMode === 'laststand') {
      slideTo(laststandX(), dt, MOVE_SPEED);
      return;
    }
    if (botMode === 'chase') {
      slideTo(chaseX(), dt, MOVE_SPEED);
      return;
    }
    if (botMode === 'react') {
      slideTo(reactX(), dt, MOVE_SPEED);
      return;
    }
    if (pointerHeld) slideTo(pointerTarget, dt, MOVE_SPEED);
    else if (keyLeft && !keyRight) slideTo(shipX - MOVE_SPEED * dt, dt, MOVE_SPEED);
    else if (keyRight && !keyLeft) slideTo(shipX + MOVE_SPEED * dt, dt, MOVE_SPEED);
  }

  var HUMAN_COLORS = ['#ff2d95', '#2ef5e6', '#c6ff3a', '#ff7a1a', '#d07bff', '#fff6ea'];
  var HANG = 22;

  function lv(key, fallback) {
    if (levelDef && typeof levelDef[key] === 'number') return levelDef[key];
    return fallback;
  }

  function fallSpeed() { return lv('fallSpeed', 108); }
  function driftSpeed() { return lv('drift', 36); }
  function swayAmp() { return lv('sway', RULES.sway); }
  function marginPx() { return lv('margin', RULES.margin); }
  function descendPx() { return lv('descend', RULES.descend); }
  function warnTime() { return lv('warnTime', 0.6); }
  function dartSpeed() { return lv('dartSpeed', 480); }
  function armDelay() { return lv('arm', RULES.arm); }

  function starCount(saved, total, cleared) {
    if (!cleared || total <= 0) return 0;
    if (saved >= total) return 3;
    if (saved >= total * 2 / 3) return 2;
    if (saved >= total / 3) return 1;
    return 0;
  }

  function starGlyph(n) {
    var s = '';
    var i;
    for (i = 0; i < 3; i++) s += i < n ? '\u2605' : '\u2606';
    return s;
  }

  function emptySave() {
    return { v: 1, levels: {} };
  }

  function loadSave() {
    try {
      if (!window.localStorage) return emptySave();
      var raw = localStorage.getItem('lifeline.save');
      if (!raw) return emptySave();
      var data = JSON.parse(raw);
      if (!data || typeof data !== 'object' || Array.isArray(data)) return emptySave();
      if (data.v !== 1 || !data.levels || typeof data.levels !== 'object' || Array.isArray(data.levels)) return emptySave();
      var out = emptySave();
      var k;
      for (k in data.levels) {
        if (!Object.prototype.hasOwnProperty.call(data.levels, k)) continue;
        var rec = data.levels[k];
        if (!rec || typeof rec !== 'object' || Array.isArray(rec)) continue;
        var starsN = rec.stars;
        var sc = rec.score;
        if (typeof starsN !== 'number' || !isFinite(starsN) || starsN < 0 || starsN > 3) starsN = 0;
        else starsN = Math.floor(starsN);
        if (typeof sc !== 'number' || !isFinite(sc) || sc < 0) sc = 0;
        else sc = Math.floor(sc);
        out.levels[k] = {
          stars: starsN,
          score: sc,
          perfect: rec.perfect === true,
          nohit: rec.nohit === true
        };
      }
      return out;
    } catch (err) {
      return emptySave();
    }
  }

  function applyStoredBest() {
    var rec = saveData.levels[String(levelId || 1)];
    bestScore = rec && rec.score ? rec.score : 0;
  }

  function rememberResult(cleared, starN, perfect, nohit) {
    if (botMode || nosave) return;
    try {
      var k = String(levelId);
      if (!saveData.levels[k]) saveData.levels[k] = { stars: 0, score: 0, perfect: false, nohit: false };
      var rec = saveData.levels[k];
      if (score > rec.score) rec.score = score;
      if (cleared && starN > rec.stars) rec.stars = starN;
      if (perfect) rec.perfect = true;
      if (nohit) rec.nohit = true;
      localStorage.setItem('lifeline.save', JSON.stringify(saveData));
    } catch (err) {}
  }

  function resetSave() {
    saveData = emptySave();
    bestScore = 0;
    try { localStorage.removeItem('lifeline.save'); } catch (err) {}
  }

  function peekSave() {
    try { return JSON.parse(JSON.stringify(saveData)); }
    catch (err) { return emptySave(); }
  }

  function makeHuman(id) {
    return {
      id: id,
      state: 'pending',
      x: 0,
      y: 0,
      prevY: 0,
      color: HUMAN_COLORS[id % HUMAN_COLORS.length],
      releaseY: 0,
      band: 0,
      baseX: 0,
      drift: 0,
      age: 0,
      phase: (id + 1) * 0.9
    };
  }

  function buildSchedule() {
    humans = [];
    schedule = [];
    if (!levelDef || !levelDef.waves) return;
    var w, i, hid = 0;
    for (w = 0; w < levelDef.waves.length; w++) {
      var src = levelDef.waves[w];
      var items = [];
      var ships = src.ships || [];
      for (i = 0; i < ships.length; i++) {
        var s = ships[i];
        var jitter = (rnd() - 0.5) * (RULES.jitter * 2);
        var kind = s.kind || 'carrier';
        var when = Math.max(0.05, s.t + jitter);
        if (wideLayout) when *= 1.25;
        var item = {
          t: when,
          kind: kind,
          dir: s.dir === 'R' ? -1 : 1,
          lane: s.lane,
          speed: s.speed,
          grab: !!s.grab,
          side: s.side || s.dir || 'L',
          hp: s.hp || 1,
          shape: s.shape || '',
          count: s.count || 0,
          dives: s.dives || 0,
          spawned: false,
          warned: false,
          humanId: -1
        };
        if (kind === 'carrier') {
          item.humanId = hid;
          humans.push(makeHuman(hid));
          hid += 1;
        }
        items.push(item);
      }
      schedule.push({ name: src.name, items: items });
    }
  }

  function flyVector(dir, speed) {
    var span = W + marginPx() * 2;
    var drop = descendPx();
    var dist = Math.hypot(span, drop) || 1;
    return { vx: dir * speed * span / dist, vy: speed * drop / dist };
  }

  function noteSpeed(a) {
    var sp = Math.hypot(a.vx || 0, a.vy || 0);
    a.speed = sp;
    if (a.carrying) {
      if (sp > maxCarrySeen) maxCarrySeen = sp;
      if (sp > RULES.maxCarry + 0.05 && speedBad.length < 6) speedBad.push('carry ' + sp.toFixed(2));
    } else {
      otherSeen += 1;
      if (sp < minOtherSeen) minOtherSeen = sp;
      var floor = (wideLayout && a.paced) ? 15 : RULES.minOther;
      if (sp < floor - 0.05 && speedBad.length < 6) speedBad.push('other ' + sp.toFixed(2));
    }
  }

  function launchCarrierAt(h, x, y, dir, speed, hp) {
    var vel = flyVector(dir, speed);
    h.state = 'carried';
    h.x = x;
    h.y = y + HANG;
    h.prevY = h.y;
    var a = {
      kind: 'hook',
      role: 'carrier',
      levelShip: true,
      x: x,
      y: y,
      vx: vel.vx,
      vy: vel.vy,
      speed: Math.hypot(vel.vx, vel.vy),
      hp: hp || 1,
      maxHp: hp || 1,
      carrying: h,
      dangerous: false,
      dead: false,
      grab: false,
      fromSnatch: false,
      snatchAge: 0,
      age: 0,
      serial: spawnSerial,
      drawKind: 'hook'
    };
    spawnSerial += 1;
    aliens.push(a);
    noteSpeed(a);
    return a;
  }

  function launchCarrier(item) {
    var h = humans[item.humanId];
    if (!h || h.state === 'saved' || h.state === 'lost') return;
    var dir = item.dir;
    var x = dir > 0 ? -marginPx() : W + marginPx();
    var speed = item.speed || 50;
    launchCarrierAt(h, x, skyY(item.lane), dir, speed, item.hp || 1);
  }

  function nearestChute(x, y) {
    var best = null;
    var bestD = 1e9;
    var i;
    for (i = 0; i < humans.length; i++) {
      var h = humans[i];
      if (h.state !== 'chute') continue;
      var d = Math.hypot(h.x - x, h.y - y);
      if (d < bestD) { bestD = d; best = h; }
    }
    return best;
  }

  function chuteAt(h, t) {
    var y = h.y;
    var base = h.baseX;
    var age = h.age;
    var phase = h.phase;
    var fall = fallSpeed();
    var left = t > 0 ? t : 0;
    var step = 0.05;
    while (left > 0.0001) {
      var d = left > step ? step : left;
      var ramp = age >= 0.3 ? 1 : age / 0.3;
      var vy = fall * (0.2 + 0.8 * ramp);
      y += vy * d;
      base += h.drift * d;
      age += d;
      phase += 1.7 * d;
      left -= d;
    }
    return { x: base + Math.sin(phase) * swayAmp(), y: y };
  }

  function aimAtHuman(ox, oy, speed, h) {
    var t = 0.45;
    var i;
    for (i = 0; i < 5; i++) {
      var p = chuteAt(h, t);
      t = Math.hypot(p.x - ox, p.y - oy) / speed;
      if (t < 0.05) t = 0.05;
      if (t > 3) t = 3;
    }
    return chuteAt(h, t);
  }

  function launchDart(item) {
    var fromLeft = item.side !== 'R';
    var ox = fromLeft ? -16 : W + 16;
    var oy = skyY(item.lane || 120);
    var aimX = shipX;
    var aimY = SHIP_Y;
    if (item.grab) {
      var h = nearestChute(ox, oy);
      if (h) {
        var p = aimAtHuman(ox, oy, dartSpeed(), h);
        aimX = p.x;
        aimY = p.y;
      }
    }
    var dx = aimX - ox;
    var dy = aimY - oy;
    var len = Math.hypot(dx, dy) || 1;
    var sp = (item.speed || dartSpeed()) * levelScaleY;
    var a = {
      kind: 'dart',
      role: 'dart',
      levelShip: true,
      x: ox,
      y: oy,
      vx: dx / len * sp,
      vy: dy / len * sp,
      speed: sp,
      hp: 1,
      maxHp: 1,
      carrying: null,
      dangerous: true,
      dead: false,
      grab: !!item.grab,
      fromSnatch: false,
      snatchAge: 0,
      age: 0,
      serial: spawnSerial,
      drawKind: 'dart'
    };
    spawnSerial += 1;
    a.speed = Math.hypot(a.vx, a.vy);
    aliens.push(a);
    noteSpeed(a);
    return a;
  }

  function releaseChute(h, x, y, dir) {
    var center = W / 2;
    var away;
    if (Math.abs(x - center) < 10) away = rnd() < 0.5 ? -1 : 1;
    else away = x > center ? -1 : 1;
    // 10 to 80 degrees above the horizontal. Near the middle the angle is
    // weighted flat, so a straight-up net misses unless it was aimed ahead
    // of the drift. Farther out it is weighted steep, so the astronaut
    // climbs instead of riding into the middle.
    var u = rnd();
    var near = Math.abs(x - center) < 90;
    var shaped = near ? (u * u * u) : (1 - (1 - u) * (1 - u));
    var ang = (wideLayout ? 40 + shaped * 40 : 10 + shaped * 70) * Math.PI / 180;
    var sp = lv('drift', 64);
    h.state = 'chute';
    h.x = x;
    h.y = y;
    h.prevY = y;
    h.baseX = x;
    h.releaseY = y;
    h.releaseX = x;
    h.vx = Math.cos(ang) * away * sp;
    h.vy = -Math.sin(ang) * sp;
    h.spin = (rnd() < 0.5 ? -1 : 1) * (1.1 + rnd() * 1.2);
    h.driftDist = 0;
    h.age = 0;
    h.band = 1;
    if (dir) { /* direction is chosen from the release point, not the carrier heading */ }
  }

  function saveHuman(h) {
    if (!h || h.state === 'saved' || h.state === 'lost') return;
    h.state = 'saved';
    if (h.driftDist >= 170) h.band = 3;
    else if (h.driftDist >= 110) h.band = 2;
    else h.band = 1;
    var pts = h.band >= 3 ? RULES.saveTop : h.band === 2 ? RULES.saveMid : RULES.saveLow;
    savedN += 1;
    savePoints += pts;
    score += pts;
    floaters.push({
      x: shipX,
      y: SHIP_TOP - 8,
      text: '+' + pts,
      life: 0.75,
      max: 0.75,
      color: pts >= RULES.saveTop ? '#ff2d95' : pts >= RULES.saveMid ? '#2ef5e6' : '#c6ff3a'
    });
    if (!gotNice) {
      gotNice = true;
      niceT = 1.2;
    }
    sndCatch(pts >= RULES.saveTop ? 3 : pts >= RULES.saveMid ? 2 : 1);
  }

  function loseHuman(h, how) {
    if (!h || h.state === 'saved' || h.state === 'lost' || h.state === 'pending') return;
    h.state = 'lost';
    if (how === true) how = 'ground';
    h.why = how || 'exit';
    lostN += 1;
    if (!lostHow[h.why]) lostHow[h.why] = 0;
    lostHow[h.why] += 1;
    var i;
    for (i = 0; i < aliens.length; i++) {
      if (aliens[i].carrying === h) aliens[i].carrying = null;
    }
    if (h.why === 'ground') burst(h.x, GROUND - 2, PALETTE.splat, 4, false, false, 0, true);
    sndThud();
  }

  function damageLevelShip(a) {
    if (!a || a.dead) return;
    a.hp -= 1;
    if (a.hp > 0) {
      a.cracked = true;
      spark(a.x, a.y, a.drawKind || a.kind);
      return;
    }
    killLevelShip(a);
  }

  function killLevelShip(a) {
    if (!a || a.dead) return;
    a.dead = true;
    kills += 1;
    killPoints += RULES.kill;
    score += RULES.kill;
    if (a.carrying) {
      var h = a.carrying;
      var dir = a.vx >= 0 ? 1 : -1;
      a.carrying = null;
      releaseChute(h, a.x, a.y + HANG, dir);
    }
    if (a.kind === 'shard' || a.drawKind === 'shard') {
      if (originOnScreen(a.x, a.y)) {
        var fx = Math.max(8, Math.min(W - 8, a.x));
        var fy = Math.max(8, Math.min(GROUND - 8, a.y));
        var leftBit = paceDown(fx - 6, fy, -180, 140 * levelScaleY);
        var rightBit = paceDown(fx + 6, fy, 180, 110 * levelScaleY);
        fragments.push({ x: fx - 6, y: fy, vx: leftBit.vx, vy: leftBit.vy, w: 10, h: 10, gone: false });
        fragments.push({ x: fx + 6, y: fy, vx: rightBit.vx, vy: rightBit.vy, w: 10, h: 10, gone: false });
      } else offscreenShots += 1;
    }
    firework(a.x, a.y, a.drawKind || a.kind || 'hook');
  }

  function becomeSnatcher(a, h) {
    h.state = 'carried';
    h.x = a.x;
    h.y = a.y + HANG;
    h.prevY = h.y;
    a.carrying = h;
    a.dangerous = false;
    a.role = 'carrier';
    a.fromSnatch = true;
    a.snatchAge = 0;
    var dir = a.x < W / 2 ? -1 : 1;
    var mag = RULES.snatchSpeed;
    var ang = 0.26;
    a.vx = dir * Math.cos(ang) * mag;
    a.vy = -Math.sin(ang) * mag;
    a.speed = Math.hypot(a.vx, a.vy);
    airGrabs += 1;
  }

  function trySnatch(a) {
    if (!a.grab || !a.dangerous || a.carrying) return false;
    var best = null;
    var bestD = RULES.grabRadius;
    var i;
    for (i = 0; i < humans.length; i++) {
      var h = humans[i];
      if (h.state !== 'chute') continue;
      var d = Math.hypot(a.x - h.x, a.y - h.y);
      if (d <= bestD) { bestD = d; best = h; }
    }
    if (!best) return false;
    becomeSnatcher(a, best);
    return true;
  }

  function stepLevelCarrier(a, dt) {
    a.age += dt;
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    if (a.carrying) {
      a.carrying.x = a.x;
      a.carrying.y = a.y + HANG;
      a.carrying.prevY = a.carrying.y;
    }
    if (a.fromSnatch) {
      a.snatchAge += dt;
      if (a.snatchAge >= RULES.snatchTime || a.x < -marginPx() || a.x > W + marginPx() || a.y < -40) {
        if (a.carrying) loseHuman(a.carrying, false);
        a.carrying = null;
        a.dead = true;
      }
      return;
    }
    var m = marginPx();
    if ((a.vx > 0 && a.x > W + m) || (a.vx < 0 && a.x < -m)) {
      if (a.carrying) loseHuman(a.carrying, false);
      a.carrying = null;
      a.dead = true;
    }
  }

  function stepLevelDart(a, dt) {
    a.age += dt;
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    if (!a.paced && shipInside(a)) {
      a.paced = true;
      var paced = paceDown(a.x, a.y, a.vx, a.vy);
      a.vx = paced.vx;
      a.vy = paced.vy;
      a.speed = Math.hypot(a.vx, a.vy);
    }
    if (a.grab && shipInside(a) && trySnatch(a)) return;
    var dartBody = bodyOf(a);
    if (!a.grab && a.dangerous && shipInside(a) && hitsPlayer(a.x, a.y, dartBody.w, dartBody.h)) {
      hurtShipLevel(false, 'dart');
      a.dead = true;
      return;
    }
    if (a.y > H + 40 || a.x < -80 || a.x > W + 80 || a.age > 8) a.dead = true;
  }

  function skyY(y) {
    var lo = CEILING + 24;
    var hi = SHIP_TOP - 150;
    if (wideLayout) {
      lo = CEILING + 16;
      hi = Math.max(lo + 36, SHIP_TOP - 80);
      var t = (y - 60) / 200;
      if (t < 0) t = 0;
      if (t > 1) t = 1;
      return lo + t * (hi - lo);
    }
    if (hi < lo + 16) hi = lo + 16;
    if (y < lo) return lo;
    if (y > hi) return hi;
    return y;
  }

  function seeTime(x, y, vx, vy) {
    var dy = SHIP_Y - y;
    if (vy > 8 && dy > 0) return dy / vy;
    var spd = Math.hypot(vx, vy) || 1;
    return Math.hypot(shipX - x, dy) / spd;
  }

  function paceDown(x, y, vx, vy) {
    var dt = seeTime(x, y, vx, vy);
    var least = 2.2;
    if (wideLayout && dt < least) {
      var scale = dt / least;
      if (scale < 0.05) scale = 0.05;
      vx *= scale;
      vy *= scale;
      dt = least;
    }
    if (wideLayout && dt < minShotSee) minShotSee = dt;
    return { vx: vx, vy: vy };
  }

  function shipInside(a) {
    var b = bodyOf(a);
    var top = a.y - b.h / 2;
    var bot = a.y + b.h / 2;
    var left = a.x - b.w / 2;
    var right = a.x + b.w / 2;
    return left >= 0 && right <= W && top >= 0 && bot <= GROUND;
  }

  function originOnScreen(x, y) {
    return x >= -0.5 && x <= W + 0.5 && y >= -0.5 && y <= GROUND + 0.5;
  }

  function fireEnemy(x, y, vx, vy) {
    if (!originOnScreen(x, y)) { offscreenShots += 1; return; }
    var p = paceDown(x, y, vx, vy);
    var s = artScale();
    enemyShots.push({ x: x, y: y, vx: p.vx, vy: p.vy, w: 8 * s, h: 8 * s });
  }

  function dropBomb(x, y, vy, w, h) {
    if (!originOnScreen(x, y)) { offscreenShots += 1; return; }
    var p = paceDown(x, y, 0, vy);
    var bs = artScale();
    bombs.push({ x: x, y: y, prevY: y, w: w * bs, h: h * bs, vy: p.vy, gone: false });
  }

  function stepLevelCombat(a, dt) {
    a.age += dt;
    if (a.kind === 'dart') {
      stepLevelDart(a, dt);
      return;
    }
    a.x += a.vx * dt;
    if (a.kind === 'shard') a.y += Math.sin(a.age * 2.2) * 18 * dt;
    if (!wideLayout && (a.kind === 'gunner' || a.kind === 'rain' || a.kind === 'shell') && shipInside(a)) {
      if (a.x < 36 && a.vx < 0) { a.x = 36; a.vx = Math.abs(a.vx); }
      if (a.x > W - 36 && a.vx > 0) { a.x = W - 36; a.vx = -Math.abs(a.vx); }
    }
    a.shotCd = (a.shotCd || 0) - dt;
    var cd = wideLayout ? 3 : 1;
    if (a.kind === 'gunner' && a.shotCd <= 0 && shipInside(a)) {
      a.shotCd = 2.4 * cd;
      var dx = shipX - a.x;
      var dy = SHIP_Y - a.y;
      var len = Math.hypot(dx, dy) || 1;
      fireEnemy(a.x, a.y + 8, dx / len * 140 * levelScaleY, dy / len * 140 * levelScaleY);
    } else if (a.kind === 'shell' && a.shotCd <= 0 && shipInside(a)) {
      a.shotCd = 2.8 * cd;
      dropBomb(a.x, a.y + 14, 190 * levelScaleY, 14, 16);
    } else if (a.kind === 'rain' && a.shotCd <= 0 && shipInside(a)) {
      a.shotCd = 1.55 * cd;
      dropBomb(shipX, a.y + 12, 280 * levelScaleY, 12, 14);
    } else if (a.kind === 'strafer' && !a.spread && a.age > 0.35 && shipInside(a)) {
      a.spread = 1;
      fireEnemy(a.x, a.y + 6, -40, 240 * levelScaleY);
      fireEnemy(a.x, a.y + 6, 0, 260 * levelScaleY);
      fireEnemy(a.x, a.y + 6, 40, 240 * levelScaleY);
    }
    var body = bodyOf(a);
    if (a.dangerous && shipInside(a) && hitsPlayer(a.x, a.y, body.w, body.h)) hurtShipLevel(false, a.kind);
    var life = a.life || 10;
    var off = a.x < -40 || a.x > W + 40 || a.y > H + 30 || a.age > life;
    if (a.kind === 'strafer' && (a.x < -30 || a.x > W + 30)) off = true;
    if (off) a.dead = true;
  }

  function stepLevelAliens(dt) {
    stepFormations(dt);
    var i;
    for (i = 0; i < aliens.length; i++) {
      var a = aliens[i];
      if (a.dead || !a.levelShip) continue;
      if (a.kind === 'fighter') stepFighter(a, dt);
      else if (a.role === 'carrier' || a.carrying) stepLevelCarrier(a, dt);
      else if (a.kind === 'dart') stepLevelDart(a, dt);
      else stepLevelCombat(a, dt);
      if (!a.dead) {
        noteSpeed(a);
        if (!a.sawField && a.x >= 0 && a.x <= W && a.y >= 0 && a.y <= GROUND) {
          a.sawField = true;
          enteredN += 1;
        }
      }
      if (ended) return;
    }
  }

  function stepEnemyShots(dt) {
    var i;
    for (i = enemyShots.length - 1; i >= 0; i--) {
      var s = enemyShots[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (hitsPlayer(s.x, s.y, s.w, s.h)) {
        hurtShipLevel(false, 'shot');
        enemyShots.splice(i, 1);
        if (ended) return;
        continue;
      }
      if (s.y > H + 20 || s.y < -20 || s.x < -20 || s.x > W + 20) enemyShots.splice(i, 1);
    }
  }

  function stepLevelHazards(dt) {
    var i;
    for (i = bombs.length - 1; i >= 0; i--) {
      var b = bombs[i];
      b.prevY = b.y;
      b.y += b.vy * dt;
      if (hitsPlayer(b.x, b.y, b.w, b.h) || (b.prevY < SHIP_Y && b.y >= SHIP_Y && Math.abs(b.x - shipX) * 2 < (b.w + 26))) {
        hurtShipLevel(false, 'bomb');
        bombs.splice(i, 1);
        if (ended) return;
        continue;
      }
      if (b.y > GROUND) bombs.splice(i, 1);
    }
    for (i = fragments.length - 1; i >= 0; i--) {
      var f = fragments[i];
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vy += (wideLayout ? 25 : 90) * dt;
      if (hitsPlayer(f.x, f.y, f.w, f.h)) {
        hurtShipLevel(false, 'fragment');
        fragments.splice(i, 1);
        if (ended) return;
        continue;
      }
      if (f.y > H + 20 || f.x < -40 || f.x > W + 40) fragments.splice(i, 1);
    }
  }

  function fireNet() {
    if (netLine || phase !== 'play' || ended || gameMode === 'classic') return false;
    netLine = { x: shipX, y: SHIP_TOP, vy: -(lv('netSpeed', 560)), caught: null };
    netFromSide = armBarrel();
    return true;
  }

  function stepNet(dt) {
    if (!netLine) return;
    var reel = lv('netReel', 720);
    var radius = lv('netRadius', 18);
    if (netLine.caught) {
      var h = netLine.caught;
      if (!h || h.state === 'saved' || h.state === 'lost') { netLine = null; return; }
      var dx = shipX - h.x;
      var dy = (SHIP_TOP - 6) - h.y;
      var dist = Math.hypot(dx, dy) || 1;
      var step = reel * dt;
      if (dist <= step + 10) {
        saveHuman(h);
        netLine = null;
        return;
      }
      h.x += dx / dist * step;
      h.y += dy / dist * step;
      h.prevY = h.y;
      netLine.x = h.x;
      netLine.y = h.y - 12;
      return;
    }
    netLine.y += netLine.vy * dt;
    if (netLine.vy < 0) {
      var i;
      for (i = 0; i < humans.length; i++) {
        var hum = humans[i];
        if (hum.state !== 'chute') continue;
        if (Math.hypot(hum.x - netLine.x, hum.y - netLine.y) <= radius) {
          hum.state = 'reeled';
          netLine.caught = hum;
          return;
        }
      }
      if (netLine.y <= CEILING) netLine.vy = reel;
    } else {
      var pull = (shipX - netLine.x);
      var px = reel * 0.65 * dt;
      if (Math.abs(pull) <= px) netLine.x = shipX;
      else netLine.x += pull > 0 ? px : -px;
      if (netLine.y >= SHIP_TOP - 2) netLine = null;
    }
  }

  function collideLevel() {
    var i, j;
    for (i = shots.length - 1; i >= 0; i--) {
      var s = shots[i];
      var hit = false;
      for (j = 0; j < aliens.length; j++) {
        var a = aliens[j];
        if (a.dead || !a.levelShip || !shipInside(a)) continue;
        var b = bodyOf(a);
        var x0 = (typeof s.prevX === 'number') ? s.prevX : s.x;
        var xMin = Math.min(x0, s.x) - s.w / 2;
        var xMax = Math.max(x0, s.x) + s.w / 2;
        if (xMax < a.x - b.w / 2 || xMin > a.x + b.w / 2) continue;
        var top = Math.min(s.prevY, s.y);
        var bot = Math.max(s.prevY, s.y) + s.h;
        var aTop = a.y - b.h / 2;
        var aBot = a.y + b.h / 2;
        if (bot >= aTop && top <= aBot) {
          damageLevelShip(a);
          hit = true;
          break;
        }
      }
      if (hit) shots.splice(i, 1);
    }
  }

  function stepChutes(dt) {
    var i;
    for (i = 0; i < humans.length; i++) {
      if (ended) return;
      var h = humans[i];
      if (h.state !== 'chute') continue;
      h.age += dt;
      h.prevY = h.y;
      h.x += (h.vx || 0) * dt;
      h.y += (h.vy || 0) * dt;
      if (h.vy > 0) h.vy = 0;
      h.phase = (h.phase || 0) + (h.spin || 1) * dt;
      if (h.y <= CEILING) {
        h.y = CEILING;
        if (h.vy < 0) h.vy = 0;
      }
      h.driftDist = (h.driftDist || 0) + Math.hypot(h.vx || 0, h.vy || 0) * dt;
      if (h.x < -RULES.edge || h.x > W + RULES.edge) {
        loseHuman(h, 'edge');
      }
    }
  }

  var formGroups = [];

  function launchFormation(item) {
    var shape = formationByName(item.shape);
    var fromLeft = item.side !== 'R';
    var dir = fromLeft ? 1 : -1;
    var n = item.count || 3;
    var slots = n >= 4 ? shape.slots4 : shape.slots3;
    if (n > slots.length) n = slots.length;
    if (n < 1) n = 1;
    var group = {
      phase: 'in',
      t: 0,
      dir: dir,
      speed: item.speed || 76,
      x: fromLeft ? -70 : W + 70,
      y: skyY(item.lane || 120),
      holdX: fromLeft ? W * 0.46 : W * 0.54,
      dives: item.dives || 2,
      told: false
    };
    formGroups.push(group);
    var i;
    for (i = 0; i < n; i++) {
      var slot = slots[i];
      var a = {
        kind: 'fighter',
        role: 'fighter',
        levelShip: true,
        form: group,
        ox: slot[0],
        oy: slot[1],
        diver: false,
        x: group.x + slot[0],
        y: group.y + slot[1],
        vx: dir * group.speed,
        vy: 0,
        speed: group.speed,
        hp: 1,
        maxHp: 1,
        carrying: null,
        dangerous: false,
        dead: false,
        grab: false,
        fromSnatch: false,
        snatchAge: 0,
        age: 0,
        serial: spawnSerial,
        drawKind: 'fighter',
        paced: true,
        shotCd: 0.4
      };
      spawnSerial += 1;
      aliens.push(a);
      noteSpeed(a);
    }
    launchedN += n - 1;
  }

  function stepFormGroup(g, dt) {
    var wobble = 0;
    if (g.phase === 'in') {
      g.x += g.dir * g.speed * dt;
      var arrived = g.dir > 0 ? g.x >= g.holdX : g.x <= g.holdX;
      if (arrived) { g.x = g.holdX; g.phase = 'hold'; g.t = 0; }
    } else if (g.phase === 'hold') {
      g.t += dt;
      if (g.t >= 0.55) { g.phase = 'tell'; g.t = 0; markDivers(g); }
    } else if (g.phase === 'tell') {
      g.t += dt;
      wobble = Math.sin(g.t * 40) * 3;
      if (g.t >= 0.4) { g.phase = 'go'; g.t = 0; g.told = true; }
    } else {
      g.x += g.dir * g.speed * dt;
    }
    g.wobble = wobble;
  }

  function markDivers(g) {
    var picked = 0;
    var i;
    for (i = 0; i < aliens.length && picked < g.dives; i++) {
      if (aliens[i].form === g && !aliens[i].dead) {
        aliens[i].diver = true;
        picked += 1;
      }
    }
  }

  function stepFighter(a, dt) {
    var g = a.form;
    if (!g) { a.dead = true; return; }
    a.age += dt;
    if (!a.diving) {
      a.x = g.x + a.ox;
      a.y = g.y + a.oy + (a.diver ? (g.wobble || 0) : 0);
      a.vx = g.dir * g.speed;
      a.vy = 0;
      if (a.diver && g.phase === 'go') {
        var dx = shipX - a.x;
        var dy = (SHIP_Y - 30) - a.y;
        var len = Math.hypot(dx, dy) || 1;
        var sp = wideLayout ? 110 : 150;
        a.vx = dx / len * sp;
        a.vy = dy / len * sp;
        a.diving = true;
        a.dangerous = true;
        a.shotCd = 0.2;
      }
      if (!a.diving && g.phase === 'go' && (a.x < -90 || a.x > W + 90)) a.dead = true;
      return;
    }
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.shotCd -= dt;
    if (!a.fired && a.shotCd <= 0 && a.y < SHIP_Y - 50) {
      a.fired = true;
      var sdx = shipX - a.x;
      var sdy = SHIP_Y - a.y;
      var sl = Math.hypot(sdx, sdy) || 1;
      fireEnemy(a.x, a.y + 6, sdx / sl * 55, sdy / sl * 55);
    }
    var body = bodyOf(a);
    if (a.dangerous && shipInside(a) && hitsPlayer(a.x, a.y, body.w, body.h)) {
      hurtShipLevel(false, 'fighter');
      a.dead = true;
      return;
    }
    if (a.y > H + 30 || a.x < -80 || a.x > W + 80 || a.age > 16) a.dead = true;
  }

  function stepFormations(dt) {
    var i;
    for (i = 0; i < formGroups.length; i++) stepFormGroup(formGroups[i], dt);
  }

  function spawnDue(dt) {
    var wave = schedule[waveIndex];
    if (!wave || freeze) return;
    var i;
    for (i = 0; i < wave.items.length; i++) {
      var item = wave.items[i];
      if (item.spawned || waveTime + 1e-9 < item.t) continue;
      item.spawned = true;
      launchedN += 1;
      if (item.kind === 'carrier') launchCarrier(item);
      else if (item.kind === 'form') launchFormation(item);
      else if (item.kind === 'dart') launchDart(item);
      else launchCombatShip(item);
    }
  }

  function launchCombatShip(item) {
    var fromLeft = item.side !== 'R' && item.dir !== -1;
    if (item.side === 'R' || item.dir === 'R') fromLeft = false;
    var speed = (item.speed || 140) * levelScaleX;
    var a = {
      kind: item.kind,
      role: item.kind,
      levelShip: true,
      x: fromLeft ? -24 : W + 24,
      y: skyY(item.lane || 120),
      vx: (fromLeft ? 1 : -1) * speed,
      vy: 0,
      speed: speed,
      hp: item.hp || (item.kind === 'shell' || item.kind === 'rain' || item.kind === 'gunner' ? 2 : 1),
      maxHp: item.hp || (item.kind === 'shell' || item.kind === 'rain' || item.kind === 'gunner' ? 2 : 1),
      carrying: null,
      dangerous: true,
      dead: false,
      grab: false,
      fromSnatch: false,
      snatchAge: 0,
      age: 0,
      serial: spawnSerial,
      drawKind: item.kind,
      shotCd: 0.6 + (item.t % 0.4),
      life: item.kind === 'shell' ? 12 : item.kind === 'gunner' ? 11 : item.kind === 'rain' ? 10 : 9,
      spread: 0
    };
    a.maxHp = a.hp;
    spawnSerial += 1;
    aliens.push(a);
    noteSpeed(a);
    return a;
  }

  function waveReady() {
    var wave = schedule[waveIndex];
    if (!wave) return false;
    var i;
    for (i = 0; i < wave.items.length; i++) if (!wave.items[i].spawned) return false;
    if (warnings.length) return false;
    for (i = 0; i < aliens.length; i++) {
      if (!aliens[i].dead && aliens[i].levelShip) return false;
    }
    for (i = 0; i < humans.length; i++) {
      var st = humans[i].state;
      if (st === 'chute' || st === 'carried' || st === 'reeled') return false;
    }
    return true;
  }

  function onWaveCleared() {
    if (ended || subphase !== 'wave') return;
    if (waveIndex === 0) wave1ClearAt = time;
    bannerMain = '';
    if (waveIndex >= schedule.length - 1) {
      subphase = 'clearbeat';
      clearBeatT = 0.8;
      return;
    }
    waveIndex += 1;
    waveTime = 0;
  }

  function runBackstop() {
    if (ended) return;
    backstopUsed = true;
    var i;
    for (i = 0; i < aliens.length; i++) {
      if (aliens[i].carrying) loseHuman(aliens[i].carrying, false);
      aliens[i].carrying = null;
      aliens[i].dead = true;
    }
    aliens.length = 0;
    warnings.length = 0;
    enemyShots = [];
    netLine = null;
    for (i = 0; i < humans.length; i++) {
      var st = humans[i].state;
      if (st === 'chute' || st === 'carried' || st === 'reeled') loseHuman(humans[i], true);
    }
    if (integrity <= 0) endLevel('ship');
    else endLevel('clear');
  }

  function logLevelBot(cleared) {
    if (!botMode) return;
    var down = (!cleared && hitLog && hitLog.length) ? hitLog[hitLog.length - 1] : '';
    var line = 'bot=' + botMode +
      ' level=' + levelId +
      ' result=' + (cleared ? 'win' : 'lose') +
      ' cause=' + (cleared ? 'level-clear' : 'ship-down') +
      (down ? ' down=' + down : '') +
      ' time=' + time.toFixed(1) +
      ' score=' + score +
      ' stars=' + stars +
      ' saved=' + savedN +
      ' lost=' + lostN +
      ' kills=' + kills +
      ' hits=' + hits +
      ' perfect=' + (perfectBonus ? 1 : 0) +
      ' nohit=' + (nohitBonus ? 1 : 0);
    console.log(line);
    botEl.textContent = line;
  }

  function showWrap(cleared) {
    overlayEl.hidden = false;
    hintEl.hidden = true;
    hintEl.classList.add('gone');
    if (levelListEl) levelListEl.hidden = true;
    titleEl.className = 'compact';
    line1El.className = '';
    statsEl.className = cleared ? 'dense' : '';
    actionBtn.hidden = false;
    if (levelsBtn) levelsBtn.hidden = false;
    if (!cleared) {
      phase = 'down';
      titleEl.textContent = 'Ship down!';
      line1El.textContent = 'Wave ' + (waveIndex + 1) + ' of ' + (schedule.length || 1);
      line2El.textContent = 'Score ' + score;
      statsEl.textContent = '';
      actionBtn.textContent = 'Try again';
      if (nextBtn) nextBtn.hidden = true;
      sndOver();
      return;
    }
    phase = 'wrap';
    var survived = stars === 0;
    titleEl.textContent = survived ? 'Night survived' : 'Night clear!';
    line1El.className = 'stars';
    line1El.textContent = starGlyph(stars);
    line2El.textContent = '';
    var lines = [
      'Humans saved ' + savedN + ' of ' + levelDef.humans,
      'Ships destroyed ' + kills,
      'Perfect Rescue ' + (perfectBonus ? 'yes +' + perfectBonus : 'missed'),
      'No-Hit ' + (nohitBonus ? 'yes +' + nohitBonus : 'missed'),
      'Score ' + score,
      'Best score ' + bestScore
    ];
    if (newBest) lines.push('New best!');
    statsEl.textContent = lines.join('\n');
    actionBtn.textContent = 'Play again';
    if (nextBtn) {
      nextBtn.hidden = false;
      nextBtn.disabled = true;
      nextBtn.textContent = 'Next night\nComing soon';
      nextBtn.setAttribute('data-unlocked', stars >= 1 ? '1' : '0');
    }
    sndWin();
  }

  function endLevel(kind) {
    if (ended) return;
    ended = true;
    var cleared = kind === 'clear' && integrity > 0;
    var total = levelDef && levelDef.humans ? levelDef.humans : humans.length;
    stars = starCount(savedN, total, cleared);
    perfectBonus = 0;
    nohitBonus = 0;
    var perfect = cleared && savedN === total && lostN === 0;
    var nohit = cleared && hits === 0;
    if (perfect) {
      perfectBonus = RULES.perfect;
      score += perfectBonus;
    }
    if (nohit) {
      nohitBonus = RULES.noHit;
      score += nohitBonus;
    }
    var prev = 0;
    var prevRec = saveData.levels[String(levelId)];
    if (prevRec && typeof prevRec.score === 'number') prev = prevRec.score;
    newBest = score > prev;
    if (score > bestScore) bestScore = score;
    rememberResult(cleared, stars, perfect, nohit);
    warnings.length = 0;
    shots.length = 0;
    aliens.length = 0;
    bombs.length = 0;
    fragments.length = 0;
    bannerMain = '';
    showWrap(cleared);
    logLevelBot(cleared);
    syncHud();
  }

  function hurtShipLevel(force, why) {
    if (ended || phase !== 'play') return;
    if (!force) {
      if (invuln > 0) return;
      if (subphase !== 'wave') return;
    }
    if (!hitLog) hitLog = [];
    hitLog.push(why || (force ? 'test' : 'hit'));
    hits += 1;
    integrity -= 1;
    invuln = 0.8;
    spark(shipX, SHIP_Y, 'hit');
    sndHit();
    if (integrity <= 0) endLevel('ship');
  }

  function buildDots() {
    if (!humansEl) return;
    humansEl.innerHTML = '';
    var i;
    for (i = 0; i < humans.length; i++) {
      var d = document.createElement('span');
      d.className = 'dot';
      humansEl.appendChild(d);
    }
  }

  function resetLevelRound() {
    if (!levelDef || !levelDef.waves) return;
    roundIndex += 1;
    ended = false;
    time = 0;
    score = 0;
    savedN = 0;
    lostN = 0;
    kills = 0;
    hits = 0;
    savePoints = 0;
    killPoints = 0;
    perfectBonus = 0;
    nohitBonus = 0;
    stars = 0;
    integrity = 3;
    invuln = 0;
    shipX = W / 2;
    fixedDir = 1;
    fireCd = 0.25;
    shakeT = 0;
    shakeMag = 0;
    waveIndex = 0;
    waveTime = 0;
    subphase = 'arm';
    mechVel = 0;
    breatherT = 0;
    clearBeatT = 0;
    bannerMain = '';
    niceT = 0;
    gotNice = false;
    airGrabs = 0;
    lostHow = { edge: 0, ground: 0, exit: 0 };
    backstopUsed = false;
    wave1ClearAt = null;
    newBest = false;
    speedBad = [];
    maxCarrySeen = 0;
    minOtherSeen = 1e9;
    otherSeen = 0;
    freeze = false;
    sloppyQ = [];
    noiseState = (baseSeed + roundIndex * 17) >>> 0 || 1;
    noiseOff = 0;
    noiseT = 0;
    warnings = [];
    enemyShots = [];
    netLine = null;
    gunSide = 0;
    recoilSide = 0;
    recoilStart = -10;
    netFromSide = 0;
    maxPartSeen = 0;
    offscreenShots = 0;
    minShotSee = 99;
    launchedN = 0;
    enteredN = 0;
    hitLog = [];
    reseed((baseSeed + (roundIndex - 1) * 9973) >>> 0);
    buildSchedule();
    hideHome = rnd() < 0.5 ? minX() : maxX();
    aliens.length = 0;
    formGroups = [];
    fragments.length = 0;
    bombs.length = 0;
    shots.length = 0;
    clearParts();
    floaters.length = 0;
    buildDots();
    phase = 'play';
    paused = false;
    moveHint();
    overlayEl.hidden = true;
    if (levelListEl) levelListEl.hidden = true;
    if (levelsBtn) levelsBtn.hidden = true;
    if (nextBtn) nextBtn.hidden = true;
    hintEl.hidden = false;
    hintEl.classList.remove('gone');
    botEl.textContent = '';
    titleEl.textContent = '';
    titleEl.className = '';
    line1El.textContent = '';
    line1El.className = '';
    line2El.textContent = '';
    statsEl.textContent = '';
    statsEl.className = '';
    syncHud();
  }

  function beginLevel(n) {
    layoutStage();
    var def = null;
    var i;
    for (i = 0; i < LEVELS.length; i++) if (LEVELS[i].id === n) def = LEVELS[i];
    if (!def || def.locked || !def.waves) {
      showLocked(def ? def.id : n);
      return;
    }
    levelId = def.id;
    levelDef = def;
    chosenLevel = def.id;
    applyStoredBest();
    resetLevelRound();
  }

  function renderLevelCards() {
    if (!levelListEl) return;
    levelListEl.innerHTML = '';
    var i;
    for (i = 0; i < LEVELS.length; i++) {
      var def = LEVELS[i];
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'level-card';
      btn.setAttribute('data-level', String(def.id));
      var name = document.createElement('span');
      name.className = 'lc-name';
      name.textContent = def.id + ' ' + def.name;
      var meta = document.createElement('span');
      meta.className = 'lc-meta';
      if (def.locked || !def.waves) {
        btn.disabled = true;
        meta.textContent = 'Coming soon';
      } else {
        btn.className = 'level-card playable';
        var rec = saveData.levels[String(def.id)];
        meta.textContent = rec ? (starGlyph(rec.stars) + '  Best ' + rec.score) : '';
      }
      btn.appendChild(name);
      btn.appendChild(meta);
      levelListEl.appendChild(btn);
    }
  }

  function showSelect() {
    phase = 'select';
    ended = false;
    overlayEl.hidden = false;
    hintEl.hidden = true;
    titleEl.className = '';
    line1El.className = '';
    statsEl.className = '';
    titleEl.textContent = 'Lifeline';
    line1El.textContent = 'Pick a night.';
    line2El.textContent = '';
    statsEl.textContent = '';
    actionBtn.hidden = true;
    if (levelsBtn) levelsBtn.hidden = true;
    if (nextBtn) nextBtn.hidden = true;
    if (bannerEl) bannerEl.hidden = true;
    if (calloutEl) calloutEl.hidden = true;
    renderLevelCards();
    if (levelListEl) levelListEl.hidden = false;
    botEl.textContent = '';
    if (hudEl) hudEl.hidden = true;
    stageEl.setAttribute('data-phase', phase);
  }

  function showLocked(n) {
    phase = 'locked';
    overlayEl.hidden = false;
    hintEl.hidden = true;
    titleEl.className = 'compact';
    line1El.className = '';
    titleEl.textContent = 'Coming soon';
    var def = null;
    var i;
    var id = n || lockedLevel || 2;
    for (i = 0; i < LEVELS.length; i++) if (LEVELS[i].id === id) def = LEVELS[i];
    line1El.textContent = def ? def.name : ('Level ' + id);
    line2El.textContent = 'This night is not built yet.';
    statsEl.textContent = '';
    actionBtn.hidden = false;
    actionBtn.textContent = 'Levels';
    if (levelListEl) levelListEl.hidden = true;
    if (levelsBtn) levelsBtn.hidden = true;
    if (nextBtn) nextBtn.hidden = true;
    if (botMode) {
      var line = 'bot=' + botMode + ' level=' + id + ' result=skip cause=not-built-yet';
      console.log(line);
      botEl.textContent = line;
    }
  }

  function onLevelClick() {
    if (phase === 'title') { showSelect(); return; }
    if (phase === 'locked') { showSelect(); return; }
    if (phase === 'wrap' || phase === 'down') resetLevelRound();
  }

  function bindLevelUi() {
    if (levelsBtn) {
      levelsBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        if (gameMode === 'classic') return;
        ensureAudio();
        showSelect();
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', function (e) { e.stopPropagation(); });
    }
    if (levelListEl) {
      levelListEl.addEventListener('click', function (e) {
        var btn = e.target && e.target.closest ? e.target.closest('button') : null;
        if (!btn || btn.disabled) return;
        var n = parseInt(btn.getAttribute('data-level'), 10);
        if (!n) return;
        ensureAudio();
        beginLevel(n);
      });
    }
  }

  function predictFloatX(h) {
    var speed = lv('netSpeed', 560);
    var gap = SHIP_TOP - h.y;
    var t = gap > 0 ? gap / speed : 0.2;
    return clamp(h.x + (h.vx || 0) * t, minX(), maxX());
  }

  function bestFloat() {
    var best = null;
    var i;
    for (i = 0; i < humans.length; i++) {
      var h = humans[i];
      if (h.state !== 'chute') continue;
      if (!best || h.y > best.y) best = h;
    }
    return best;
  }

  function leadX(a) {
    var shotT = Math.max(0, (SHIP_TOP - a.y) / SHOT_SPEED);
    return clamp(a.x + a.vx * shotT, minX(), maxX());
  }

  function levelChaseX() {
    var chute = bestFloat();
    if (chute) return predictFloatX(chute);
    var best = null;
    var i;
    var bestD = 1e9;
    for (i = 0; i < aliens.length; i++) {
      var a = aliens[i];
      if (a.dead || !a.carrying) continue;
      var d = Math.hypot(a.x - shipX, a.y - SHIP_Y);
      if (d < bestD) { bestD = d; best = a; }
    }
    if (best) return leadX(best);
    return shipX;
  }

  function stallAim() {
    var best = null;
    var bestN = -1;
    var i;
    for (i = 0; i < aliens.length; i++) {
      var a = aliens[i];
      if (a.dead || !a.carrying) continue;
      if ((a.serial || 0) >= bestN) {
        bestN = a.serial || 0;
        best = a;
      }
    }
    if (!best) return shipX;
    return leadX(best);
  }

  function catchImminentLevel() {
    return !!(netLine && netLine.vy < 0);
  }

  function considerNet(slop) {
    if (netLine) return;
    var h = bestFloat();
    if (!h) return;
    var reach = (SHIP_TOP - h.y) / lv('netSpeed', 560);
    if (reach < 0.05 || reach > 1.6) return;
    var aim = h.x + (h.vx || 0) * reach;
    if (Math.abs(shipX - aim) < (slop || 16) && Math.abs(shipX - h.x) < 48) wantNet = true;
  }

  function levelThreatXs() {
    var list = [];
    var i;
    for (i = 0; i < aliens.length; i++) {
      var a = aliens[i];
      if (a.dead || !a.dangerous) continue;
      var dartVy = wideLayout ? 4 : 20;
      var dartFar = wideLayout ? 2.4 : 2;
      if (a.vy < dartVy) continue;
      var t = (SHIP_Y - a.y) / a.vy;
      if (t < 0 || t > dartFar) continue;
      list.push(a.x + a.vx * t);
    }
    for (i = 0; i < bombs.length; i++) {
      if (bombs[i].y < SHIP_Y && SHIP_Y - bombs[i].y < 240) list.push(bombs[i].x);
    }
    for (i = 0; i < fragments.length; i++) {
      var f = fragments[i];
      if (f.y >= SHIP_Y || SHIP_Y - f.y > 220) continue;
      var lead = f.vy > 30 ? (SHIP_Y - f.y) / f.vy : 0.12;
      list.push(f.x + f.vx * Math.max(0, lead));
    }
    for (i = 0; i < enemyShots.length; i++) {
      var s = enemyShots[i];
      if (Math.abs(s.y - SHIP_Y) < 36) {
        list.push(s.x + s.vx * 0.2);
        continue;
      }
      var shotVy = wideLayout ? 4 : 12;
      var shotFar = wideLayout ? 2.4 : 1.6;
      if (s.vy < shotVy) continue;
      var st = (SHIP_Y - s.y) / s.vy;
      if (st < 0 || st > shotFar) continue;
      list.push(s.x + s.vx * st);
    }
    return list;
  }

  function dodgeLevel(anchor) {
    var impacts = levelThreatXs();
    if (!impacts.length) return anchor;
    var wide = wideLayout;
    var pad = wide ? 120 : 58;
    function blocked(x) {
      var n;
      for (n = 0; n < impacts.length; n++) {
        if (Math.abs(x - impacts[n]) < pad) return true;
      }
      return false;
    }
    if (!wide) {
      if (!blocked(shipX) && !blocked(anchor)) return anchor;
      var step;
      for (step = 80; step <= 340; step += 30) {
        var right = clamp((blocked(shipX) ? shipX : anchor) + step, minX(), maxX());
        var left = clamp((blocked(shipX) ? shipX : anchor) - step, minX(), maxX());
        if (!blocked(right)) return right;
        if (!blocked(left)) return left;
      }
      return clamp(shipX < W / 2 ? shipX + 130 : shipX - 130, minX(), maxX());
    }
    function pathClear(from, to) {
      var steps = Math.ceil(Math.abs(to - from) / 36);
      var s;
      for (s = 0; s <= steps; s++) {
        var x = from + (to - from) * (s / Math.max(1, steps));
        if (blocked(x)) return false;
      }
      return true;
    }
    if (!blocked(shipX) && pathClear(shipX, anchor)) return anchor;
    if (!blocked(shipX)) return shipX;
    var dist;
    for (dist = 70; dist <= 420; dist += 28) {
      var goRight = clamp(shipX + dist, minX(), maxX());
      var goLeft = clamp(shipX - dist, minX(), maxX());
      if (!blocked(goRight)) return goRight;
      if (!blocked(goLeft)) return goLeft;
    }
    return clamp(shipX < W / 2 ? shipX + 130 : shipX - 130, minX(), maxX());
  }

  function lagAim(seconds) {
    var now = levelChaseX();
    sloppyQ.push(now);
    var lag = Math.round(seconds / STEP);
    if (sloppyQ.length <= lag) return shipX;
    return sloppyQ.shift();
  }

  function sloppyAim() {
    return lagAim(0.35);
  }

  function noiseStep(dt, span) {
    noiseT -= dt;
    if (noiseT <= 0) {
      noiseT = 0.45;
      noiseState = (Math.imul(noiseState, 1664525) + 1013904223) >>> 0;
      noiseOff = ((noiseState % 4001) / 4000 - 0.5) * span;
    }
    return noiseOff;
  }

  function glideMech(desired, dt) {
    var accel = playerSpeed / MECH_EASE;
    if (accel < 1) accel = 1;
    var dv = desired - mechVel;
    var maxDv = accel * dt;
    if (Math.abs(dv) <= maxDv) mechVel = desired;
    else mechVel += dv > 0 ? maxDv : -maxDv;
    var next = shipX + mechVel * dt;
    if (next <= minX()) {
      shipX = minX();
      if (mechVel < 0) mechVel = 0;
    } else if (next >= maxX()) {
      shipX = maxX();
      if (mechVel > 0) mechVel = 0;
    } else shipX = next;
  }

  function levelControl(dt) {
    var mode = botMode === 'laststand' ? 'hide' : botMode;
    if (mode === 'idle') { botThumb = false; return; }
    botThumb = !!botMode;
    if (mode === 'fixed') {
      shipX += fixedDir * (W / 2.5) * dt;
      if (shipX >= maxX()) {
        shipX = maxX();
        fixedDir = -1;
      } else if (shipX <= minX()) {
        shipX = minX();
        fixedDir = 1;
      }
      return;
    }
    var human = pointerHeld || stickDir || keyLeft || keyRight;
    var moveSpeed = (human ? playerSpeed : MOVE_SPEED) * (netLine ? 0.72 : 1);
    var target = null;
    var nets = mode === 'chase' || mode === 'react' || mode === 'sloppy' || mode === 'lead' || mode === 'noisy' || mode === 'noisy30' || mode === 'lag20' || mode === 'lag30';
    if (mode === 'hide') target = dodgeLevel(hideHome);
    else if (mode === 'stall') target = stallAim();
    else if (mode === 'defend') target = dodgeLevel(stallAim());
    else if (mode === 'camp') target = dodgeLevel(W / 2);
    else if (mode === 'sloppy') target = wideLayout ? dodgeLevel(sloppyAim()) : sloppyAim();
    else if (mode === 'lag20' || mode === 'lag30') {
      target = dodgeLevel(lagAim(mode === 'lag20' ? 0.2 : 0.3));
    }
    else if (mode === 'thumb' || mode === 'hand') {
      var lagS = mode === 'thumb' ? 0.25 : 0.3;
      var aimX = (mode === 'thumb' && !wideLayout) ? lagAim(lagS) : dodgeLevel(lagAim(lagS));
      var scaleNow = netLine ? 0.72 : 1;
      var cmd = sliderHold(aimX - shipX, playerSpeed * scaleNow);
      glideMech(cmd, dt);
      // The thumb stays on the slider while the bot is still playing.
      // Only the deflection drops to zero between nudges, so the guns stay hot.
      botThumb = true;
      considerNet(16);
      return;
    } else if (mode === 'perfect') {
      var floater = bestFloat();
      if (floater) {
        shipX = clamp(predictFloatX(floater), minX(), maxX());
        botThumb = true;
        if (!netLine) wantNet = true;
      } else {
        var quarry = null;
        var qi;
        var qd = 1e9;
        for (qi = 0; qi < aliens.length; qi++) {
          var qa = aliens[qi];
          if (qa.dead || !qa.carrying) continue;
          var dd = Math.abs(qa.x - W / 2);
          if (dd < qd) { qd = dd; quarry = qa; }
        }
        if (quarry && (quarry.x < W * 0.28 || quarry.x > W * 0.72)) {
          shipX = clamp(quarry.x < W / 2 ? quarry.x + 90 : quarry.x - 90, minX(), maxX());
          botThumb = false;
        } else if (quarry) {
          shipX = clamp(quarry.x, minX(), maxX());
          botThumb = true;
        } else {
          shipX = clamp(dodgeLevel(W / 2), minX(), maxX());
          botThumb = true;
        }
      }
      mechVel = 0;
      return;
    } else if (mode === 'chase') target = levelChaseX();
    else if (mode === 'react' || mode === 'lead') {
      target = dodgeLevel(levelChaseX());
    } else if (mode === 'noisy' || mode === 'noisy30') {
      target = dodgeLevel(levelChaseX() + noiseStep(dt, mode === 'noisy30' ? 60 : 40));
    } else if (pointerHeld) target = pointerTarget;
    else if (!botMode) {
      var scale = netLine ? 0.72 : 1;
      var desired = 0;
      if (stickDir) desired = stickDir * playerSpeed * scale;
      else if (keyLeft && !keyRight) desired = -playerSpeed * scale;
      else if (keyRight && !keyLeft) desired = playerSpeed * scale;
      if (desired === 0 && mechVel === 0) return;
      glideMech(desired, dt);
      return;
    } else return;
    slideTo(target, dt, moveSpeed);
    if (nets) considerNet(mode === 'lead' ? 6 : 16);
    else if (mode === 'camp' && !netLine) wantNet = true;
  }

  function gunsHot() {
    if (botMode) return !!botThumb && botMode !== 'idle';
    return !!(stickTouch || keyLeft || keyRight || keyFire);
  }

  function levelFire(dt) {
    if (!gunsHot()) return;
    fireCd -= dt;
    if (fireCd <= 0) {
      var side = armBarrel();
      var tip = barrelTip(side, 0);
      var axis = barrelAxis();
      var s = artScale();
      shots.push({
        x: tip.x,
        y: tip.y,
        prevX: tip.x,
        prevY: tip.y,
        w: 4 * s,
        h: 16 * s,
        vx: axis.dx * SHOT_SPEED,
        vy: -axis.dy * SHOT_SPEED
      });
      fireCd += FIRE_EVERY;
      if (fireCd < 0) fireCd = FIRE_EVERY;
      sndShot();
    }
  }

  function updateLevel(dt) {
    if (phase !== 'play' || ended) return;
    time += dt;
    if (invuln > 0) invuln -= dt;
    if (niceT > 0) niceT -= dt;
    if (savedN >= 1 || time >= 5) hintEl.classList.add('gone');
    if (time >= RULES.backstop) {
      runBackstop();
      updatePresentation(dt);
      return;
    }
    levelControl(dt);
    levelFire(dt);
    if (wantNet) { wantNet = false; fireNet(); }
    stepShots(dt);
    stepNet(dt);
    stepEnemyShots(dt);
    stepLevelHazards(dt);
    if (subphase === 'arm' && time >= armDelay()) {
      subphase = 'wave';
      waveTime = 0;
    }
    if (subphase === 'clearbeat') {
      clearBeatT -= dt;
      if (clearBeatT <= 0) {
        endLevel('clear');
        updatePresentation(dt);
        return;
      }
    }
    if (subphase === 'wave') {
      waveTime += dt;
      spawnDue(dt);
      stepLevelAliens(dt);
      if (ended) { updatePresentation(dt); return; }
      collideLevel();
      if (ended) { updatePresentation(dt); return; }
      stepChutes(dt);
      if (ended) { updatePresentation(dt); return; }
      purgeAliens();
      if (!ended && waveReady()) onWaveCleared();
    }
    updatePresentation(dt);
    if (partLive.length > maxPartSeen) maxPartSeen = partLive.length;
    if (!ended && integrity <= 0) endLevel('ship');
  }

  function drawHuman(h, floating) {
    ctx.save();
    ctx.translate(Math.round(h.x), Math.round(h.y));
    ctx.scale(artScale(), artScale());
    if (floating) ctx.rotate(h.phase || 0);
    ctx.fillStyle = '#c5cad4';
    ctx.fillRect(-8, -2, 4, 8);
    ctx.fillStyle = '#f7f4ee';
    ctx.fillRect(-4, -2, 9, 10);
    ctx.fillStyle = '#fff6ea';
    ctx.fillRect(-4, -11, 9, 8);
    ctx.fillStyle = '#2ef5e6';
    ctx.fillRect(-2, -9, 6, 3);
    ctx.fillStyle = '#ffc233';
    ctx.fillRect(-3, 8, 3, 4);
    ctx.fillRect(2, 8, 3, 4);
    ctx.restore();
  }

  function drawNet() {
    if (!netLine || gameMode === 'classic') return;
    mechRum = Math.abs(shipX - mechPrevX) > 0.4 ? 0 : Math.sin(backdropTime * 14) * 0.45;
    var muzzle = barrelTip(netFromSide, 0);
    var goingUp = !netLine.caught && netLine.vy < 0;
    var open = 1;
    var cx = netLine.x;
    var cy = netLine.y;
    if (goingUp) {
      var traveled = SHIP_TOP - netLine.y;
      open = traveled / 48;
      if (open < 0) open = 0;
      if (open > 1) open = 1;
      cx = muzzle.x + (netLine.x - muzzle.x) * open;
      cy = muzzle.y + (netLine.y - muzzle.y) * open;
    }
    var spread = open * open * (3 - 2 * open);
    var rim = lv('netRadius', NET_RADIUS) * (0.22 + 0.78 * spread);
    var winch = barrelTip(netFromSide, barrelRecoil(netFromSide));
    var baseX = cx;
    var baseY = cy + rim;
    var sag = Math.min(8, Math.abs(baseY - winch.y) * 0.1 + 2);
    ctx.strokeStyle = '#d5dde6';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(winch.x, winch.y);
    ctx.quadraticCurveTo((winch.x + baseX) * 0.5, (winch.y + baseY) * 0.5 + sag, baseX, baseY);
    ctx.stroke();
    drawBowl(cx, cy, -Math.PI / 2, rim);
  }

  function drawWarnings() {
    var i;
    for (i = 0; i < warnings.length; i++) {
      var w = warnings[i];
      var pulse = 0.45 + 0.55 * Math.abs(Math.sin(w.age * 16));
      var x = w.side < 0 ? 0 : W - 34;
      ctx.globalAlpha = 0.55 + 0.45 * pulse;
      ctx.fillStyle = '#ff7a1a';
      ctx.fillRect(x, 64, 34, 300);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#fff6ea';
      if (w.side < 0) {
        drawRect(8, 170, 22, 8);
        drawRect(22, 158, 10, 32);
      } else {
        drawRect(W - 30, 170, 22, 8);
        drawRect(W - 32, 158, 10, 32);
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawLevel() {
    layoutStage();
    var ox = 0;
    var oy = 0;
    var i;
    if (shakeT > 0) {
      var k = shakeMag * (shakeT / 0.12);
      ox = Math.sin(backdropTime * 92) * k;
      oy = Math.cos(backdropTime * 71) * k;
    }
    ctx.setTransform(baseScaleX, 0, 0, baseScaleY, ox * baseScaleX, oy * baseScaleY);
    ctx.clearRect(-20, -20, W + 40, H + 40);
    drawSky();
    drawGround();
    if (phase !== 'title' && phase !== 'select' && phase !== 'locked') {
      for (i = 0; i < humans.length; i++) {
        if (humans[i].state === 'chute' || humans[i].state === 'reeled') drawHuman(humans[i], true);
      }
      for (i = 0; i < aliens.length; i++) {
        var a = aliens[i];
        if (a.dead) continue;
        if (a.carrying && a.carrying.state !== 'saved' && a.carrying.state !== 'lost') drawHuman(a.carrying, false);
        drawAlien(a);
      }
      drawNet();
    }
    ctx.fillStyle = '#ff7a1a';
    for (i = 0; i < enemyShots.length; i++) {
      var es = enemyShots[i];
      drawRect(es.x - es.w / 2, es.y - es.h / 2, es.w, es.h);
    }
    for (i = 0; i < bombs.length; i++) {
      var b = bombs[i];
      ctx.fillStyle = '#ff7a1a';
      drawRect(b.x - 5, b.y - 6, 10, 12);
      ctx.fillStyle = '#fff6ea';
      drawRect(b.x - 2, b.y - 3, 4, 4);
    }
    for (i = 0; i < fragments.length; i++) {
      var f = fragments[i];
      ctx.fillStyle = '#c6ff3a';
      drawRect(f.x - 5, f.y - 5, 10, 10);
      ctx.fillStyle = '#fff6ea';
      drawRect(f.x - 2, f.y - 2, 4, 4);
    }
    drawPlayer();
    ctx.fillStyle = '#ffc233';
    for (i = 0; i < shots.length; i++) {
      var bolt = shots[i];
      if (!bolt.vx) {
        drawRect(bolt.x - bolt.w / 2, bolt.y, bolt.w, bolt.h);
        continue;
      }
      ctx.save();
      ctx.translate(Math.round(bolt.x), Math.round(bolt.y));
      ctx.rotate(Math.atan2(bolt.vx, bolt.vy));
      ctx.fillRect(-bolt.w / 2, 0, bolt.w, bolt.h);
      ctx.restore();
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var heavy = partLive.length > 280;
    for (i = 0; i < partLive.length; i++) {
      var p = partLive[i];
      var alpha = p.life / p.max;
      if (alpha < 0) alpha = 0;
      ctx.fillStyle = p.color;
      if (!p.flash && !heavy) {
        ctx.globalAlpha = alpha * 0.45;
        drawRect(p.px, p.py, p.size, p.size);
      }
      ctx.globalAlpha = p.flash ? (alpha > 1 ? 1 : alpha) : alpha;
      if (p.flash) drawRect(p.x - 3, p.y - 3, p.size + 6, p.size + 6);
      else drawRect(p.x, p.y, p.size, p.size);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.font = '700 16px sans-serif';
    ctx.textAlign = 'center';
    for (i = 0; i < floaters.length; i++) {
      var fl = floaters[i];
      ctx.globalAlpha = Math.max(0, fl.life / fl.max);
      ctx.fillStyle = fl.color;
      ctx.fillText(fl.text, Math.round(fl.x), Math.round(fl.y));
    }
    ctx.globalAlpha = 1;
  }

  function syncHudLevel() {
    scoreEl.textContent = String(score);
    bestEl.textContent = String(bestScore);
    if (waveLineEl) {
      var total = schedule && schedule.length ? schedule.length : (levelDef && levelDef.waves ? levelDef.waves.length : 3);
      var n = waveIndex + 1;
      if (n < 1) n = 1;
      if (n > total) n = total;
      waveLineEl.hidden = phase === 'title' || phase === 'select' || phase === 'locked';
      waveLineEl.textContent = 'Wave ' + n + '/' + total;
    }
    if (villageEl) villageEl.hidden = true;
    if (humansEl) humansEl.hidden = phase === 'title' || phase === 'select' || phase === 'locked';
    var dots = humansEl ? humansEl.children : [];
    var i;
    for (i = 0; i < dots.length; i++) {
      var h = humans[i];
      var cls = 'dot';
      if (h && h.state === 'saved') cls = 'dot saved';
      else if (h && h.state === 'lost') cls = 'dot lost';
      dots[i].className = cls;
    }
    for (i = 0; i < hmarks.length; i++) hmarks[i].className = i < integrity ? 'hmark on' : 'hmark';
    hudEl.hidden = phase === 'title' || phase === 'select' || phase === 'locked';
    var showHands = gameMode !== 'classic' && phase === 'play';
    if (stickEl) stickEl.hidden = !showHands || paused;
    if (netHintEl) netHintEl.hidden = !showHands || wideLayout;
    if (hintEl && phase === 'play') hintEl.hidden = !!paused;
    if (pauseBtn) pauseBtn.hidden = !!botMode || paused || phase !== 'play' || ended;
    stageEl.setAttribute('data-phase', phase);
    if (bannerEl) {
      if (bannerMain && phase === 'play') {
        bannerEl.hidden = false;
        bannerEl.textContent = bannerMain;
      } else bannerEl.hidden = true;
    }
    if (calloutEl) {
      if (niceT > 0 && phase === 'play') {
        calloutEl.hidden = false;
        calloutEl.textContent = 'Nice save!';
      } else calloutEl.hidden = true;
    }
  }

  function skipToWave(n) {
    if (gameMode === 'classic' || phase !== 'play') return false;
    n = Math.floor(n);
    if (n > schedule.length) {
      if (integrity <= 0) endLevel('ship');
      else endLevel('clear');
      return true;
    }
    if (n < 1) n = 1;
    var i;
    for (i = 0; i < aliens.length; i++) {
      if (aliens[i].carrying) loseHuman(aliens[i].carrying, false);
      aliens[i].dead = true;
    }
    aliens.length = 0;
    warnings.length = 0;
    for (i = 0; i < humans.length; i++) {
      if (humans[i].state === 'chute') loseHuman(humans[i], true);
    }
    waveIndex = n - 1;
    waveTime = 0;
    subphase = 'wave';
    bannerMain = '';
    var w;
    for (w = 0; w < waveIndex; w++) {
      var items = schedule[w].items;
      for (i = 0; i < items.length; i++) {
        items[i].spawned = true;
        items[i].warned = true;
      }
    }
    return true;
  }

  function testSpawnCarrier(opts) {
    opts = opts || {};
    if (phase !== 'play') return -1;
    var h = null;
    var i;
    for (i = 0; i < humans.length; i++) {
      if (humans[i].state === 'pending') { h = humans[i]; break; }
    }
    if (!h) {
      h = makeHuman(humans.length);
      humans.push(h);
      buildDots();
    }
    var dir = (opts.dir === 'R' || opts.dir === -1) ? -1 : 1;
    var speed = typeof opts.speed === 'number' ? opts.speed : 48;
    var y = typeof opts.y === 'number' ? opts.y : (typeof opts.lane === 'number' ? opts.lane : 180);
    var x = typeof opts.x === 'number' ? opts.x : (dir > 0 ? -marginPx() : W + marginPx());
    launchCarrierAt(h, x, y, dir, speed, opts.hp || 1);
    return h.id;
  }

  function testSpawnDart(opts) {
    opts = opts || {};
    if (phase !== 'play') return false;
    var item = {
      kind: 'dart',
      grab: !!opts.grab,
      side: opts.side || 'L',
      lane: typeof opts.y === 'number' ? opts.y : (opts.lane || 120),
      t: 0
    };
    var a = launchDart(item);
    if (!a) return false;
    if (typeof opts.x === 'number') a.x = opts.x;
    if (typeof opts.y === 'number') a.y = opts.y;
    if (typeof opts.vx === 'number') a.vx = opts.vx;
    if (typeof opts.vy === 'number') a.vy = opts.vy;
    a.speed = Math.hypot(a.vx, a.vy);
    if (opts.grab === false) a.grab = false;
    return true;
  }

  function attachLevelSnap(snap) {
    var plan = [];
    var w, i;
    if (levelDef && levelDef.waves) {
      for (w = 0; w < levelDef.waves.length; w++) {
        var ships = levelDef.waves[w].ships || [];
        for (i = 0; i < ships.length; i++) plan.push(ships[i].kind);
      }
    }
    snap.level = levelId;
    snap.waveIndex = waveIndex;
    snap.waveCount = schedule.length;
    snap.waveTime = Math.round(waveTime * 1000) / 1000;
    snap.subphase = subphase;
    snap.humans = humans.map(function (h) {
      return {
        id: h.id,
        state: h.state,
        x: Math.round(h.x * 10) / 10,
        y: Math.round(h.y * 10) / 10,
        releaseY: Math.round((h.releaseY || 0) * 10) / 10,
        drift: Math.round((h.driftDist || 0) * 10) / 10,
        vx: Math.round((h.vx || 0) * 10) / 10
      };
    });
    var carriers = [];
    var darts = [];
    for (i = 0; i < aliens.length; i++) {
      var a = aliens[i];
      if (a.dead || !a.levelShip) continue;
      var row = {
        x: Math.round(a.x * 10) / 10,
        y: Math.round(a.y * 10) / 10,
        speed: Math.round((a.speed || 0) * 1000) / 1000,
        vx: Math.round(a.vx * 10) / 10,
        vy: Math.round(a.vy * 10) / 10,
        carrying: !!a.carrying,
        grab: !!a.grab,
        dangerous: !!a.dangerous
      };
      if (a.carrying || a.role === 'carrier') carriers.push(row);
      else darts.push(row);
    }
    snap.carriers = carriers;
    snap.darts = darts;
    snap.saved = savedN;
    snap.lost = lostN;
    snap.kills = kills;
    snap.hits = hits;
    snap.scoreParts = {
      saves: savePoints,
      kills: killPoints,
      perfect: perfectBonus,
      nohit: nohitBonus
    };
    snap.stars = stars;
    snap.airGrabs = airGrabs;
    snap.netOut = !!netLine;
    snap.enemyShots = enemyShots.length;
    snap.maxParticles = maxPartSeen;
    snap.offscreenShots = offscreenShots;
    snap.minShotSee = minShotSee > 90 ? null : Math.round(minShotSee * 100) / 100;
    snap.launched = launchedN;
    snap.entered = enteredN;
    snap.wide = wideLayout;
    snap.netRadius = lv('netRadius', NET_RADIUS);
    snap.viewW = W;
    snap.viewH = H;
    snap.ceiling = CEILING;
    snap.hitLog = hitLog.slice();
    var combatN = 0;
    var carrierN = 0;
    for (i = 0; i < plan.length; i++) {
      if (plan[i] === 'carrier') carrierN += 1;
      else combatN += 1;
    }
    snap.combat = combatN;
    snap.carrierPlan = carrierN;
    snap.lostHow = { edge: lostHow.edge || 0, ground: lostHow.ground || 0, exit: lostHow.exit || 0 };
    snap.backstop = backstopUsed;
    snap.wave1ClearAt = wave1ClearAt === null ? null : Math.round(wave1ClearAt * 1000) / 1000;
    snap.banner = bannerMain;
    snap.callout = niceT > 0 ? 'Nice save!' : '';
    snap.speedBad = speedBad.slice();
    snap.maxCarry = Math.round(maxCarrySeen * 1000) / 1000;
    snap.minOther = otherSeen ? Math.round(minOtherSeen * 1000) / 1000 : null;
    snap.plan = plan;
    snap.nightSurvived = phase === 'wrap' && stars === 0;
    snap.nextUnlocked = nextBtn ? nextBtn.getAttribute('data-unlocked') : '';
    snap.humanTotal = levelDef ? levelDef.humans : humans.length;
  }

  function bootLevelBot() {
    if (gameMode === 'locked') return;
    if (phase === 'title') showSelect();
    window.setTimeout(function () {
      if (phase === 'select') beginLevel(1);
    }, 200);
  }

  function update(dt) {
    if (gameMode !== 'classic') { updateLevel(dt); return; }
    if (phase !== 'play') return;
    time += dt;
    sinceCatch += dt;
    if (invuln > 0) invuln -= dt;
    if (catches >= 1 || time >= 5) hintEl.classList.add('gone');
    control(dt);
    stepWalkers(dt);
    fireCd -= dt;
    if (fireCd <= 0) {
      shots.push({
        x: shipX,
        y: SHIP_TOP,
        prevY: SHIP_TOP,
        w: 4,
        h: 16,
        vy: SHOT_SPEED
      });
      fireCd += FIRE_EVERY;
      if (fireCd < 0) fireCd = FIRE_EVERY;
      sndShot();
    }
    stepShots(dt);
    stepAliens(dt);
    stepHazards(dt);
    collideShots();
    purgeAliens();
    stepFalls(dt);
    if (phase !== 'play') {
      updatePresentation(dt);
      return;
    }
    updatePresentation(dt);
    updateSpawner(dt);
    if (phase !== 'play') return;
    if (integrity <= 0) {
      showEnd('ship');
      return;
    }
    if (!anyoneLeft()) showEnd('gone');
  }

  function fitCanvas() {
    var rect = canvas.getBoundingClientRect();
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var pw = Math.max(1, Math.round(rect.width * dpr));
    var ph = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    baseScaleX = pw / W;
    baseScaleY = ph / H;
  }

  function layoutStage() {
    var vv = window.visualViewport;
    var top = vv ? vv.offsetTop : 0;
    var left = vv ? vv.offsetLeft : 0;
    var vw = vv ? vv.width : window.innerWidth;
    var vh = vv ? vv.height : window.innerHeight;
    if (frameEl) {
      frameEl.style.top = top + 'px';
      frameEl.style.left = left + 'px';
      frameEl.style.width = vw + 'px';
      frameEl.style.height = vh + 'px';
      if (testInsets) {
        frameEl.style.padding = testInsets[0] + 'px ' + testInsets[1] + 'px ' + testInsets[2] + 'px ' + testInsets[3] + 'px';
      }
    }
    if (gameMode === 'classic') {
      stageEl.classList.add('classic');
      stageEl.classList.remove('level');
      stageEl.classList.remove('landscape');
      stageEl.classList.remove('portrait');
      if (stickEl) stickEl.hidden = true;
      if (netHintEl) netHintEl.hidden = true;
      if (dockEl) dockEl.hidden = true;
      var fw = frameEl ? frameEl.clientWidth : vw;
      var fh = frameEl ? frameEl.clientHeight : vh;
      var aspect = 390 / 844;
      var sw = fw;
      var sh = sw / aspect;
      if (sh > fh) { sh = fh; sw = sh * aspect; }
      stageEl.style.width = Math.max(1, Math.round(sw)) + 'px';
      stageEl.style.height = Math.max(1, Math.round(sh)) + 'px';
      fitCanvas();
      return;
    }
    stageEl.classList.add('level');
    stageEl.classList.remove('classic');
    stageEl.style.width = '';
    stageEl.style.height = '';
    var wide = vw > vh;
    wideLayout = wide;
    stageEl.classList.toggle('landscape', wide);
    stageEl.classList.toggle('portrait', !wide);
    if (dockEl) dockEl.hidden = phase !== 'play';
    if (netBtn) netBtn.hidden = !wide || phase !== 'play';
    var rect = canvas.getBoundingClientRect();
    var nw = Math.max(160, Math.round(rect.width));
    var nh = Math.max(140, Math.round(rect.height));
    var prevW = W;
    var prevH = H;
    W = nw;
    H = nh;
    GROUND = H - 14;
    SHIP_Y = GROUND - 18;
    SHIP_TOP = SHIP_Y - SHIP_H / 2;
    var hudH = wide ? 32 : 56;
    if (hudEl && !hudEl.hidden) {
      var hb = hudEl.getBoundingClientRect();
      if (hb.height > 8) hudH = Math.ceil(hb.height);
    }
    CEILING = hudH + 4;
    if (CEILING > SHIP_TOP - 70) CEILING = Math.max(24, SHIP_TOP - 70);
    var span = Math.max(70, SHIP_TOP - CEILING);
    levelScaleY = span / 640;
    if (levelScaleY < 0.32) levelScaleY = 0.32;
    if (levelScaleY > 1.05) levelScaleY = 1.05;
    levelScaleX = W / 390;
    MOVE_SPEED = 0.75 * W;
    playerSpeed = wide ? SLIDER_SPEED * W : 1.6 * W * 1.25;
    SHOT_SPEED = Math.max(160, span / 0.55);
    if (LEVELS[0]) {
      LEVELS[0].drift = wide ? 60 : 96;
      LEVELS[0].netSpeed = Math.round(560 * levelScaleY * (wide ? 1.1 : 1));
      LEVELS[0].netReel = Math.round(720 * levelScaleY);
      LEVELS[0].netRadius = wide ? Math.round(NET_RADIUS * NET_WIDE * 0.75) : NET_RADIUS;
      MECH_U = (46 / 80) * (wide ? 0.75 : 1);
    }
    shipX = clamp(shipX || W / 2, minX(), maxX());
    if (Math.abs(prevW - W) > 2 || Math.abs(prevH - H) > 2) parkField();
    fitCanvas();
  }

  function parkField() {
    if (gameMode === 'classic') return;
    var lo = CEILING + 8;
    var hi = Math.max(lo, SHIP_Y - 36);
    function yFix(y) {
      if (y < -8) return lo;
      if (y > H + 40) return hi;
      return y;
    }
    function xFix(x) {
      if (x < -80) return -24;
      if (x > W + 80) return W + 24;
      return x;
    }
    var i;
    for (i = 0; i < aliens.length; i++) {
      aliens[i].x = xFix(aliens[i].x);
      aliens[i].y = yFix(aliens[i].y);
    }
    for (i = 0; i < humans.length; i++) {
      var h = humans[i];
      if (h.state === 'saved' || h.state === 'lost' || h.state === 'pending') continue;
      h.x = xFix(h.x);
      h.y = yFix(h.y);
    }
    for (i = 0; i < bombs.length; i++) bombs[i].y = yFix(bombs[i].y);
    for (i = 0; i < fragments.length; i++) {
      fragments[i].x = xFix(fragments[i].x);
      fragments[i].y = yFix(fragments[i].y);
    }
    for (i = 0; i < enemyShots.length; i++) {
      enemyShots[i].x = xFix(enemyShots[i].x);
      enemyShots[i].y = yFix(enemyShots[i].y);
    }
    if (netLine) {
      netLine.x = xFix(netLine.x);
      netLine.y = yFix(netLine.y);
    }
  }

  function checkTurn() {
    if (gameMode !== 'classic') {
      turnEl.classList.remove('show');
      return;
    }
    var w = window.innerWidth;
    var h = window.innerHeight;
    if (w > h && h < 500) turnEl.classList.add('show');
    else turnEl.classList.remove('show');
  }

  function drawRect(x, y, w, h) {
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function drawSky() {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#1a0b3c');
    g.addColorStop(0.42, '#0c0622');
    g.addColorStop(1, '#05010e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    var i;
    for (i = 0; i < STARS.length; i++) {
      var s = STARS[i];
      var tw = 0.45 + 0.55 * Math.abs(Math.sin(backdropTime * 1.4 + s.phase));
      ctx.globalAlpha = tw;
      if (s.hue === 0) ctx.fillStyle = '#fff6ea';
      else if (s.hue === 1) ctx.fillStyle = '#7af6ff';
      else if (s.hue === 2) ctx.fillStyle = '#ffd0e6';
      else ctx.fillStyle = '#ffe7a3';
      var sx = gameMode === 'classic' ? s.x : s.x * W / 390;
      var sy = gameMode === 'classic' ? s.y : s.y * (GROUND - 24) / 700;
      drawRect(sx, sy, s.size, s.size);
    }
    ctx.globalAlpha = 1;
    if (gameMode !== 'classic') return;
    ctx.fillStyle = '#160a28';
    ctx.fillRect(4, GROUND - 58, 16, 58);
    ctx.fillRect(188, GROUND - 70, 20, 70);
    ctx.fillRect(360, GROUND - 48, 18, 48);
    ctx.fillStyle = '#2ef5e6';
    drawRect(8, GROUND - 46, 4, 4);
    ctx.fillStyle = '#ff2d95';
    drawRect(194, GROUND - 54, 4, 4);
    ctx.fillStyle = '#ffc233';
    drawRect(366, GROUND - 36, 4, 4);
  }

  function drawMoon() {
    ctx.fillStyle = '#12141c';
    ctx.fillRect(0, GROUND - 28, W, H - (GROUND - 28));
    ctx.fillStyle = '#9aa3b5';
    ctx.fillRect(0, GROUND - 10, W, 12);
    ctx.fillStyle = '#d5dbe6';
    ctx.fillRect(0, GROUND - 12, W, 3);
    ctx.fillStyle = '#6e7688';
    function crater(frac, yOff, w, h) {
      drawRect(Math.round(frac * W), GROUND + yOff, w, h);
    }
    crater(28 / 390, -6, 22, 5);
    crater(96 / 390, -4, 14, 4);
    crater(168 / 390, -7, 26, 6);
    crater(248 / 390, -4, 16, 4);
    crater(318 / 390, -6, 20, 5);
    ctx.fillStyle = '#3a4154';
    crater(36 / 390, -4, 6, 3);
    crater(178 / 390, -5, 8, 3);
    ctx.fillStyle = '#1b1e2a';
    ctx.fillRect(0, GROUND + 2, W, H - GROUND);
  }

  function drawGround() {
    if (gameMode !== 'classic') { drawMoon(); return; }
    var i;
    for (i = 0; i < HOUSES.length; i++) {
      var h = HOUSES[i];
      ctx.fillStyle = '#1a0d24';
      drawRect(h.x, GROUND - h.h, h.w, h.h);
      ctx.fillStyle = '#ffc233';
      drawRect(h.x, GROUND - h.h, h.w, 4);
      ctx.fillStyle = h.win;
      var blink = Math.floor(backdropTime * 2 + i) % 2 === 0;
      ctx.globalAlpha = blink ? 1 : 0.35;
      drawRect(h.x + 6, GROUND - h.h + 12, 6, 6);
      if (h.w > 28) drawRect(h.x + h.w - 12, GROUND - h.h + 12, 6, 6);
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = '#120814';
    ctx.fillRect(0, GROUND, W, H - GROUND);
    ctx.fillStyle = '#ff2d95';
    ctx.fillRect(0, GROUND, W, 3);
    ctx.fillStyle = '#2ef5e6';
    ctx.fillRect(0, GROUND + 6, W, 2);
    for (i = 0; i < 6; i++) {
      var lx = 28 + i * 62;
      ctx.fillStyle = '#241018';
      drawRect(lx, GROUND - 22, 3, 22);
      ctx.fillStyle = (i % 2 === 0) ? '#ffc233' : '#ff2d95';
      drawRect(lx - 2, GROUND - 28, 7, 7);
    }
  }

  function drawVillager(v) {
    var x = v.x;
    var y = v.y;
    if (v.state === 'walk') {
      var bob = (Math.floor(backdropTime * 6 + v.id) % 2 === 0) ? 0 : 1;
      y += bob;
    }
    ctx.fillStyle = '#fff6ea';
    drawRect(x - 4, y - 10, 8, 7);
    ctx.fillStyle = v.color;
    drawRect(x - 5, y - 3, 10, 6);
    ctx.fillStyle = '#fff6ea';
    drawRect(x - 4, y + 3, 3, 5);
    drawRect(x + 1, y + 3, 3, 5);
  }

  function drawBeam(a) {
    if (a.state !== 'beam' || !a.hold) return;
    var colors = PALETTE[a.kind] || PALETTE.hook;
    ctx.fillStyle = colors[0];
    var top = a.y;
    var bot = a.hold.y;
    if (bot < top) return;
    drawRect(a.x - 2, top, 4, bot - top);
  }

  function drawAlien(a) {
    var body = bodyOf(a);
    if (a.x + body.w / 2 < 0 || a.x - body.w / 2 > W) return;
    var s = artScale();
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.scale(s, s);
    ctx.translate(-a.x, -a.y);
    var x = a.x;
    var y = a.y;
    if (a.kind === 'hook') {
      ctx.fillStyle = '#ff2d95';
      drawRect(x - 6, y - 16, 12, 22);
      ctx.fillStyle = '#fff6ea';
      drawRect(x - 3, y - 12, 6, 5);
      ctx.fillStyle = '#ff2d95';
      drawRect(x - 14, y + 2, 8, 5);
      drawRect(x + 6, y + 2, 8, 5);
      drawRect(x - 14, y + 7, 4, 8);
      drawRect(x + 10, y + 7, 4, 8);
    } else if (a.kind === 'dart' || a.kind === 'fighter') {
      var flash = a.kind === 'fighter' && a.diver && a.form && a.form.phase === 'tell';
      ctx.fillStyle = flash ? '#fff6ea' : (a.kind === 'fighter' ? '#9aa6b3' : '#ff7a1a');
      ctx.beginPath();
      ctx.moveTo(x, y - 10);
      ctx.lineTo(x + 13, y + 7);
      ctx.lineTo(x + 4, y + 3);
      ctx.lineTo(x, y + 8);
      ctx.lineTo(x - 4, y + 3);
      ctx.lineTo(x - 13, y + 7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = flash ? '#ffc233' : '#04161c';
      drawRect(x - 2, y - 3, 4, 3);
    } else if (a.kind === 'shell') {
      ctx.fillStyle = a.cracked ? '#f3dcff' : '#c86bff';
      drawRect(x - 27, y - 14, 54, 26);
      ctx.fillStyle = a.cracked ? '#8d6cff' : '#6d35c4';
      drawRect(x - 27, y - 14, 54, 4);
      drawRect(x - 27, y + 8, 54, 4);
      ctx.fillStyle = '#fff6ea';
      drawRect(x - 6, y - 6, 12, 8);
      if (a.cracked) {
        ctx.fillStyle = '#c6ff3a';
        drawRect(x - 18, y - 2, 12, 3);
        drawRect(x - 2, y + 3, 14, 3);
        drawRect(x + 10, y - 7, 8, 3);
      }
    } else if (a.kind === 'shard') {
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y));
      ctx.rotate(0.45);
      ctx.fillStyle = a.cracked ? '#f4ffd0' : '#c6ff3a';
      ctx.fillRect(-12, -12, 24, 24);
      ctx.rotate(0.8);
      ctx.fillStyle = '#2ef5e6';
      ctx.fillRect(-6, -6, 12, 12);
      ctx.restore();
    } else if (a.kind === 'rain') {
      ctx.fillStyle = a.cracked ? '#dffeff' : '#7af6ff';
      drawRect(x - 36, y - 8, 72, 12);
      ctx.fillStyle = '#04161c';
      drawRect(x - 10, y - 5, 20, 6);
      ctx.fillStyle = '#ff7a1a';
      drawRect(x - 22, y + 4, 6, 6);
      drawRect(x - 3, y + 4, 6, 6);
      drawRect(x + 16, y + 4, 6, 6);
    } else if (a.kind === 'gunner') {
      ctx.fillStyle = a.cracked ? '#e7fdff' : '#2ef5e6';
      drawRect(x - 16, y - 8, 32, 14);
      ctx.fillStyle = '#04161c';
      drawRect(x - 6, y - 5, 12, 6);
      ctx.fillStyle = '#ffc233';
      drawRect(x - 2, y + 6, 4, 8);
    } else if (a.kind === 'strafer') {
      ctx.fillStyle = '#ff7a1a';
      drawRect(x - 14, y - 4, 28, 8);
      drawRect(x - 4, y - 10, 8, 6);
      ctx.fillStyle = '#fff6ea';
      drawRect(x - 10, y + 4, 5, 5);
      drawRect(x + 5, y + 4, 5, 5);
    }
    ctx.restore();
  }

  var mechPrevX = 0;
  var mechPhase = 0;
  var gunSide = 0;
  var recoilSide = 0;
  var recoilStart = -10;
  var netFromSide = 0;
  var mechRum = 0;
  var MECH_U = 46 / 80;
  var MECH_WHEELS = [-28, -16, -5, 6, 17, 29];
  var GUN_LOCAL = 0;

  function armBarrel() {
    recoilSide = gunSide;
    gunSide = gunSide ? 0 : 1;
    recoilStart = backdropTime;
    return recoilSide;
  }

  function barrelRecoil(side) {
    if (side !== recoilSide) return 0;
    var age = backdropTime - recoilStart;
    if (age < 0 || age > 0.22) return 0;
    var u = age / 0.22;
    if (u < 0.28) return u / 0.28;
    var back = 1 - (u - 0.28) / 0.72;
    return back > 0 ? back : 0;
  }

  function mxu(n) { return shipX + n * MECH_U; }
  function myu(n) { return SHIP_Y + 10 + mechRum + n * MECH_U; }

  function barrelAxis() {
    return { dx: 0, dy: -1, ang: -Math.PI / 2 };
  }

  function barrelTip(side, recoil) {
    var axis = barrelAxis();
    var ang = axis.ang;
    var thick = 6.2;
    var gap = 1.4;
    var yb = (side ? 1 : -1) * (thick * 0.5 + gap * 0.5);
    var slide = recoil * 11;
    var tip = 16 - slide + 20 + 7;
    var lx = tip * MECH_U;
    var ly = yb * MECH_U;
    return {
      x: mxu(GUN_LOCAL) + Math.cos(ang) * lx - Math.sin(ang) * ly,
      y: myu(-48) + Math.sin(ang) * lx + Math.cos(ang) * ly
    };
  }

  function drawBowl(hx, hy, ang, R) {
    function pt(phi, a) {
      var rad = R * Math.sin(phi);
      return {
        x: -R * Math.cos(phi) + Math.cos(a) * rad * 0.16,
        y: Math.sin(a) * rad
      };
    }
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(ang);
    ctx.strokeStyle = '#f4f1ea';
    ctx.lineWidth = R > 8 ? 1.25 : 1;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    var steps = 10;
    var s;
    var i;
    var k;
    ctx.beginPath();
    for (s = 0; s <= steps; s++) {
      var left = pt((Math.PI / 2) * (1 - s / steps), -Math.PI / 2);
      if (s === 0) ctx.moveTo(left.x, left.y);
      else ctx.lineTo(left.x, left.y);
    }
    for (s = 0; s <= steps; s++) {
      var right = pt((Math.PI / 2) * (s / steps), Math.PI / 2);
      ctx.lineTo(right.x, right.y);
    }
    ctx.stroke();
    var merA = -0.9;
    for (i = 0; i < 5; i++) {
      ctx.beginPath();
      for (k = 0; k <= 8; k++) {
        var mp = pt((Math.PI / 2) * (k / 8), merA);
        if (k === 0) ctx.moveTo(mp.x, mp.y);
        else ctx.lineTo(mp.x, mp.y);
      }
      ctx.stroke();
      merA += 0.45;
    }
    ctx.beginPath();
    for (k = 0; k <= 20; k++) {
      var rp = pt(Math.PI / 2, (k / 20) * Math.PI * 2);
      if (k === 0) ctx.moveTo(rp.x, rp.y);
      else ctx.lineTo(rp.x, rp.y);
    }
    ctx.closePath();
    ctx.stroke();
    var ball = R > 10 ? 2.2 : 1.3;
    for (i = 0; i < 8; i++) {
      var bp = pt(Math.PI / 2, (i / 8) * Math.PI * 2);
      ctx.fillStyle = '#d7dee6';
      ctx.beginPath();
      ctx.arc(bp.x, bp.y, ball, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawMech() {
    var moving = Math.abs(shipX - mechPrevX) > 0.4;
    mechRum = moving ? 0 : Math.sin(backdropTime * 14) * 0.45;
    mechPrevX = shipX;
    if (moving) mechPhase += 0.55;
    var u = MECH_U;
    var shift = (mechPhase * 3) % 5;
    ctx.fillStyle = '#121418';
    drawRect(mxu(-40), myu(-18), 80 * u, 18 * u);
    ctx.fillStyle = '#3a424c';
    var wi;
    for (wi = 0; wi < 6; wi++) {
      ctx.beginPath();
      ctx.arc(mxu(MECH_WHEELS[wi]), myu(-9), (wi === 0 ? 5 : 3.6) * u, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#8d98a3';
    var lug;
    for (lug = -40; lug < 38; lug += 5) {
      drawRect(mxu(lug - shift), myu(-2.2), 2.4 * u, 2.2 * u);
    }
    ctx.fillStyle = '#3c4650';
    drawRect(mxu(-36), myu(-18), 72 * u, 8 * u);
    ctx.fillStyle = '#3de0d2';
    drawRect(mxu(-22), myu(-16.2), 2 * u, 1.4 * u);
    drawRect(mxu(-2), myu(-16.2), 2 * u, 1.4 * u);
    drawRect(mxu(18), myu(-16.2), 2 * u, 1.4 * u);
    ctx.fillStyle = '#4a5560';
    drawRect(mxu(-36), myu(-34), 70 * u, 16 * u);
    ctx.fillStyle = '#b7c2cc';
    drawRect(mxu(-36), myu(-34), 70 * u, u);
    ctx.fillStyle = '#1a2026';
    drawRect(mxu(-30), myu(-26), 58 * u, u * 0.6);
    ctx.beginPath();
    ctx.moveTo(mxu(32), myu(-34));
    ctx.lineTo(mxu(46), myu(-24));
    ctx.lineTo(mxu(32), myu(-18));
    ctx.closePath();
    ctx.fillStyle = '#5c6772';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(mxu(-34), myu(-34));
    ctx.lineTo(mxu(-34), myu(-46));
    ctx.lineTo(mxu(-22), myu(-54));
    ctx.lineTo(mxu(-8), myu(-54));
    ctx.lineTo(mxu(-4), myu(-34));
    ctx.closePath();
    ctx.fillStyle = '#6a7682';
    ctx.fill();
    ctx.fillStyle = '#d5dee8';
    drawRect(mxu(-33), myu(-46), 20 * u, u);
    ctx.fillStyle = '#3de0d2';
    drawRect(mxu(-24), myu(-48), 12 * u, 2.2 * u);
    var ox = mxu(GUN_LOCAL);
    var deck = myu(-34);
    ctx.fillStyle = '#242b32';
    drawRect(ox - 13 * u, deck - u, 26 * u, u);
    ctx.fillStyle = '#5c6772';
    drawRect(ox - 13 * u, deck - 5.2 * u, 26 * u, 5.2 * u);
    ctx.fillStyle = '#9aa6b3';
    drawRect(ox - 11 * u, deck - 4.4 * u, 1.4 * u, 1.4 * u);
    drawRect(ox + 9.6 * u, deck - 4.4 * u, 1.4 * u, 1.4 * u);
    drawRect(ox - 11 * u, deck - 2 * u, 1.4 * u, 1.4 * u);
    drawRect(ox + 9.6 * u, deck - 2 * u, 1.4 * u, 1.4 * u);
    ctx.fillStyle = '#2a323a';
    drawRect(ox - 3.2 * u, myu(-44), 6.4 * u, 10 * u);
    ctx.fillStyle = '#5a6570';
    ctx.beginPath();
    ctx.arc(ox, myu(-48), 8.2 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#12161c';
    ctx.beginPath();
    ctx.arc(ox, myu(-48), 4.6 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3de0d2';
    ctx.lineWidth = Math.max(1, u * 0.8);
    ctx.beginPath();
    ctx.arc(ox, myu(-48), 6 * u, 0.4, 2.2);
    ctx.stroke();
    var ang = barrelAxis().ang;
    var thick = 6.2 * u;
    var gap = 1.4 * u;
    var cradleH = thick * 2 + gap;
    var breechBack = -u;
    var breechFront = 16 * u;
    ctx.save();
    ctx.translate(ox, myu(-48));
    ctx.rotate(ang);
    var side;
    for (side = 0; side < 2; side++) {
      var yb = (side ? 1 : -1) * (thick * 0.5 + gap * 0.5);
      var slide = barrelRecoil(side) * 11 * u;
      var bx = breechFront - slide;
      var blen = 20 * u;
      ctx.fillStyle = '#141a20';
      ctx.fillRect(bx, yb - thick / 2, blen, thick);
      ctx.fillStyle = '#e7eef4';
      ctx.fillRect(bx, yb - thick / 2, blen, Math.max(1, thick * 0.22));
      var brake = bx + blen;
      var bw = thick * 1.55;
      var bh = 7 * u;
      ctx.fillStyle = '#2a3036';
      ctx.fillRect(brake, yb - bw / 2, bh, bw);
      ctx.fillStyle = '#07080c';
      ctx.fillRect(brake + 1.6 * u, yb - bw * 0.28, 1.4 * u, bw * 0.56);
      if (barrelRecoil(side) > 0.45) {
        ctx.fillStyle = '#fff4dc';
        ctx.fillRect(brake + bh, yb - u, 2 * u, 2 * u);
        ctx.fillStyle = '#ff8a2a';
        ctx.fillRect(brake + bh - u, yb - 2 * u, 4 * u, u);
      }
    }
    ctx.fillStyle = '#232a32';
    ctx.fillRect(breechBack, -cradleH / 2, breechFront - breechBack, cradleH);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.fillRect(breechBack, -cradleH / 2, breechFront - breechBack, Math.max(1, u * 0.5));
    ctx.fillStyle = '#3de0d2';
    ctx.fillRect(breechFront - 2.6 * u, -u * 0.7, 1.4 * u, u * 0.5);
    ctx.fillRect(breechFront - 2.6 * u, u * 0.2, 1.4 * u, u * 0.5);
    ctx.restore();
    if (moving) {
      ctx.fillStyle = 'rgba(176,164,140,0.65)';
      var di;
      for (di = 0; di < 3; di++) {
        drawRect(mxu(-28 - ((mechPhase * 4 + di * 6) % 16)), myu(-1), 2 * u, u);
      }
    }
  }

  function drawPlayer() {
    if (invuln > 0 && Math.floor(invuln * 16) % 2 === 0) return;
    if (gameMode !== 'classic') { drawMech(); return; }
    var x = shipX;
    var y = SHIP_Y;
    ctx.fillStyle = '#8a4a00';
    drawRect(x - 20, y + 8, 40, 5);
    ctx.fillStyle = '#ffc233';
    drawRect(x - 23, y - 6, 46, 16);
    ctx.fillStyle = '#e08900';
    drawRect(x - 23, y - 6, 6, 16);
    drawRect(x + 17, y - 6, 6, 16);
    ctx.fillStyle = '#ffe7a3';
    drawRect(x - 8, y - 16, 16, 12);
    ctx.fillStyle = '#2ef5e6';
    drawRect(x - 4, y - 13, 8, 6);
    ctx.fillStyle = '#fff6ea';
    drawRect(x - 2, y - 24, 4, 10);
    ctx.fillStyle = '#ff2d95';
    drawRect(x - 14, y + 2, 28, 3);
  }

  function draw() {
    if (gameMode !== 'classic') { drawLevel(); return; }
    layoutStage();
    var ox = 0;
    var oy = 0;
    if (shakeT > 0) {
      var k = shakeMag * (shakeT / 0.12);
      ox = Math.sin(backdropTime * 92) * k;
      oy = Math.cos(backdropTime * 71) * k;
    }
    ctx.setTransform(baseScaleX, 0, 0, baseScaleY, ox * baseScaleX, oy * baseScaleY);
    ctx.clearRect(-20, -20, W + 40, H + 40);
    drawSky();
    drawGround();
    var i;
    for (i = 0; i < aliens.length; i++) drawBeam(aliens[i]);
    for (i = 0; i < villagers.length; i++) {
      var st = villagers[i].state;
      if (st === 'walk' || st === 'beam' || st === 'carried' || st === 'fall') drawVillager(villagers[i]);
    }
    for (i = 0; i < aliens.length; i++) drawAlien(aliens[i]);
    for (i = 0; i < bombs.length; i++) {
      var b = bombs[i];
      ctx.fillStyle = '#ff7a1a';
      drawRect(b.x - 5, b.y - 6, 10, 12);
      ctx.fillStyle = '#fff6ea';
      drawRect(b.x - 2, b.y - 3, 4, 4);
    }
    for (i = 0; i < fragments.length; i++) {
      var f = fragments[i];
      ctx.fillStyle = '#c6ff3a';
      drawRect(f.x - 5, f.y - 5, 10, 10);
      ctx.fillStyle = '#fff6ea';
      drawRect(f.x - 2, f.y - 2, 4, 4);
    }
    ctx.fillStyle = '#ffc233';
    for (i = 0; i < shots.length; i++) {
      var s = shots[i];
      drawRect(s.x - s.w / 2, s.y, s.w, s.h);
    }
    drawPlayer();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var heavy = partLive.length > 280;
    for (i = 0; i < partLive.length; i++) {
      var p = partLive[i];
      var alpha = p.life / p.max;
      if (alpha < 0) alpha = 0;
      ctx.fillStyle = p.color;
      if (!p.flash && !heavy) {
        ctx.globalAlpha = alpha * 0.45;
        drawRect(p.px, p.py, p.size, p.size);
      }
      ctx.globalAlpha = p.flash ? (alpha > 1 ? 1 : alpha) : alpha;
      if (p.flash) drawRect(p.x - 3, p.y - 3, p.size + 6, p.size + 6);
      else drawRect(p.x, p.y, p.size, p.size);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.font = '700 16px sans-serif';
    ctx.textAlign = 'center';
    for (i = 0; i < floaters.length; i++) {
      var fl = floaters[i];
      ctx.globalAlpha = Math.max(0, fl.life / fl.max);
      ctx.fillStyle = fl.color;
      ctx.fillText(fl.text, Math.round(fl.x), Math.round(fl.y));
    }
    ctx.globalAlpha = 1;
  }

  function syncHud() {
    if (gameMode !== 'classic') { syncHudLevel(); return; }
    scoreEl.textContent = String(score);
    bestEl.textContent = String(bestScore);
    var i;
    for (i = 0; i < vmarks.length; i++) {
      var on = villagers[i] && villagers[i].state !== 'gone';
      vmarks[i].className = on ? 'vmark on' : 'vmark';
      vmarks[i].style.background = on ? villagers[i].color : '';
    }
    for (i = 0; i < hmarks.length; i++) {
      hmarks[i].className = i < integrity ? 'hmark on' : 'hmark';
    }
    hudEl.hidden = phase === 'title';
    stageEl.setAttribute('data-phase', phase);
  }

  function pointFromEvent(e) {
    var rect = canvas.getBoundingClientRect();
    if (!rect.width) return shipX;
    return ((e.clientX - rect.left) / rect.width) * W;
  }

  var STICK_DEAD = 8;

  function stickLimit(rect) {
    return Math.max(STICK_DEAD + 1, rect.width / 2 - 18);
  }

  function stickCurve(press) {
    var sign = press < 0 ? -1 : 1;
    var mag = Math.abs(press);
    if (mag > 1) mag = 1;
    return sign * mag * mag;
  }

  function stickAxis(clientX) {
    if (!stickEl) return 0;
    var rect = stickEl.getBoundingClientRect();
    var dx = clientX - (rect.left + rect.width / 2);
    if (Math.abs(dx) <= STICK_DEAD) return 0;
    var span = stickLimit(rect) - STICK_DEAD;
    var mag = (Math.abs(dx) - STICK_DEAD) / span;
    if (mag > 1) mag = 1;
    return stickCurve(dx < 0 ? -mag : mag);
  }

  function sliderHold(err, top) {
    var fullAt = 140;
    var press = Math.abs(err) / fullAt;
    if (press > 1) press = 1;
    var desired = stickCurve(err < 0 ? -press : press) * top;
    var accel = top / MECH_EASE;
    if (accel < 1) accel = 1;
    var stopDist = (mechVel * mechVel) / (2 * accel);
    if (mechVel * err < 0 && Math.abs(err) > 8) return (err < 0 ? -1 : 1) * top;
    if (Math.abs(err) <= stopDist + 8) return 0;
    return desired;
  }

  function placeThumb(clientX) {
    if (!stickEl || !stickThumbEl) return;
    var rect = stickEl.getBoundingClientRect();
    var dx = clientX - (rect.left + rect.width / 2);
    var limit = stickLimit(rect);
    if (dx > limit) dx = limit;
    if (dx < -limit) dx = -limit;
    stickThumbEl.style.transform = 'translateX(' + dx + 'px)';
  }

  function onStickDown(e) {
    if (phase !== 'play' || botMode || gameMode === 'classic') return;
    if (stickPointer !== null) return;
    stickPointer = e.pointerId;
    stickTouch = true;
    stickDir = stickAxis(e.clientX);
    if (stickEl) stickEl.classList.add('held');
    placeThumb(e.clientX);
    try { stickEl.setPointerCapture(e.pointerId); } catch (err) {}
    e.preventDefault();
    e.stopPropagation();
  }

  function onStickMove(e) {
    if (e.pointerId !== stickPointer) return;
    stickDir = stickAxis(e.clientX);
    placeThumb(e.clientX);
  }

  function endStick(e) {
    if (e.pointerId !== stickPointer) return false;
    stickPointer = null;
    stickTouch = false;
    stickDir = 0;
    if (stickEl) stickEl.classList.remove('held');
    if (stickThumbEl) stickThumbEl.style.transform = '';
    return true;
  }

  function rightHalfTap(e) {
    if (!stageEl) return false;
    if (e.target && e.target.closest && e.target.closest('#stick, #mute, #pause, #actions, #overlay')) return false;
    var rect = stageEl.getBoundingClientRect();
    if (!rect.width) return false;
    return e.clientX >= rect.left + rect.width / 2;
  }

  function onPointerDown(e) {
    if (phase !== 'play' || botMode) return;
    if (gameMode !== 'classic') {
      if (wideLayout) return;
      if (!rightHalfTap(e)) return;
      e.preventDefault();
      ensureAudio();
      fireNet();
      return;
    }
    if (pointerId !== null) return;
    pointerId = e.pointerId;
    pointerHeld = true;
    pointerTarget = clamp(pointFromEvent(e), minX(), maxX());
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    e.preventDefault();
  }

  function onPointerMove(e) {
    if (e.pointerId !== pointerId) return;
    pointerTarget = clamp(pointFromEvent(e), minX(), maxX());
  }

  function onPointerUp(e) {
    if (endStick(e)) return;
    if (e.pointerId !== pointerId) return;
    pointerId = null;
    pointerHeld = false;
  }

  function moveKey(k) {
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') return 'left';
    if (k === 'ArrowRight' || k === 'd' || k === 'D') return 'right';
    return '';
  }

  function onKeyDown(e) {
    var mk = moveKey(e.key);
    if (mk && phase === 'play' && !botMode) {
      if (mk === 'left') keyLeft = true;
      else keyRight = true;
      e.preventDefault();
    }
    if ((e.key === 'Enter' || e.key === ' ') && phase !== 'play') {
      if (e.target && e.target.id === 'mute') return;
      if (gameMode !== 'classic') {
        if (e.target && (e.target.id === 'action-levels' || e.target.id === 'action-next')) return;
        if (e.target && e.target.classList && e.target.classList.contains('level-card')) return;
        e.preventDefault();
        if (phase === 'select') {
          var card = levelListEl && levelListEl.querySelector('.level-card.playable');
          if (card) card.click();
        } else if (!actionBtn.hidden && !actionBtn.disabled) actionBtn.click();
        return;
      }
      e.preventDefault();
      actionBtn.click();
      return;
    }
    if (phase === 'play' && !botMode && (e.key === 'f' || e.key === 'F' || e.key === 'z' || e.key === 'Z')) {
      keyFire = true;
      e.preventDefault();
    }
    if (phase === 'play' && (e.key === ' ' || e.key === 'n' || e.key === 'N')) {
      e.preventDefault();
      if (gameMode !== 'classic' && !botMode) fireNet();
    }
    if (gameMode !== 'classic') return;
    if (!testMode || phase !== 'play' || e.repeat) return;
    if (e.key === '1') spawnFalling('low');
    else if (e.key === '2') spawnFalling('mid');
    else if (e.key === '3') spawnFalling('high');
    else if (e.key === 'h' || e.key === 'H') debugSpawn('hook', { holding: true });
    else if (e.key === 's' || e.key === 'S') debugSpawn('shell', { holding: true });
    else if (e.key === 'j' || e.key === 'J') debugSpawn('shard', { holding: true });
    else if (e.key === 'r' || e.key === 'R') debugSpawn('rain', {});
    else if (e.key === 't' || e.key === 'T') debugSpawn('dart', {});
    else if (e.key === 'b' || e.key === 'B') debugSpawn('bomb', {});
    else if (e.key === 'u' || e.key === 'U') hurtNow();
    else if (e.key === 'w' || e.key === 'W') wipeAll();
    else if (e.key === 'n' || e.key === 'N') setCatches(19);
    else if (e.key === 'f' || e.key === 'F') freeze = !freeze;
  }

  function onKeyUp(e) {
    var mk = moveKey(e.key);
    if (mk === 'left') keyLeft = false;
    if (mk === 'right') keyRight = false;
    if (e.key === 'f' || e.key === 'F' || e.key === 'z' || e.key === 'Z') keyFire = false;
  }

  function spawnFalling(band, x) {
    var v = null;
    var i;
    for (i = 0; i < villagers.length; i++) {
      if (villagers[i].state === 'walk') { v = villagers[i]; break; }
    }
    if (!v) return 0;
    v.state = 'fall';
    v.targeted = false;
    v.safe = 0;
    v.vy = 0;
    v.x = (typeof x === 'number') ? x : shipX;
    var third = GROUND / 3;
    if (band === 'high') v.y = third * 0.45;
    else if (band === 'mid') v.y = third * 1.5;
    else v.y = third * 2.35;
    v.prevY = v.y - 1;
    v.band = bandFor(v.y);
    return v.band;
  }

  function debugSpawn(kind, opts) {
    opts = opts || {};
    var x = typeof opts.x === 'number' ? opts.x : shipX;
    var y = typeof opts.y === 'number' ? opts.y : (kind === 'dart' ? SHIP_Y - 160 : 280);
    if (kind === 'bomb') {
      bombs.push({
        x: x,
        y: typeof opts.y === 'number' ? opts.y : SHIP_Y - 110,
        prevY: SHIP_Y - 110,
        w: 10,
        h: 12,
        vy: BOMB_SPEED,
        gone: false
      });
      return true;
    }
    if (kind === 'dart') {
      aliens.push(makeAlien('dart', {
        x: x,
        y: y,
        state: 'dive',
        aimX: typeof opts.aimX === 'number' ? opts.aimX : x,
        age: typeof opts.age === 'number' ? opts.age : 0.9,
        hp: 1,
        maxHp: 1
      }));
      return true;
    }
    if (kind === 'rain') {
      aliens.push(makeAlien('rain', {
        x: typeof opts.x === 'number' ? opts.x : 80,
        y: 118,
        state: 'patrol',
        hp: 2,
        maxHp: 2,
        vx: 95,
        bombCd: typeof opts.bombCd === 'number' ? opts.bombCd : 0.15
      }));
      return true;
    }
    var holding = opts.holding !== false;
    var v = null;
    var i;
    if (holding) {
      for (i = 0; i < villagers.length; i++) {
        if (villagers[i].state === 'walk') { v = villagers[i]; break; }
      }
    }
    var hp = kind === 'shell' ? (opts.hp || 2) : 1;
    var riseTime = kind === 'shell' ? 7 : kind === 'shard' ? 6 : 5.5;
    var a = makeAlien(kind, {
      x: x,
      y: y,
      state: 'rise',
      hp: hp,
      maxHp: hp,
      approach: kind === 'shell' ? SHELL_APPROACH : kind === 'shard' ? SHARD_APPROACH : HOOK_APPROACH,
      riseTime: riseTime,
      riseVy: typeof opts.riseVy === 'number' ? opts.riseVy : (y + 32) / riseTime
    });
    if (v) {
      v.state = 'carried';
      v.targeted = true;
      v.x = x;
      v.y = y + 22;
      v.prevY = v.y;
      a.hold = v;
      a.target = v;
    }
    aliens.push(a);
    return true;
  }

  function clearField() {
    aliens.length = 0;
    shots.length = 0;
    bombs.length = 0;
    fragments.length = 0;
    clearParts();
    floaters.length = 0;
    dodgeWatch = null;
    var i;
    for (i = 0; i < villagers.length; i++) {
      var v = villagers[i];
      v.targeted = false;
      v.safe = 0;
      if (v.state !== 'gone') {
        v.state = 'walk';
        v.x = v.homeX;
        v.y = WALK_Y;
        v.vy = 0;
        v.band = 0;
      }
    }
  }

  function setCatches(n) {
    catches = n;
    if (n >= 4) {
      spawnedFirst = true;
      spawnedSecond = true;
    }
  }

  function hurtNow() {
    invuln = 0;
    if (gameMode !== 'classic') { hurtShipLevel(true); return; }
    hurtShip();
  }

  function keepWalkers(n) {
    var kept = 0;
    var i;
    for (i = 0; i < villagers.length; i++) {
      var v = villagers[i];
      if (kept < n) {
        v.state = 'walk';
        v.targeted = false;
        v.safe = 0;
        v.x = v.homeX;
        v.y = WALK_Y;
        v.vy = 0;
        kept += 1;
      } else {
        v.state = 'gone';
        v.targeted = false;
      }
    }
    for (i = 0; i < aliens.length; i++) aliens[i].hold = null;
  }

  function wipeAll() {
    var i;
    for (i = 0; i < villagers.length; i++) {
      villagers[i].state = 'gone';
      villagers[i].targeted = false;
    }
    for (i = 0; i < aliens.length; i++) aliens[i].hold = null;
  }

  function stressParticles() {
    var i;
    var kinds = ['hook', 'shell', 'shard', 'rain', 'dart'];
    for (i = 0; i < 5; i++) firework(40 + i * 70, 180 + (i % 2) * 40, kinds[i]);
    while (burstQ.length) flushBursts(80);
    return partLive.length;
  }

  function snapshot() {
    var snap = {
      phase: phase,
      time: Math.round(time * 1000) / 1000,
      score: score,
      bestScore: bestScore,
      bestTime: bestTime,
      catches: catches,
      integrity: integrity,
      invuln: Math.round(invuln * 1000) / 1000,
      shipX: Math.round(shipX * 10) / 10,
      muted: muted,
      freeze: freeze,
      particles: partLive.length,
      seed: currentSeed,
      emptyKills: emptyKills,
      shakeMag: shakeMag,
      shakeT: Math.round(shakeT * 1000) / 1000,
      shots: shots.length,
      villagers: villagers.map(function (v) {
        return {
          id: v.id,
          state: v.state,
          yard: v.yard,
          x: Math.round(v.x * 10) / 10,
          y: Math.round(v.y * 10) / 10,
          band: v.band
        };
      }),
      aliens: aliens.map(function (a) {
        return {
          kind: a.kind,
          state: a.state,
          x: Math.round(a.x * 10) / 10,
          y: Math.round(a.y * 10) / 10,
          hp: a.hp,
          cracked: a.cracked,
          hold: !!a.hold
        };
      }),
      bombs: bombs.map(function (b) {
        return { x: Math.round(b.x * 10) / 10, y: Math.round(b.y * 10) / 10 };
      }),
      fragments: fragments.map(function (f) {
        return { x: Math.round(f.x * 10) / 10, y: Math.round(f.y * 10) / 10 };
      }),
      overlay: overlayEl.hidden ? '' : titleEl.textContent,
      button: actionBtn.textContent,
      bot: botEl.textContent,
      hint: !hintEl.hidden && !hintEl.classList.contains('gone')
    };
    if (gameMode !== 'classic') attachLevelSnap(snap);
    return snap;
  }

  function pauseLoop() {
    rafOn = false;
    if (rafId) cancelAnimationFrame(rafId);
  }

  function resumeLoop() {
    if (rafOn) return;
    rafOn = true;
    lastTs = 0;
    acc = 0;
    rafId = window.requestAnimationFrame(loop);
  }

  function fastForward(seconds) {
    var n = Math.max(0, Math.round(seconds / STEP));
    var i;
    var prev = allowSound;
    pauseLoop();
    allowSound = false;
    for (i = 0; i < n; i++) {
      backdropTime += STEP;
      if (phase === 'play') update(STEP);
      else updatePresentation(STEP);
    }
    allowSound = prev;
    draw();
    syncHud();
  }

  function loop(ts) {
    if (!rafOn) return;
    if (!lastTs) lastTs = ts;
    var delta = (ts - lastTs) / 1000;
    lastTs = ts;
    if (delta < 0) delta = 0;
    if (delta > 0.1) delta = 0.1;
    backdropTime += delta;
    acc += delta;
    var steps = 0;
    while (acc >= STEP && steps < 6) {
      if (phase === 'play') update(STEP);
      else updatePresentation(STEP);
      acc -= STEP;
      steps += 1;
    }
    draw();
    syncHud();
    rafId = window.requestAnimationFrame(loop);
  }

  var mi;
  for (mi = 0; mi < 6; mi++) {
    var vm = document.createElement('span');
    vm.className = 'vmark on';
    villageEl.appendChild(vm);
    vmarks.push(vm);
  }
  for (mi = 0; mi < 3; mi++) {
    var hm = document.createElement('span');
    hm.className = 'hmark on';
    hullEl.appendChild(hm);
    hmarks.push(hm);
  }

  makeVillagers();
  if (gameMode !== 'classic') {
    saveData = loadSave();
    applyStoredBest();
  }
  if (gameMode === 'locked') showLocked(lockedLevel);
  else showTitle();
  updateMute();
  checkTurn();
  layoutStage();

  actionBtn.addEventListener('click', function () {
    ensureAudio();
    if (paused) { resumePlay(); return; }
    if (gameMode !== 'classic') { onLevelClick(); return; }
    resetRound();
  });
  bindLevelUi();
  muteBtn.addEventListener('pointerdown', function (e) {
    e.stopPropagation();
    e.preventDefault();
  });
  muteBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    ensureAudio();
    muted = !muted;
    updateMute();
  });
  function moveHint() {
    if (!hintEl) return;
    hintEl.textContent = wideLayout
      ? 'Hold the slider to move and shoot. Press NET to throw.'
      : 'Slide the left control. Tap the right side to throw the net.';
  }

  function updateControlUi() {
    moveHint();
    if (gameMode !== 'classic') syncHud();
  }

  function showPause() {
    if (gameMode === 'classic' || phase !== 'play' || ended || paused || botMode) return;
    paused = true;
    pauseLoop();
    overlayEl.hidden = false;
    titleEl.className = 'compact';
    titleEl.textContent = 'Paused';
    line1El.textContent = '';
    line1El.className = '';
    line2El.textContent = '';
    statsEl.textContent = '';
    actionBtn.hidden = false;
    actionBtn.textContent = 'Resume';
    if (levelsBtn) levelsBtn.hidden = true;
    if (nextBtn) nextBtn.hidden = true;
    if (levelListEl) levelListEl.hidden = true;
    updateControlUi();
    syncHud();
  }

  function resumePlay() {
    if (!paused) return;
    paused = false;
    overlayEl.hidden = true;
    titleEl.textContent = '';
    actionBtn.textContent = 'Play';
    updateControlUi();
    syncHud();
    resumeLoop();
  }

  updateControlUi();
  if (pauseBtn) {
    pauseBtn.addEventListener('pointerdown', function (e) { e.stopPropagation(); e.preventDefault(); });
    pauseBtn.addEventListener('click', function (e) { e.stopPropagation(); showPause(); });
  }
  if (netBtn) {
    netBtn.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (phase !== 'play' || botMode || paused) return;
      netBtn.classList.add('pressed');
      ensureAudio();
      fireNet();
    });
    netBtn.addEventListener('pointerup', function () { netBtn.classList.remove('pressed'); });
    netBtn.addEventListener('pointercancel', function () { netBtn.classList.remove('pressed'); });
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  if (stickEl) stickEl.addEventListener('pointerdown', onStickDown);
  if (dockEl) dockEl.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onStickMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('resize', function () {
    checkTurn();
    layoutStage();
  });
  window.addEventListener('orientationchange', function () {
    checkTurn();
    layoutStage();
  });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', function () {
      checkTurn();
      layoutStage();
    });
    window.visualViewport.addEventListener('scroll', layoutStage);
  }
  document.addEventListener('touchmove', function (e) { e.preventDefault(); }, { passive: false });
  document.addEventListener('gesturestart', function (e) { e.preventDefault(); }, { passive: false });
  document.addEventListener('wheel', function (e) { e.preventDefault(); }, { passive: false });
  window.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  if (botMode) {
    window.setTimeout(function () {
      if (gameMode === 'classic') {
        if (phase === 'title') actionBtn.click();
        return;
      }
      if (gameMode === 'locked') return;
      bootLevelBot();
    }, 400);
  }

  if (testMode) {
    window.__lifeline = {
      snapshot: snapshot,
      start: function () {
        if (gameMode === 'classic') { actionBtn.click(); return; }
        if (gameMode === 'locked') return;
        if (phase === 'title') { showSelect(); return; }
        if (phase === 'select') { beginLevel(chosenLevel || 1); return; }
        if (!actionBtn.hidden && !actionBtn.disabled) actionBtn.click();
      },
      fastForward: fastForward,
      pause: pauseLoop,
      resume: resumeLoop,
      setShipX: function (x) {
        pointerHeld = false;
        shipX = clamp(x, minX(), maxX());
      },
      holdAt: function (x) {
        pointerHeld = true;
        stickDir = 0;
        pointerTarget = clamp(x, minX(), maxX());
      },
      releasePointer: function () { pointerHeld = false; stickDir = 0; },
      spawnFalling: spawnFalling,
      spawnAlien: debugSpawn,
      clearField: clearField,
      freezeSpawns: function (on) { freeze = !!on; },
      setCatches: setCatches,
      setSeed: function (n) { baseSeed = (Math.abs(n) || 1) >>> 0; roundIndex = 0; },
      hurt: hurtNow,
      wipe: wipeAll,
      keepWalkers: keepWalkers,
      stressParticles: stressParticles,
      fireNet: fireNet,
      placeChute: function (x, y) {
        if (!humans.length) return false;
        var h = humans[0];
        h.state = 'chute';
        h.x = x;
        h.y = y;
        h.prevY = y;
        h.vx = 0;
        return true;
      },
      setLevel: function (n) { chosenLevel = Math.floor(n) || 1; },
      skipToWave: skipToWave,
      spawnCarrier: testSpawnCarrier,
      spawnDart: testSpawnDart,
      resetSave: resetSave,
      peekSave: peekSave
    };
  }

  rafId = window.requestAnimationFrame(loop);
})();
