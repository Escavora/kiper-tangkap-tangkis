# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

<!--
How to update:
- Add entries under [Unreleased] in a `docs(changelog)` commit right after
  the change commit, and push both together.
- Use only the relevant sections: Added, Changed, Deprecated, Removed, Fixed, Security.
- Entry format: `YYYY-MM-DD HH:MM WIB` — description (short hash, @github-username)
  - Older entries that reference a PR number, e.g. (#1), stay as they are.
  - Timestamp = commit time of the change (last commit if it spans several).
    Get it with:
      git log -1 --format=%ci <commit>
  - @github-username = GitHub username of the commit author, not the git
    user.name (they can differ).
  - Newest entries first within each section.
- One line per change, written for readers (what changed), not as a commit log.
- On release: rename [Unreleased] to [x.y.z] - YYYY-MM-DD, add a new empty
  [Unreleased] section, and update the comparison links at the bottom.
-->

## [Unreleased]

### Added

- `2026-12-10 22:29 WIB` — Every round starts with a 3, 2, 1, MULAI! countdown so players can get into position before the first kick; no kick comes and shouts are not used up until it ends, and screen readers hear the numbers (8677d31, @ElfaNovianaa)
- `2026-12-10 22:28 WIB` — Countdown beep: a short tone on each number and a higher, longer one on MULAI, synthesized without a new audio file (51b4e61, @ElfaNovianaa)
- `2026-12-10 14:44 WIB` — The how-to screen lifts away like a curtain at kick-off and drops back after Selesai; Mulai pulses while loading, level options ease between states, and errors slide in (fades only with reduced motion) (3ebb66b, @Escavora)
- `2026-12-10 14:25 WIB` — Screen readers now hear the game: the canvas has a name, and catches, parries, goals, and the round result are spoken with the score (b76f6b1, @Escavora)
- `2026-12-10 14:07 WIB` — Level picker (Easy, Medium, Hard) on the how-to screen; harder levels kick faster, more often, and can swerve the ball mid-flight (fe34ecd, @Escavora)
- `2026-12-10 01:04 WIB` — Side panels on wide screens: a move reminder that lights up on
  each move, plus best score, streak and a log of recent kicks, over a blurred camera
  backdrop (5c2b04e, @Escavora)
- `2026-12-10 00:45 WIB` — How-to-play screen before the game starts (catch, parry, shout,
  whistle, how to win), also shown while the model loads and after Selesai
  (8c3e1e9, @ElfaNovianaa)
- `2026-12-10 00:45 WIB` — Rounds: reach 20 points to win, concede 3 goals to lose. The
  scoreboard shows the targets, the result screen celebrates a win (fireworks, confetti) or
  dramatizes a loss, and players pick Main lagi or Selesai by holding a glove on the button,
  clicking, or pressing Enter/Esc; Selesai stops the camera, mic, and any recording
  (dcc0b1b, @ElfaNovianaa)
- `2026-12-10 00:44 WIB` — Win and lose jingles at the end of a round, "8-Bit Level Complete"
  by Qvantor and "8-bit Game Over Sound/Tune" by EVRetro, both CC0 (e036f62, @ElfaNovianaa)
- `2026-12-09 23:54 WIB` — The whole game uses the title font: buttons, hints, HUD labels, the
  debug panel and the calibration message, which now shares the HUD panel style (3af13c3,
  @Escavora)
- `2026-12-09 23:48 WIB` — The in-game HUD is a stadium scoreboard: a lime score tile that
  pulses when you score, saves and goals conceded, three shout markers, a blinking REC badge,
  and animated chevrons showing which side the whistle came from (e714806, @Escavora)
- `2026-12-09 23:48 WIB` — The page title uses a stadium scoreboard font (a048054, bbb5bf0,
  @Escavora)
- `2026-12-09 23:30 WIB` — Saves show "DITANGKAP! +3" or "DITEPIS! +1" on screen, and catches
  and parries are animated: a caught ball snaps into one glove or between both gloves and
  follows the hands, a parried ball spins away with a trail, and the saving gloves pulse with
  a shockwave (db1e902, @Escavora)
- `2026-12-09 22:02 WIB` — New palm-view glove sprites (left and right, open and fist) that
  are fitted to the hand, so the fingertips line up and the cuff covers the wrist
  (6cb9581, 480de83, @RomualdusHaryPrabowo)
- `2026-12-09 21:32 WIB` — The player is cut out of the webcam and drawn in front of the
  goal, so the posts and net appear behind the keeper; it switches itself off if it is too
  slow or the model does not load (c9025e0, @RomualdusHaryPrabowo)
- `2026-12-09 20:56 WIB` — Game screen now draws the mirrored webcam with goal posts,
  crossbar, and net, left/right glove sprites that switch open and fist and follow the
  hand, and a ball that shrinks toward the goal with a target ring in the hit zone
  (368b824, @RomualdusHaryPrabowo)
- `2026-12-09 20:56 WIB` — Grass particles when the ball is parried, plus net and screen
  shake when a goal is conceded (368b824, 9304103, @RomualdusHaryPrabowo)
- `2026-12-09 20:56 WIB` — Render test page (`tests/render_test.html`) to check the screen
  without a webcam (368b824, @RomualdusHaryPrabowo)
- `2026-12-09 20:54 WIB` — Catch (open palm then fist within 300 ms, or two hands
  clamping the ball, +3) and parry (fast swipe through the ball, +1, ball deflects)
  (5de4a4c, @RomualdusHaryPrabowo)
- `2026-12-09 20:54 WIB` — Shout power-up: gloves grow for 2 s, max 3 per round
  (5de4a4c, 9304103, @RomualdusHaryPrabowo)
- `2026-12-09 20:51 WIB` — Separate left and right glove sprites for open and fist
  (d608912, @RomualdusHaryPrabowo)
- `2026-12-08 20:44 WIB` — Score bar with saves, goals conceded, and shouts left, plus
  FPS and latency, a recording timer, and a whistle side cue on the game screen
  (c43447e, @Escavora)
- `2026-12-08 20:44 WIB` — Debug button that shows hand landmarks, openness, hand
  speed, and mic volume (c43447e, @Escavora)
- `2026-12-08 20:22 WIB` — Kalibrasi button that measures the player's open palm and
  fist, so open and closed hands are told apart for each player (a9f7cc3, @Escavora)
- `2026-12-08 18:25 WIB` — Rekam button that records the game screen with its sound and
  offers the video as a .webm download (7db5b84, 1321211, @ElfaNovianaa)
- `2026-12-08 18:25 WIB` — Audio test page section for trying a recording without the
  game (7db5b84, @ElfaNovianaa)
- `2026-12-05 13:57 WIB` — Crowd cheer when a goal is conceded, cut to 3 s and faded out
  when the next whistle plays; sound is "goalloop.wav" by huubjeroen, CC0
  (bb5fc6a, 460152c, @ElfaNovianaa)
- `2026-12-05 13:48 WIB` — Kick whistle heard from the left or right, following the
  ball's direction (0be5ab8, @ElfaNovianaa)
- `2026-12-05 13:48 WIB` — Stadium echo on the mic for 2 s when the player shouts
  (0be5ab8, @ElfaNovianaa)
- `2026-12-05 13:48 WIB` — Audio test page buttons for the echo, whistle, and goal
  cheer (0be5ab8, bb5fc6a, @ElfaNovianaa)
- `2026-12-04 08:44 WIB` — Kicks now run on screen with a placeholder ball, and the preview
  shows mic volume next to FPS and latency (ac84034, @Escavora)
- `2026-12-04 08:12 WIB` — Tracking for up to two hands with palm position,
  openness, angle, and speed shown on the preview (1c2ec55, @Escavora)
- `2026-12-02 21:37 WIB` — Game logic test (`node tests/game_sim.mjs`) and a browser
  test page for the whistle pan, ball growth, and hit zone (a592c00, @RomualdusHaryPrabowo)
- `2026-12-02 21:07 WIB` — Glove (open and fist), ball, and goal sprites resized
  for the canvas (537832c, @RomualdusHaryPrabowo)
- `2026-12-02 21:07 WIB` — Ball flies toward the screen and enters the hit zone at
  scale 0.8–1.0 (095859b, @RomualdusHaryPrabowo)
- `2026-12-02 21:07 WIB` — Game state, round reset, and random kick scheduling with
  a whistle 0.5 s before each kick (0be91cc, @RomualdusHaryPrabowo)
- `2026-11-29 13:35 WIB` — Mulai button opens the camera and shows the mirrored
  webcam with hand landmarks, FPS, and latency (42ad55c, @Escavora)
- `2026-11-29 13:35 WIB` — Live demo on Vercel, with GitHub Pages as a fallback
  link (144e2a4, @Escavora)
- `2026-11-29 13:25 WIB` — Audio test page for mic volume, shout detection, and
  catch/parry sounds (9648385, @ElfaNovianaa)
- `2026-11-29 13:25 WIB` — Catch ("dug") and parry ("plak") sound effects (544ffd0, @ElfaNovianaa)
- `2026-11-29 13:25 WIB` — Mic volume (RMS) reading and shout detection (544ffd0, @ElfaNovianaa)
- `2026-11-29 13:08 WIB` — Hand detection with MediaPipe Hand Landmarker, tracking
  up to two hands per frame (3c027cc, @Escavora)
- `2026-11-29 13:08 WIB` — Webcam and microphone capture (cc35be3, @Escavora)
- `2026-11-23 19:30 WIB` — Project structure based on the proposal's module design:
  `capture`, `landmark`, `audio_fx`, `video_fx`, `recorder`, and `game` modules
  wired from `main.js` (#1, @Escavora)
- `2026-11-23 19:30 WIB` — HTML entry point with game canvas, webcam feed, and
  control buttons (#1, @Escavora)
- `2026-11-23 19:30 WIB` — Base styles and asset directories for sprites and audio (#1, @Escavora)
- `2026-11-23 19:30 WIB` — Game constants for scoring, catch window, hit zone, and
  shout limits (#1, @Escavora)
- `2026-11-23 19:30 WIB` — README with feature list, local setup, and project
  structure (#1, @Escavora)
- `2026-11-23 19:25 WIB` — Project proposal reference document (25693ce, @Escavora)
- `2026-11-23 19:25 WIB` — Repository configuration: `.gitignore`, `.gitattributes`,
  and Git LFS for large media (be582ee, @Escavora)

### Changed

- `2026-12-10 22:29 WIB` — A round can now also be won by saving 5 kicks in a row, besides reaching 20 points; a goal resets the streak. The score bar shows BERUNTUN instead of SELAMAT, the how-to screen has separate win and lose cards and mentions the center whistle, and the result screen says how the round was won (8677d31, @ElfaNovianaa)
- `2026-12-10 14:35 WIB` — The how-to screen puts the three moves first and shows the whistle and win rules as lighter rows below them; on phones the cards become compact rows (3f1671d, @Escavora)
- `2026-12-10 14:27 WIB` — A camera or microphone problem now shows a message on the how-to screen that says what went wrong and how to fix it, instead of a pop-up (37de1bc, @Escavora)
- `2026-12-10 14:26 WIB` — With reduced motion turned on, the screen and net no longer shake and the lose screen and win rays stop pulsing and spinning (9b584ed, @Escavora)
- `2026-12-10 14:15 WIB` — Easy level now has an occasional small fake-out swerve too (6075734, @Escavora)
- `2026-12-09 23:06 WIB` — A quieter shout now grows the gloves: the shout threshold is
  lowered from 0.15 to 0.10 (87ef879, @ElfaNovianaa)
- `2026-12-09 21:17 WIB` — Goal is now an inset frame (rounded posts and crossbar, open at
  the bottom) with the net only inside it, matching the final screen design
  (14fee97, @RomualdusHaryPrabowo)
- `2026-12-09 20:56 WIB` — Page restyled: rounded game frame, pill buttons with a highlighted
  Mulai button, and a hint shown before the camera starts (44aa46b, @RomualdusHaryPrabowo)
- `2026-12-08 20:22 WIB` — Game screen is now wide (16:9, 854×480) to match laptop
  webcams and grows to fit the window, with kicks spread across the full width
  (516be82, @Escavora)
- `2026-12-04 08:51 WIB` — Kicks now vary in speed and can rise or drop instead of always
  dipping at one pace (92f04e8, @Escavora)

### Removed

- `2026-12-10 01:09 WIB` — Blurred camera backdrop beside the game view, which lowered the
  frame rate; the side panels stay (09656fe, @Escavora)
- `2026-12-10 00:45 WIB` — Whistle direction arrows and text on screen; the kick side is now
  heard only from the stereo whistle (dd66168, @ElfaNovianaa)

### Fixed

- `2026-12-16 13:32 WIB` — Normal conversation no longer easily counts as a shout: the shout threshold is raised back from 0.10 to 0.15 (cc1797b, @Escavora)
- `2026-12-10 21:15 WIB` — Side panels fit on any screen: the game view shrinks a little to make room, and panel text scales with the panel width (0f3bb18, @ElfaNovianaa)
- `2026-12-10 21:02 WIB` — Moves and match side panels now also appear on 14-inch laptops with display scaling (94658b5, @Escavora)
- `2026-12-10 14:26 WIB` — Hint and label text no longer shrinks below 16px on short screens, and its lines are spaced more loosely (1c3417c, @Escavora)
- `2026-12-10 14:26 WIB` — Buttons and level options are at least 44px tall, so they are easier to tap on touch screens (ef45ddc, @Escavora)
- `2026-12-09 23:10 WIB` — The game view fits the window: the page is exactly one screen tall
  and the game area takes the remaining space, so there is no more scrolling up and down
  (64483d3, @Escavora)
- `2026-12-09 23:06 WIB` — The catch "dug" sound is now audible on laptop speakers, with a
  short mid-range tap on top of the bass thump (87ef879, @ElfaNovianaa)
- `2026-12-09 23:00 WIB` — Parry and catch are easier to land: the parry swipe speed is lower
  (a very fast swipe blurs the hand and the tracker loses it), the hand reaches further, the
  shortest ball flight is longer so the hit zone lasts about 375 ms, and the target ring turns
  green while a hand is in reach (9027bad, @RomualdusHaryPrabowo)
- `2026-12-09 21:35 WIB` — The player stays in front of the goal: the speed check no longer
  switches it off after the first second, and a slow cutout now runs every few frames
  instead (dfb347f, @RomualdusHaryPrabowo)

[Unreleased]: https://github.com/Escavora/kiper-tangkap-tangkis/commits/main
