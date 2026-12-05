# Game brief

Fill this in before anyone builds. One game at a time. Copy this file into the GitHub issue. Do not build from a blank page.

Status: built. Levi picked Lifeline on December 4, 2026. He has not played it yet. The owner approved these fixes from the independent review. The rules below are the v1 defaults. Later changes are listed next. Do not merge without owner approval.

## v1.1 changes

- Sitting under every Hook and shooting it before the grab is no longer a safe stall. Empty kills make the next carrier arrive sooner and from the side, and Darts and Rain join the attack.
- Rain joins at about 10 catches. Darts dive in from the sides. Spawn pace and speed rise as the round goes on, up to a cap.
- Kills throw a large bright pixel firework in that ship's colors. The cubes fly out, then fall. A Shard split is a bigger burst. The particle pool holds 500.
- Each round varies timing, spawn side, and which unlocked ship appears, from a seeded random series. `?seed=` repeats a round.
- New review hooks: `?bot=chase` (rescue, no dodging) and `?bot=stall` (camp the newest Hook). `?bot=react` still rescues and also dodges.
- The mute control reads Sound on or Sound off.

## v1.2 changes

- After the early Hooks, Darts and Rain keep arriving even when no carrier is left in the sky. A camper who shoots every Hook before the grab is still attacked.
- If about 16 seconds pass with no catch, hazard ships arrive faster and move faster until the round turns.

- Name: Lifeline
- Folder name (`games/<slug>/`, lowercase letters, numbers, and hyphens): `games/lifeline/`
- One sentence, what the player does: Slide a ship along the ground, shoot the alien spaceships that carry villagers up, and catch the villagers as they fall.
- Who it is for: Someone who wants a fair, colorful, one-thumb arcade game on an iPhone, understood in one look, with no ads and no pay-to-win.
- How a round starts: A title screen shows the name, one short rule, and a large Play button. Play places the player ship in the horizontal center, just above the ground, with 3 ship integrity, 6 villagers walking in the left and right yards, score 0, and wave 1 (Hooks only). After a short beat, the first Hook appears and heads for a side-yard villager.
- How the round ends (game over): The round ends when no villagers are left (all have been carried off the top or have hit the ground uncaught), or when ship integrity reaches 0. The game-over overlay says “They’re gone!” or “Ship down!” to match the last cause, shows this round’s score and the best score of this page visit, and offers a large Play again button.
- How the player starts again without reloading the page: Tap Play again. The sky resets as a new round (ship centered, 3 integrity, 6 villagers, score 0, Hooks only, all ships and particles cleared). The best score and best clear time of this visit stay. No page reload.
- Touch controls (what a finger does). No hover-only controls: One finger plays the whole game. Tap Play or Play again to start. Press and drag anywhere on the play field: the ship slides left and right to follow the finger’s horizontal position, clamped to the field. The ship does not move up or down. Lift to leave the ship where it is. It does not drift or coast. The ship shoots upward by itself during a round; there is no fire button. Extra fingers are ignored. Buttons are at least 44 by 44 CSS pixels. Nothing requires a mouse or a hover. A mute control, if sound is present, is a separate 44 by 44 target and must not move the ship.
- Keyboard on desktop (extra, not required to play): During a round, the Left and Right arrow keys and the A and D keys slide the ship. Key-hold repeats movement at the same speed as a drag. Keyboard does nothing on the title or overlay screens except that Enter or Space may activate Play or Play again when that button is showing. A mouse drag may work for a desk review, but a finger must be enough for a full session.
- What a finished play session looks like, from start to game over to restart: Open the page, read the title, tap Play, slide under falling villagers after shooting the ships that carry them, either lose the village or the ship or catch 20 villagers and see “Village saved!”, read the score, tap Play again, and start a new round on the same page. A first run may last about 30 to 90 seconds. A practiced run should be able to reach the win in about 1 to 3 minutes. There is no clock that ends the round by itself.
- Original art and sound to make (no copied art, no downloaded libraries): Draw everything in code (canvas, and optional original SVG in this folder). Use only system fonts (sans-serif). Look: a dark night sky (deep indigo to near-black) with sparse original pixel stars, and bright, saturated neon shapes — magenta, cyan, lime, tangerine, and electric violet — with a chunky voxel or pixel look (ships, villagers, and shots built from filled rectangles with hard edges, not smooth painterly art). The player ship is a distinct warm gold or bright cyan so it is never confused with an alien. The ground is a simple neon-lit village strip (block lamps or tiny houses, kept minimal). When any alien ship is destroyed, it explodes apart into many square pixel particles that burst outward like a firework, then fall with gravity and fade, with a short, small screen shake. Villager splat and player-hit sparks are smaller, distinct bursts. No competitor names, logos, ship silhouettes, level layouts, or distinctive copied looks. Resogun is a feel reference only: bright neon, chunky pixels, and firework-like explosions. Copy no Resogun assets, names, ship designs, levels, sounds, or code. Do not copy Defender, Choplifter, cow-abduction games, or any other existing title. Sound is optional and, if present, must be short tones generated in code (Web Audio) after the first tap: a tiny tick for a shot, a short burst for an explosion, a bright ding for a catch, a low thud for a splat or a villager lost off the top, a warning blip when the player is hit, and a short descending pair for game over. No music, no audio files, no downloaded libraries. The game is fully playable muted, and a mute toggle is required if tones play by default.
- What this version will not include: Free two-axis flight, wrapping or side-scrolling maps, a fire button, power-ups, a sixth enemy type, elite variants, or a boss; accounts, ads, energy bars, purchases, or tracking; an online leaderboard; a physics library or any other dependency; music or downloaded fonts and art; a tutorial level or a settings screen beyond mute; landscape-first layout; keyboard or mouse as the only way to play; Godot, a native iOS build, or any video-capture pipeline; copying any Resogun or other competitor art, names, ships, levels, or code. Saving the best score after the page is closed is not required.
- Done when: the playable-prototype checks in `docs/TASK0_LITE.md` are all true, the acceptance checks in this brief all pass (including the idle-bot and fixed-pattern-bot checks, which the independent reviewer runs), and Levi has played it on his iPhone.

