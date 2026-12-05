/* Lifeline
   Original one-thumb rescue game. All art is drawn here. Tones are generated
   after the first tap. No remote addresses and no downloaded files.

   Query flags are for review. They are not buttons on the title screen.
   Empty query string: none of these helpers run.

   ?bot=idle
     After a short beat the page presses Play, then never moves the ship.
     Auto-fire stays on. That is a game rule, not a player action.
   ?bot=fixed
     Presses Play, then slides back and forth. One full field width takes
     about 2.5 seconds. It reverses at the edges and does not react.
   ?bot=chase
     Presses Play, then slides toward the nearest falling villager. If nobody
     is falling, it slides toward the nearest carrier that is holding a
     villager. It never steps aside for bombs, Darts, or fragments.
   ?bot=stall
     Presses Play, then stays under the newest Hook that has not grabbed yet
     and shoots it on the way in. It does not chase falls and it does not dodge.
   ?bot=laststand
     Presses Play, then sits under the last walking villager, or under the
     villager the newest empty Hook is aiming at. It shoots what flies over
     that spot and steps aside for bombs and Darts. It does not go after a
     falling friend.
   ?bot=react
     Same rescue path as chase. If a bomb, a Dart, or a fragment is about to
     hit the ship or the rescue lane, it steps aside until that threat has
     passed, then goes back to the rescue.
   ?seed=12345
     Pins the first round's random seed so a review can repeat a round.
     The next Play again on that page uses the next seed in the same series.
     With no seed flag, each visit picks a seed from the clock.
   ?test=1
     Desk helpers on window.__lifeline. Off when the query string is empty.
     snapshot()
       Read-only state: phase, time, score, bestScore, bestTime, catches,
       integrity, shipX, villagers, aliens, bombs, fragments, shots,
       particles, shake, muted, overlay text, bot line.
     start()
       Press the Play or Play again button.
     fastForward(seconds)
       Advance the round in fixed 1/60 second steps. Silent while it runs.
       Pauses the live frame loop so the steps are not applied twice.
     pause() / resume()
       Stop or start the live frame loop.
     setShipX(x) / holdAt(x) / releasePointer()
       Place the ship, or hold a drag target, for a human-controlled round.
     spawnFalling(band, x)
       Turn one walking villager into a fall. band is high, mid, or low.
       x defaults to the ship. Returns the point value of that drop.
     spawnAlien(kind, options)
       kind is hook, shell, shard, dart, rain, or bomb.
       options.x, options.y, options.holding (default true for carriers),
       options.hp, options.riseVy, options.aimX, options.bombCd.
     clearField()
       Remove ships, shots, bombs, fragments, and particles. Walking and
       lost villagers stay; carried or falling villagers go back to walking
       unless they were already lost.
     freezeSpawns(on)
       Stop new aliens from appearing. Existing ones keep moving.
     setCatches(n)
       Set this round's catch count. Values of 4, 8, 10, and 12 are the
       gates for Dart, Shell, Rain, and Shard.
     setSeed(n)
       Pin the series used for the next Play or Play again.
     hurt()
       Spend one integrity immediately.
     wipe()
       Mark every villager lost. The round ends on the next step.
     keepWalkers(n)
       Leave n villagers walking and mark the rest lost, without ending
       the round until the next step. Used to review a late camp.
     stressParticles()
       Spawn several firework bursts and return the particle count.
       The count stays at or under 500.
     Keys during a test round, ignored when the key is repeating:
       1, 2, 3  falling villager, low / mid / high, above the ship
       H shell-free hook, S shell, J shard, R rain, T dart, B bomb
       U hurt, W wipe, N set catches to 19, F toggle spawn freeze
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
  var VIS_HALF = 23;
  var MOVE_SPEED = 0.75 * W;
  var FIRE_EVERY = 1 / 6;
  var SHOT_SPEED = SHIP_TOP / 0.55;
  var V_GRAV = 400;
  var HOVER_GAP = 118;
  var P_GRAV = 720;
  var PART_CAP = 500;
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

  var PALETTE = {
    hook: ['#ff2d95', '#ffd0e6', '#ff7ad2', '#fff6ea'],
    dart: ['#ff7a1a', '#ffd2a8', '#ffc233', '#fff6ea'],
    shell: ['#d07bff', '#f4d9ff', '#8a4fd6', '#fff6ea'],
    shard: ['#c6ff3a', '#f4ffd0', '#2ef5e6', '#fff6ea'],
    rain: ['#7af6ff', '#e7fdff', '#2ef5e6', '#fff6ea'],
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
  var botName = params.get('bot');
  var botMode = (botName === 'idle' || botName === 'fixed' || botName === 'react' || botName === 'chase' || botName === 'stall' || botName === 'laststand') ? botName : '';
  var testMode = params.get('test') === '1';
  var seedText = params.get('seed');
  var baseSeed = (seedText && /^-?\d+$/.test(seedText)) ? (Math.abs(parseInt(seedText, 10)) || 1) : ((Date.now() % 1000000000) || 1);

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
  var turnEl = document.getElementById('turn');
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
    titleEl.textContent = 'Lifeline';
    line1El.textContent = 'Shoot the ship, catch the friend.';
    line2El.textContent = "Don't let them vanish into the sky.";
    statsEl.textContent = '';
    actionBtn.textContent = 'Play';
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
      var size = job.chunky ? (5 + Math.floor(rnd() * 4)) : (job.big ? (4 + Math.floor(rnd() * 4)) : (3 + Math.floor(rnd() * 2)));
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

  function burst(x, y, colors, count, big, chunky, lifeOverride) {
    burstQ.push({
      x: x,
      y: y,
      colors: colors,
      left: count,
      big: big,
      chunky: chunky,
      lifeOverride: lifeOverride || 0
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

  function bodyOf(a) {
    if (a.kind === 'hook') return { w: 32, h: 40 };
    if (a.kind === 'dart') return { w: 20, h: 44 };
    if (a.kind === 'shell') return { w: 56, h: 34 };
    if (a.kind === 'shard') return { w: 30, h: 30 };
    return { w: 76, h: 22 };
  }

  function hitsPlayer(x, y, w, h) {
    return Math.abs(x - shipX) * 2 < (w + 26) && Math.abs(y - SHIP_Y) * 2 < (h + 14);
  }

  function hurtShip() {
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

  function update(dt) {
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

  function checkTurn() {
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
      drawRect(s.x, s.y, s.size, s.size);
    }
    ctx.globalAlpha = 1;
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

  function drawGround() {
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
    } else if (a.kind === 'dart') {
      ctx.fillStyle = '#ff7a1a';
      drawRect(x - 3, y - 18, 6, 28);
      drawRect(x - 12, y - 10, 9, 5);
      drawRect(x + 3, y - 10, 9, 5);
      ctx.fillStyle = '#fff6ea';
      drawRect(x - 2, y + 8, 4, 8);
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
    }
  }

  function drawPlayer() {
    if (invuln > 0 && Math.floor(invuln * 16) % 2 === 0) return;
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
    fitCanvas();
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

  function onPointerDown(e) {
    if (phase !== 'play' || botMode) return;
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
      e.preventDefault();
      actionBtn.click();
      return;
    }
    if (phase === 'play' && e.key === ' ') e.preventDefault();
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
    return {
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
  showTitle();
  updateMute();
  checkTurn();
  fitCanvas();

  actionBtn.addEventListener('click', function () {
    ensureAudio();
    resetRound();
  });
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
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('resize', function () {
    checkTurn();
    fitCanvas();
  });
  window.addEventListener('orientationchange', function () {
    checkTurn();
    fitCanvas();
  });
  document.addEventListener('touchmove', function (e) { e.preventDefault(); }, { passive: false });
  document.addEventListener('gesturestart', function (e) { e.preventDefault(); }, { passive: false });
  document.addEventListener('wheel', function (e) { e.preventDefault(); }, { passive: false });
  window.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  if (botMode) {
    window.setTimeout(function () {
      if (phase === 'title') actionBtn.click();
    }, 400);
  }

  if (testMode) {
    window.__lifeline = {
      snapshot: snapshot,
      start: function () { actionBtn.click(); },
      fastForward: fastForward,
      pause: pauseLoop,
      resume: resumeLoop,
      setShipX: function (x) {
        pointerHeld = false;
        shipX = clamp(x, minX(), maxX());
      },
      holdAt: function (x) {
        pointerHeld = true;
        pointerTarget = clamp(x, minX(), maxX());
      },
      releasePointer: function () { pointerHeld = false; },
      spawnFalling: spawnFalling,
      spawnAlien: debugSpawn,
      clearField: clearField,
      freezeSpawns: function (on) { freeze = !!on; },
      setCatches: setCatches,
      setSeed: function (n) { baseSeed = (Math.abs(n) || 1) >>> 0; roundIndex = 0; },
      hurt: hurtNow,
      wipe: wipeAll,
      keepWalkers: keepWalkers,
      stressParticles: stressParticles
    };
  }

  rafId = window.requestAnimationFrame(loop);
})();