---

## Core loop

1. Six glowing villagers walk on the ground in a left yard and a right yard. They do not cross the middle third of the ground.
2. Alien ships enter from the top or sides. Hooks (and later Shells and Shards) pick a villager, carry them upward, and will steal them if they reach the top of the screen.
3. The player’s ship stays on a rail just above the ground, slides left and right, and shoots upward by itself.
4. Shooting a ship that is carrying a villager destroys that ship (or cracks a Shell on the first hit) and the villager falls. Slide underneath and catch them, or they are lost when they hit the ground.
5. A caught villager returns to their yard and can be grabbed again. A lost villager is gone for the rest of the round.
6. Repeat until 20 villagers have been caught in this round (win), or until the village is empty or the player’s ship is down (game over).

## The rescue and height rule

The fun is the rescue: pop the ship, watch the friend fall, and dive under them. Catching is automatic when a falling villager meets the ship’s catch bay (the top of the ship, with about 12 CSS pixels of forgiveness). There is no extra catch button.

Score depends on how high the villager was when their carrier was destroyed, not on how late the catch is:

| Height of the villager at the moment the carrier is destroyed | Points for a successful catch |
|---|---|
| Low (bottom third of the sky) | 1 |
| Mid (middle third) | 2 |
| High (top third) | 3 |

A missed catch or a villager carried off the top scores nothing and that villager is lost. Destroying a ship that is not carrying a villager scores 0 points; the firework is the reward. This keeps points tied to rescues, and makes waiting for a higher catch a real gamble.

Falling uses simple gravity (a constant downward acceleration, not a physics engine). A villager dropped from the low third is easy to reach. A villager dropped from the high third takes long enough to need a clear slide, and can be lost if a bomb or a Dart gets in the way.

## Controls, in more detail

- The game is designed for portrait iPhone Safari, one thumb.
- The target viewport is 390 by 844 CSS pixels. The sky, the ground, the player ship, villagers, the score, villager marks, integrity marks, and the current buttons must all be visible with no scrolling. Pad the top with the phone’s safe area so the score is not hidden under a notch.
- Dragging uses pointer events (or touch events) on the play field. The ship’s x follows the finger, clamped so the ship stays fully on screen. Its y is fixed.
- Ignore a second finger. Do not scroll, bounce, or pinch-zoom the page during play.
- If the phone is turned sideways, letterbox the same portrait field, or show a short “turn your phone” message. Do not break the layout or require a mouse.
- Keyboard and mouse are extras for a desk review, as described above. They must not be the only way to play.

## Player ship

- Starts each round in the horizontal center, just above the ground.
- Move speed is about 0.75 screen-widths per second, so a slide from one edge to the other takes a little more than one second.
- Auto-fire: a narrow neon shot every 1/6 of a second, traveling from the ship to the top in about 0.55 seconds, dealing 1 hit. Shots that leave the top are removed.
- The catch bay is a little wider than the visible ship (about 12 CSS pixels of forgiveness). The damage hitbox is a little smaller than the visible ship, so a near miss by a bomb or Dart feels fair.
- After taking a hit, the ship flashes and is invincible for 0.8 seconds.
- Three integrity marks. A bomb, a Dart impact, or a Shard fragment impact costs 1 integrity. Villagers never damage the ship.

## Villagers

- A round starts with 6 villagers: 3 in the left yard, 3 in the right yard. They wander slowly inside their own yard and do not enter the middle third of the ground.
- A Hook, Shell, or Shard that is free to abduct always chooses a walking villager in the yard farthest from the player ship. If both yards have villagers and the player is in the center, left and right are both “far,” so pick the yard with more villagers, then the leftmost or rightmost one. This is what makes an idle or center-parked ship lose: the carriers work the sides, out of the center shot stream.
- A beam or grab takes about 0.6 seconds, then the villager is carried and rises with the ship.
- If the carrier reaches the top while holding them, that villager is lost and the carrier leaves the field.
- If the carrier is destroyed while holding them, the villager falls from that point with gravity.
- A catch returns them to their original yard. A splat (hitting the ground uncaught) loses them. Show a short, obvious splat burst.
- When 0 villagers remain on the ground and none are being carried or falling, the round ends (“They’re gone!”). If the last villager is mid-fall, wait for the catch or the splat before ending.

## Alien ships

Five original types. Each has a different movement pattern and a different ability. Introduce them one at a time, in this order. Do not invent a sixth type in v1. Silhouettes must be easy to tell apart at a glance (different outline and neon color), and must not copy a famous ship from any existing game.

| Name | Hits to destroy | Movement | Ability | First appears |
|---|---|---|---|---|
| Hook | 1 | Slow. Enters, flies to a chosen villager, hovers, grabs, then rises straight up. | Abducts 1 villager. Time from finished grab to the top is 5.5 seconds if not shot. | Wave 1, from the start |
| Dart | 1 | Fast zig-zag descent aimed at the player’s current x, then either exits or impacts. | Dive attack. Contact damages the player. Does not abduct. | After 4 catches this round |
| Shell | 2 | Like a Hook, but wider and a little slower. Time from grab to the top is 7 seconds. | Shield. The first hit cracks it (visible crack or color change) and does not drop a carried villager. The second hit destroys it. Abducts 1 villager. | After 8 catches |
| Shard | 1, then two 1-hit fragments | Medium speed, drifts side to side, then a short hover over a chosen villager if it is abducting. | May abduct 1 villager. On destruction it splits into 2 small fragments that fly down and outward. Fragments damage the player on contact and then leave. If it was carrying, the villager starts falling at the same moment, so the player may have to catch and dodge together. | After 12 catches |
| Rain | 2 | Horizontal patrol in the upper third of the sky, reverses at the edges. | Does not abduct. Drops a spark-bomb about every 1.8 seconds, aimed at the player’s current x. The bomb falls straight down and damages the player on contact with the ship. | After about 10 catches. v1.1 also sends Rain sooner if the player only shoots empty ships. |

New types join the earlier ones; they do not replace them. After Rain appears, keep a mixed set until the win or game over. Cap density: at most 4 alien ships on screen at once (fragments do not count toward this cap, but at most 4 fragments at once), and at least 1.0 second between new spawns. Do not get endlessly faster. Prefer Hooks (or Shells or Shards) whenever fewer than 2 walking villagers would otherwise be under threat, so abduction pressure never totally stops in later waves.

Wave 1 (Hooks only) must be enough to steal all 6 villagers in about 30 seconds if the player never moves. Practical spawn rule for wave 1: first Hook at about 0.8 seconds, a second Hook by about 3 seconds, and at most 2 Hooks at once. When one Hook leaves or is destroyed, spawn another after about 1.2 seconds if the cap allows. Hooks work both yards so an idle center ship cannot snipe them.

## Scoring

- Only a successful catch adds points, using the height table above.
- Show the current score at all times during a round. Show the best score of this page visit on the game-over and win overlays, and during play if there is room.
- Also show remaining villagers (6 dots or silhouettes) and ship integrity (3 marks). Do not use a borrowed heart icon.

## Fail conditions

The player can lose in two fair ways:

1. **They’re gone!** All 6 villagers have been lost (carried off the top, or splatted).
2. **Ship down!** Ship integrity has reached 0 from bombs, Dart impacts, or Shard fragments.

Neither a shot that misses nor a ship that escapes empty costs integrity or a villager. The first Hook of a round must be shootable and its villager catchable at a normal pace, without taking a hit.

## Win condition

When the player has caught 20 villagers in one round, the round ends in a win. Show a “Village saved!” overlay with the time taken (seconds, one decimal), the best clear time this page visit, this round’s score, the best score this visit, and a large Play again button. Play again starts a fresh round. Reaching 0 villagers or 0 integrity before 20 catches is still game over as described above. The ship-type introductions still apply up to the win, so a good run sees Hooks, then Darts, then Shells, then Shards, then Rain, and then needs a few more catches with Rain in the mix.

## Look, explosions, and particle cap

- Bright and saturated on a dark sky. Chunky pixel or voxel rectangles. Original art only, drawn in code.
- Ship destruction, v1.1: a large burst of chunky square pixels in that ship’s colors, about 1.2 to 2 seconds long. They fly outward, then fall with gravity. A short bright flash sits in the middle. Bigger ships and a Shard split throw more cubes. A short screen shake stays capped at about 6 CSS pixels.
- Global cap, v1.1: 500 pooled particles. If a new burst would pass the cap, the oldest cubes are reused.
- Small sparks (shots hitting a Shell’s first hit, player being hit, villager splat) use 4 to 8 particles and also count toward the cap.
- Do not add extra full-screen filters, bloom libraries, or image sprites to chase the reference feel.

## What is on the screen

**Title screen:** the name “Lifeline”; the line “Shoot the ship, catch the friend.”; a second short line, “Don’t let them vanish into the sky.”; and a large Play button.

**During play:** the dark neon sky, the village ground, the player ship, walking and falling villagers, alien ships, shots, firework bursts, the score, villager marks, and integrity marks. A one-line hint, “Drag to slide. Shoot the ship, then catch the friend,” fades after the first catch or after 5 seconds, whichever comes first.

**Game over:** a dim overlay, “They’re gone!” or “Ship down!”, the score, the best score this visit, and a large Play again button. The field may stay visible underneath.

**Village saved:** a dim overlay, “Village saved!”, the clear time, the best clear time this visit, the score, the best score this visit, and a large Play again button.

The player ship, villagers, and each alien type must stay visually distinct. Catch areas and hitboxes may be a little more generous than the art, as specified, so near plays feel fair.

## Sound

Preferred for v1: the generated tones listed above, created only after the first tap (mobile Safari requires this), with a mute toggle on screen. If building sound would put the single-pass build at risk, ship silent with no mute button, and say so in the pull request. Never add an audio file, a streaming URL, or a sound library.

## Folder and technical rules

Build only inside `games/lifeline/`. Include `index.html`. JavaScript, CSS, and any original SVG sit next to it and load by relative paths, the same way `games/_example/` does. The whole folder must stay strictly under 5,242,880 bytes.

No external network requests, assets, or libraries, and no remote addresses of any kind. Do not write an external address even in a comment. The automatic check (`python3 scripts/check_game_static.py games/lifeline`) reads the file text and must print `ok`. No symlinks. No copied competitor art, audio, fonts, or code. System fonts already on the phone are fine. After the files have loaded, the game must still run with the network off.

Do not add a physics library or any other dependency. A simple game loop, a left-right rail for the player, straight shots, straight or zig-zag enemy paths, and gravity on falling villagers and particles are enough.

This brief is sized for one coding agent to build in a single pass.

## Bot and review hooks

Doing nothing must lose. The independent reviewer, not the builder, is the one who signs off these two checks. The builder may also run them and report the numbers, but that does not replace independent review.

Document these query flags in a short comment at the top of the game’s main JavaScript file (no external URLs in that comment) and in the pull request. They must not appear as buttons on the title screen.

- `?bot=idle` — after a short beat, the hook itself presses Play (or starts the round), then never moves the ship and never taps again. Auto-fire stays on, because that is a game rule, not a player action.
- `?bot=fixed` — auto-starts, then slides in a constant left-right cycle (one full width about every 2.5 seconds), reversing at the edges, and never reacts to villagers, carriers, Darts, fragments, or bombs.
- `?bot=chase` — auto-starts, then slides toward a falling villager or a carrier that is holding one. It does not dodge.
- `?bot=stall` — auto-starts, then stays under the newest Hook that has not grabbed yet.
- `?bot=laststand` — auto-starts, then sits under the last walking villager, or the one the newest empty Hook is aiming at. It steps aside for bombs and Darts and does not chase a falling friend.
- `?bot=react` — auto-starts, then always slides toward the nearest falling villager; if no one is falling, toward the nearest carrier that is holding a villager; if a bomb, Dart, or fragment is close to the ship, steps aside first, then returns to the rescue.
- `?seed=` — pins the random series for that visit so a review can repeat a round.
- `?test=1` — optional extra helpers for a desk review (for example, spawn one falling villager over the ship, or jump to 19 catches). If present, document each helper. Do not leave these helpers on in the normal game when the query string is empty.

When a bot run ends, write a single clear line to the browser console and onto the overlay (or a small on-screen line), for example: `bot=idle result=lose cause=theyre-gone time=22.4 score=0`. Time is seconds of play, one decimal, starting when the round starts.

Pass rules:

1. Idle bot: must reach game over in 30.0 seconds or less, and must not reach “Village saved!”. A well-tuned wave 1 should end this run by stolen villagers, usually with score 0.
2. Fixed-pattern bot: must reach game over within 60.0 seconds, must not reach “Village saved!”, and must score clearly below the reacting bot.
3. Reacting bot: must score at least twice the fixed-pattern bot’s score, and at least 6 points. If the reacting bot reaches “Village saved!” and the fixed-pattern bot does not, that also counts as a clear pass on the score comparison.

Use the same build for all three runs. Do not special-case enemy behavior when a bot flag is present, except for starting the round and moving the player ship.

## Acceptance criteria

A reviewer can mark the build ready for Levi’s iPhone playtest only when every line below is true.

1. `python3 scripts/check_game_static.py games/lifeline` prints `ok`, and the folder is under 5,242,880 bytes.
2. There are no external URLs, no downloaded libraries, no ads, no tracking, and no accounts.
3. On a 390 by 844 CSS-pixel viewport, the sky, the ground, the player ship, villagers, the score, villager marks, integrity marks, and the active button are visible without scrolling. Play and Play again are at least 44 by 44 CSS pixels.
4. A single finger can play a full session. Nothing depends on mouse hover. Arrow keys and A and D also slide the ship during a round on a desktop browser.
5. A full session works without reloading: title, Play, destroy at least one carrier, catch at least one villager, reach game over or Village saved, Play again, and see a fresh round. The browser console shows no errors during that session.
6. After the page has loaded, the game still runs with the network turned off.
7. Carriers take villagers up. Destroying a carrier drops a carried villager. Catching them scores and returns them to the yard. A splat or a carry off the top loses that villager and scores nothing.
8. Height scoring works: a catch from a high drop is worth more than a catch from a low drop, using the 1 / 2 / 3 table.
9. All five ship types appear in the stated order (Hook, Dart, Shell, Shard, Rain), with the stated movement and abilities, including Shell’s 2-hit shield, Shard’s split, and Rain’s bombs.
10. Three lost integrity shows “Ship down!” with the score, the best score this visit, and Play again. Losing all villagers shows “They’re gone!” with the same score info and Play again.
11. Catching 20 villagers in one round shows “Village saved!” with the time, best clear time this visit, score, best score this visit, and Play again.
12. Play again resets the field and the round score without a page reload, and keeps the best score and best clear time this visit.
13. An idle bot, run by the independent reviewer with `?bot=idle`, loses in 30.0 seconds or less and does not win.
14. A fixed-pattern bot, run by the independent reviewer with `?bot=fixed`, loses within 60.0 seconds, does not win, and scores clearly below a reacting bot run with `?bot=react` on the same build (reacting score at least twice the fixed score, and at least 6).
15. Destroyed alien ships explode into square pixel-firework particles with outward burst, gravity, and fade, plus a short small screen shake, and the on-screen particle count stays at or under 120.
16. Difficulty introduces the five types one at a time and caps (it does not get endlessly faster).
17. Art and the name are original. The title on screen is “Lifeline.” Resogun and other games were used only as a feel or rule reference, and none of their assets, names, ship designs, levels, or code are present.
18. If sound is included, it is generated in code, the game is playable muted, and the mute control does not move the ship.

Levi’s playtest is the evidence for how it feels on his iPhone. A green checker result alone is not a playable prototype.

## Judgment calls (defaults locked unless Levi changes them)

These defaults are locked for v1 so a builder has one target. Any of them can be changed before the build starts if Levi prefers the other option.

1. **How do you lose?** Default: the village of 6 is wiped, or the ship is hit 3 times. The other option: only the village ends the round, and bombs or Darts only stun the ship briefly. The default makes combat ships matter as a real threat.
2. **How does a good run end?** Default: “Village saved!” at 20 catches, with time and best time this visit. The other option: no win screen; just beat the best score this visit. The default gives a finish line, the same way The Other Pail did.
3. **Do caught friends stay saved?** Default: they return to the yard and can be grabbed again, which is how 20 catches works with 6 people. The other option: a caught friend leaves safely, and new friends arrive between waves. The default is simpler and keeps the ground busy.
4. **Does a higher drop score more?** Default: yes, 1 / 2 / 3 points for low / mid / high, as in the original pitch. The other option: every catch is worth 1 point. The default is the gamble that makes the rescue tense.
5. **Does the ship fly freely?** Default: no. It stays on the ground rail, slides left and right, and shoots by itself. The other option: free flight around the sky. The default stays one-thumb and keeps the catch readable.
6. **Working title.** “Lifeline” has not been trademark-checked. It is the name on screen for this prototype unless Levi picks another.

## Out of this draft

This file does not assign a GitHub issue number, a branch, or a play link. Hosting a tappable iPhone link is a later owner decision and is not approved here. No spending, no repository writes, and no build start follow from this draft alone.
