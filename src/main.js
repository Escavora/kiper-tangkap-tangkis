/**
 * Titik masuk: menyambungkan semua modul, menjalankan game loop,
 * serta menghitung FPS dan latensi.
 */

import { startCapture, stopCapture } from './capture.js';
import { initHandLandmarker, detectHands, createHandTracker } from './landmark.js';
import {
  createAudioEngine,
  getRms,
  enableEcho,
  playWhistle,
  playCatchSound,
  playParrySound,
  playGoalSound,
  playRoundEndSound,
  playCountdownBeep,
  getOutputStream,
} from './audio_fx.js';
import { createSidePanels } from './side_panels.js';
import { createRecorder, startRecording, stopRecording, createDownloadLink } from './recorder.js';
import {
  createRenderer,
  drawFrame,
  drawBall,
  drawGlove,
  drawParticles,
  triggerSave,
  drawSaved,
  drawEffects,
  drawHud,
  drawBanner,
  drawRoundResult,
  drawCountdown,
  getResultButtons,
  drawDebugPanel,
  triggerGoalShake,
} from './video_fx.js';
import {
  createGame,
  update,
  resetRound,
  startCountdown,
  SCORE,
  calibrate,
  getOpenThreshold,
  isHandOpen,
  getGloveBoost,
  EVENTS,
  SHOUT,
  ROUND,
  COUNTDOWN,
} from './game.js';

const videoEl = document.getElementById('webcam');
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const btnStart = document.getElementById('btn-start');
const btnRecord = document.getElementById('btn-record');
const btnCalibrate = document.getElementById('btn-calibrate');
const btnDebug = document.getElementById('btn-debug');
const downloadLink = document.getElementById('download-link');
const howTo = document.getElementById('how-to');
const gameStatus = document.querySelector('#game-status');
const startError = document.querySelector('#start-error');
const sides = createSidePanels({
  stage: document.querySelector('.stage'),
});

/** Urutan pose kalibrasi. */
const CALIBRATION_STEPS = [
  { pose: 'open', label: 'Buka telapak tangan' },
  { pose: 'fist', label: 'Kepalkan tangan' },
];
const CALIBRATION_STEP_MS = 2500;
/** Sampel di awal tiap langkah dibuang, saat tangan masih ganti pose. */
const CALIBRATION_SETTLE_MS = 700;
const NOTICE_MS = 3000;

/** Ukuran tangan (piksel canvas) yang menggambar sarung pada skala 1. */
const GLOVE_REFERENCE_SIZE = 100;

/** Loop berhenti saat tab tersembunyi; dibatasi supaya bola tidak melompat. */
const MAX_DT_MS = 100;

/** Tombol hasil baru bisa dipilih sekian ms setelah hasil tampil, supaya tidak terpilih tak sengaja. */
const RESULT_BUTTONS_DELAY_MS = 1000;
/** Lama sarung ditahan di tombol hasil sampai terpilih. */
const RESULT_DWELL_MS = 1500;

const stats = {
  fps: 0,
  latencyMs: 0,
  rms: 0,
};

let landmarker = null;
let audio = null;
let renderer = null;
let game = null;
let recorder = null;
/** Kamera + mic yang sedang terbuka: { stream, audioContext } atau null. */
let capture = null;
/** false setelah pemain memilih Selesai; loop berhenti di frame berikutnya. */
let running = false;
let lastFrameStart = 0;
let trackHands = createHandTracker(canvas.width, canvas.height);
let lastVideoTime = -1;
let hands = [];
let tracked = [];
/** Kalibrasi berjalan: { step, startedAt, samples, values } atau null. */
let calibration = null;
/** Pesan di canvas: { text, until } atau null. */
let notice = null;
let showDebug = false;
/** Waktu mulai rekam (performance.now()), null kalau tidak merekam. */
let recordStartedAt = null;
/** Tombol hasil yang sedang ditunjuk sarung: { id, since } (id null = tidak ada). */
let resultHover = { id: null, since: 0 };

/**
 * Menyiapkan kamera, model, audio, dan renderer, lalu memulai loop.
 */
async function init() {
  const { stream, audioContext, micSource } = await startCapture(videoEl);
  capture = { stream, audioContext };
  // Model dan renderer dipakai lagi saat Mulai ditekan setelah Selesai.
  landmarker ??= await initHandLandmarker();
  audio = createAudioEngine(audioContext, micSource);
  renderer ??= await createRenderer(canvas);
  // Kalibrasi tetap dipakai di permainan berikutnya.
  const previousCalibration = game?.calibration;
  game = createGame();
  if (previousCalibration) game.calibration = previousCalibration;
  game.level = document.querySelector('input[name="level"]:checked').value;
  startCountdown(game);
  // createGame mengasumsikan 640x480; sasaran harus ikut ukuran canvas asli.
  game.canvas = { width: canvas.width, height: canvas.height };
  recorder = createRecorder(canvas, getOutputStream(audio));
  trackHands = createHandTracker(canvas.width, canvas.height);
  hands = [];
  tracked = [];
  lastFrameStart = 0;
  lastVideoTime = -1;
  resultHover = { id: null, since: 0 };
  btnRecord.disabled = false;
  btnCalibrate.disabled = false;
  setHowToVisible(false);
  sides.reset();
  running = true;
  requestAnimationFrame(loop);
}

/**
 * Selesai: hentikan rekaman (video tetap bisa diunduh), matikan kamera dan mic,
 * lalu kembali ke tampilan awal dengan tombol Mulai.
 */
async function stopGame() {
  running = false;
  calibration = null;
  notice = null;
  btnCalibrate.disabled = true;
  btnRecord.disabled = true;
  if (recordStartedAt !== null) await finishRecording();
  btnRecord.disabled = true;
  if (capture) stopCapture(capture.stream, capture.audioContext);
  capture = null;
  videoEl.srcObject = null;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  setHowToVisible(true);
  btnStart.textContent = 'Mulai';
  btnStart.disabled = false;
}

/**
 * Menampilkan/menyembunyikan layar cara main dengan animasi tirai (css/style.css).
 * @param {boolean} show
 */
function setHowToVisible(show) {
  howTo.classList.remove('is-leaving', 'is-entering');
  if (show) {
    howTo.hidden = false;
    howTo.classList.add('is-entering');
    return;
  }
  howTo.classList.add('is-leaving');
  // Cadangan kalau animationend tidak datang (animasi dimatikan browser).
  const done = () => {
    clearTimeout(timer);
    if (!howTo.classList.contains('is-leaving')) return;
    howTo.hidden = true;
    howTo.classList.remove('is-leaving');
  };
  const timer = setTimeout(done, 800);
  howTo.addEventListener('animationend', done, { once: true });
}

/** Waktu sejak tombol hasil bisa dipilih (ms), atau null kalau belum/tidak ada. */
function resultButtonsAge() {
  const result = game?.roundResult;
  if (!result?.shown) return null;
  const age = result.elapsedMs - ROUND.RESULT_DELAY_MS - RESULT_BUTTONS_DELAY_MS;
  return age >= 0 ? age : null;
}

/** Tombol hasil di titik (x, y) canvas, atau null. */
function resultButtonAt(x, y) {
  return getResultButtons(canvas.width, canvas.height).find(
    (b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h,
  ) ?? null;
}

/** Menjalankan pilihan di layar hasil. */
function chooseResult(id) {
  resultHover = { id: null, since: 0 };
  if (id === 'again') {
    resetRound(game);
    startCountdown(game);
    sides.reset();
  }
  else if (id === 'quit') stopGame();
}

/**
 * Sarung yang ditahan di tombol hasil selama RESULT_DWELL_MS memilih tombol itu.
 * @param {DOMHighResTimeStamp} now
 */
function stepResultChoice(now) {
  if (resultButtonsAge() === null) {
    resultHover = { id: null, since: 0 };
    return;
  }
  const target = tracked.map((hand) => resultButtonAt(hand.center.x, hand.center.y)).find(Boolean);
  const id = target?.id ?? null;
  if (id !== resultHover.id) resultHover = { id, since: now };
  if (id && now - resultHover.since >= RESULT_DWELL_MS) chooseResult(id);
}

/**
 * Sekali per frame: deteksi → analisis audio → update game → render.
 * @param {DOMHighResTimeStamp} now
 */
function loop(now) {
  if (!running) return;
  const frameStart = performance.now();
  const dt = lastFrameStart ? Math.min(frameStart - lastFrameStart, MAX_DT_MS) : 0;
  updateFps(frameStart);

  // Layar lebih cepat dari kamera; frame berulang terbaca kecepatan 0.
  const isNewVideoFrame = videoEl.currentTime !== lastVideoTime;
  if (isNewVideoFrame) {
    lastVideoTime = videoEl.currentTime;
    hands = detectHands(landmarker, videoEl, now);
    tracked = trackHands(hands);
  }

  stats.rms = getRms(audio.analyser);
  // Tendangan berhenti selama kalibrasi supaya pemain bisa menahan pose.
  if (calibration) stepCalibration(frameStart, isNewVideoFrame);
  else handleEvents(update(game, tracked, { rms: stats.rms }, dt));
  stepResultChoice(frameStart);
  if (!running) return;

  // Renderer video_fx belum ada (C5), sementara pakai drawPreview.
  if (renderer) drawScene(dt);
  else drawPreview();
  drawOverlay(frameStart);
  drawNotice(frameStart);

  // Hanya frame yang menjalankan deteksi, supaya angkanya tidak bolak-balik.
  if (isNewVideoFrame) stats.latencyMs = performance.now() - frameStart;
  requestAnimationFrame(loop);
}

/**
 * Memperbarui nilai FPS di `stats`.
 * @param {DOMHighResTimeStamp} frameStart
 */
function updateFps(frameStart) {
  if (lastFrameStart) {
    const fps = 1000 / (frameStart - lastFrameStart);
    // Dihaluskan supaya angkanya mudah dibaca.
    stats.fps = stats.fps ? stats.fps * 0.9 + fps * 0.1 : fps;
  }
  lastFrameStart = frameStart;
}

/**
 * Mengumpulkan openness untuk pose saat ini, lalu lanjut ke pose berikutnya.
 * Game baru diperbarui setelah semua pose berhasil, supaya nilai lama dan baru
 * tidak tercampur.
 * @param {DOMHighResTimeStamp} now
 * @param {boolean} isNewVideoFrame
 */
function stepCalibration(now, isNewVideoFrame) {
  const elapsed = now - calibration.startedAt;
  if (isNewVideoFrame && elapsed >= CALIBRATION_SETTLE_MS) {
    for (const hand of tracked) calibration.samples.push(hand.openness);
  }
  if (elapsed < CALIBRATION_STEP_MS) return;

  const { samples, values } = calibration;
  if (!samples.length) {
    finishCalibration(now, 'Kalibrasi gagal: tangan tidak terlihat. Coba lagi.');
    return;
  }
  // Median, supaya frame saat ganti pose tidak menggeser nilai.
  samples.sort((a, b) => a - b);
  values.push(samples[Math.floor(samples.length / 2)]);

  if (calibration.step + 1 < CALIBRATION_STEPS.length) {
    calibration = { ...calibration, step: calibration.step + 1, startedAt: now, samples: [] };
    return;
  }

  const [open, fist] = values;
  if (open <= fist) {
    finishCalibration(now, 'Kalibrasi gagal: kepalan terbaca lebih terbuka. Coba lagi.');
    return;
  }
  CALIBRATION_STEPS.forEach(({ pose }, i) => calibrate(game, pose, values[i]));
  finishCalibration(
    now,
    `Kalibrasi selesai: buka ${open.toFixed(2)}, kepal ${fist.toFixed(2)}, batas ${getOpenThreshold(game).toFixed(2)}`,
  );
}

/**
 * @param {DOMHighResTimeStamp} now
 * @param {string} text - hasil yang ditampilkan ke pemain
 */
function finishCalibration(now, text) {
  calibration = null;
  notice = { text, until: now + NOTICE_MS };
  btnCalibrate.disabled = false;
}

/**
 * Menggambar instruksi kalibrasi, atau hasilnya selama beberapa detik.
 * @param {DOMHighResTimeStamp} now
 */
function drawNotice(now) {
  let text = null;
  if (calibration) {
    const secondsLeft = Math.ceil((CALIBRATION_STEP_MS - (now - calibration.startedAt)) / 1000);
    text = `${CALIBRATION_STEPS[calibration.step].label}… ${secondsLeft}`;
  } else if (notice && now < notice.until) {
    text = notice.text;
  }
  if (text) drawBanner(renderer ?? { ctx }, text);
}

/**
 * Mengubah event game menjadi suara dan efek layar.
 * @param {ReturnType<typeof update>} events
 */
function handleEvents(events) {
  for (const { type, payload } of events) {
    const spoken = announcement(type, payload);
    if (spoken) gameStatus.textContent = spoken;
    if (type === EVENTS.WHISTLE) playWhistle(audio, payload.pan);
    else if (type === EVENTS.COUNTDOWN) playCountdownBeep(audio, payload.value === 0);
    else if (type === EVENTS.CATCH) {
      playCatchSound(audio);
      if (renderer) triggerSave(renderer, 'catch', payload);
      sides.onEvent('catch', game.score, game.streak, payload.points);
    } else if (type === EVENTS.PARRY) {
      playParrySound(audio);
      if (renderer) triggerSave(renderer, 'parry', payload);
      sides.onEvent('parry', game.score, game.streak, payload.points);
    } else if (type === EVENTS.SHOUT) {
      enableEcho(audio, SHOUT.DURATION_MS);
      sides.onEvent('shout', game.score, game.streak);
    }
    else if (type === EVENTS.GOAL) {
      playGoalSound(audio);
      if (renderer) triggerGoalShake(renderer);
      sides.onEvent('goal', game.score, game.streak);
    } else if (type === EVENTS.ROUND_END) playRoundEndSound(audio, payload.won ? 'win' : 'lose');
  }
}

/** Kalimat untuk pembaca layar; HUD dan layar hasil hanya ada di canvas. */
function announcement(type, payload) {
  if (type === EVENTS.COUNTDOWN) return payload.value === 0 ? 'Mulai!' : String(payload.value);
  const progress = `Skor ${game.score}, beruntun ${game.streak} dari ${ROUND.WIN_STREAK}.`;
  if (type === EVENTS.CATCH) return `Tangkapan, plus ${payload.points}. ${progress}`;
  if (type === EVENTS.PARRY) return `Tepisan, plus ${payload.points}. ${progress}`;
  if (type === EVENTS.GOAL) {
    return `Kebobolan ${game.conceded} dari ${ROUND.MAX_CONCEDED}. Skor ${game.score}, beruntun kembali 0.`;
  }
  if (type === EVENTS.ROUND_END) {
    const reason = { streak: ` dengan ${ROUND.WIN_STREAK} tahanan beruntun`, score: ` dengan skor ${ROUND.WIN_SCORE}` };
    const result = payload.won ? `Menang${reason[payload.wonBy]}` : 'Kalah';
    return `${result}. Skor ${payload.score}. Tekan Enter untuk main lagi, Escape untuk selesai.`;
  }
  return null;
}

/** Sarung di tiap tangan yang terlacak. */
function drawGloves() {
  for (const hand of tracked) {
    drawGlove(renderer, {
      x: hand.center.x,
      y: hand.center.y,
      angle: hand.angle,
      isOpen: isHandOpen(game, hand.openness),
      // Sarung membesar selama power-up teriak.
      scale: (hand.size / GLOVE_REFERENCE_SIZE) * getGloveBoost(game),
    });
  }
}

/**
 * Menggambar satu frame lewat video_fx, dari belakang ke depan.
 * @param {number} dt - waktu berlalu (ms)
 */
function drawScene(dt) {
  drawFrame(renderer, videoEl);
  if (game.ball.active) drawBall(renderer, game.ball);
  drawGloves();
  drawSaved(renderer, tracked.map((hand) => hand.center));
  drawParticles(renderer, dt);
  drawEffects(renderer);
}

/**
 * HUD tiap frame, plus panel debug kalau aktif. Tetap jalan tanpa renderer C5
 * karena hanya butuh context 2D.
 * @param {DOMHighResTimeStamp} now
 */
function drawOverlay(now) {
  const target = renderer ?? { ctx };
  drawHud(target, {
    score: game.score,
    streak: game.streak,
    conceded: game.conceded,
    shoutsLeft: game.shoutsLeft,
    fps: stats.fps,
    latencyMs: stats.latencyMs,
    recordingMs: recordStartedAt === null ? null : now - recordStartedAt,
    round: { winScore: ROUND.WIN_SCORE, winStreak: ROUND.WIN_STREAK, maxConceded: ROUND.MAX_CONCEDED },
  });
  const { countdown } = game;
  if (countdown?.value !== null && countdown?.value !== undefined) {
    const { value } = countdown;
    drawCountdown(target, {
      value,
      stepMs: countdown.elapsedMs - (COUNTDOWN.FROM - value) * COUNTDOWN.STEP_MS,
      stepLengthMs: value === 0 ? COUNTDOWN.GO_MS : COUNTDOWN.STEP_MS,
    });
  }
  const result = game.roundResult;
  if (result?.shown) {
    const shownMs = result.elapsedMs - ROUND.RESULT_DELAY_MS;
    drawRoundResult(target, {
      won: result.won,
      wonBy: result.wonBy,
      score: result.score,
      winScore: ROUND.WIN_SCORE,
      winStreak: ROUND.WIN_STREAK,
      saves: result.saves,
      conceded: result.conceded,
      maxConceded: ROUND.MAX_CONCEDED,
      shownMs,
      buttons: resultButtonsAge() === null ? null : {
        shownMs: resultButtonsAge(),
        hoverId: resultHover.id,
        progress: resultHover.id ? (now - resultHover.since) / RESULT_DWELL_MS : 0,
      },
    });
    // Sarung digambar lagi di atas layar hasil, supaya pemain bisa mengarahkannya ke tombol.
    if (renderer) drawGloves();
  }
  if (!showDebug) return;
  drawDebugPanel(target, {
    landmarks: hands,
    hands: tracked.map((hand) => ({ ...hand, isOpen: isHandOpen(game, hand.openness) })),
    rms: stats.rms,
  });
}

/**
 * Menggambar webcam tercermin, bola sementara, dan titik di tiap telapak.
 * shortcut: digambar langsung; diganti drawFrame, drawBall, dan drawGlove (C5).
 */
function drawPreview() {
  const { width, height } = canvas;

  ctx.save();
  // Dicerminkan di canvas (bukan CSS) supaya rekaman ikut tercermin.
  ctx.translate(width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(videoEl, 0, 0, width, height);
  ctx.restore();

  // shortcut: lingkaran polos supaya game loop terlihat; diganti drawBall (C5).
  if (game.ball.active) {
    ctx.fillStyle = game.ball.inHitZone ? '#ff5252' : '#fff';
    ctx.beginPath();
    ctx.arc(game.ball.x, game.ball.y, 40 * game.ball.scale, 0, Math.PI * 2);
    ctx.fill();
  }

  // Pengganti sarung: penuh = terbuka, cincin = kepal. Sudah dicerminkan tracker.
  ctx.fillStyle = '#ffeb3b';
  ctx.strokeStyle = '#ffeb3b';
  ctx.lineWidth = 4;
  for (const hand of tracked) {
    ctx.beginPath();
    ctx.arc(hand.center.x, hand.center.y, 14, 0, Math.PI * 2);
    if (isHandOpen(game, hand.openness)) ctx.fill();
    else ctx.stroke();
  }
}

/** Angka di layar cara main dan panel samping diambil dari aturan game, supaya selalu cocok. */
function fillHowTo() {
  const rules = {
    catch: SCORE.CATCH,
    parry: SCORE.PARRY,
    'shout-seconds': SHOUT.DURATION_MS / 1000,
    shouts: SHOUT.MAX_PER_ROUND,
    'win-score': ROUND.WIN_SCORE,
    'win-streak': ROUND.WIN_STREAK,
    'max-conceded': ROUND.MAX_CONCEDED,
  };
  for (const el of document.querySelectorAll('[data-rule]')) el.textContent = rules[el.dataset.rule];
}
fillHowTo();

/** Menghentikan rekaman dan mengarahkan link unduh ke video baru. */
async function finishRecording() {
  btnRecord.disabled = true;
  recordStartedAt = null;
  try {
    createDownloadLink(await stopRecording(recorder), downloadLink);
  } catch (err) {
    console.error(err);
    alert(`Rekaman gagal disimpan: ${err.message}`);
  }
  btnRecord.textContent = 'Rekam';
  btnRecord.disabled = false;
}

/** Mulai/stop rekam. */
btnRecord.addEventListener('click', () => {
  if (recorder.mediaRecorder.state !== 'inactive') {
    finishRecording();
    return;
  }
  startRecording(recorder);
  recordStartedAt = performance.now();
  downloadLink.hidden = true;
  btnRecord.textContent = 'Berhenti';
});

/**
 * Titik klik dalam piksel canvas. Canvas memakai object-fit: contain, jadi ada
 * bingkai kosong di sisi yang lebih lebar dari 16:9.
 * @param {MouseEvent} event
 * @returns {{x: number, y: number}}
 */
function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / canvas.width, rect.height / canvas.height);
  const offsetX = (rect.width - canvas.width * scale) / 2;
  const offsetY = (rect.height - canvas.height * scale) / 2;
  return {
    x: (event.clientX - rect.left - offsetX) / scale,
    y: (event.clientY - rect.top - offsetY) / scale,
  };
}

canvas.addEventListener('click', (event) => {
  if (!running || resultButtonsAge() === null) return;
  const { x, y } = canvasPoint(event);
  const button = resultButtonAt(x, y);
  if (button) chooseResult(button.id);
});

canvas.addEventListener('mousemove', (event) => {
  const { x, y } = canvasPoint(event);
  const over = running && resultButtonsAge() !== null && resultButtonAt(x, y);
  canvas.style.cursor = over ? 'pointer' : '';
});

document.addEventListener('keydown', (event) => {
  if (!running || event.repeat || resultButtonsAge() === null) return;
  const id = { Enter: 'again', Escape: 'quit' }[event.key];
  if (!id) return;
  // Enter jangan sampai juga menekan tombol halaman yang sedang fokus (mis. Rekam).
  event.preventDefault();
  chooseResult(id);
});

btnCalibrate.addEventListener('click', () => {
  btnCalibrate.disabled = true;
  notice = null;
  calibration = { step: 0, startedAt: performance.now(), samples: [], values: [] };
});

btnDebug.addEventListener('click', () => {
  showDebug = !showDebug;
  btnDebug.setAttribute('aria-pressed', String(showDebug));
});

/** Pesan yang menyebut masalahnya dan cara memperbaikinya. */
function startErrorMessage(err) {
  if (err.name === 'NotAllowedError') {
    return 'Izin kamera atau mikrofon ditolak. Izinkan lewat ikon gembok di address bar, lalu tekan Mulai lagi.';
  }
  if (err.name === 'NotFoundError') {
    return 'Kamera atau mikrofon tidak ditemukan. Sambungkan perangkatnya, lalu tekan Mulai lagi.';
  }
  if (err.name === 'NotReadableError') {
    return 'Kamera sedang dipakai aplikasi lain. Tutup aplikasi itu, lalu tekan Mulai lagi.';
  }
  return `Game gagal dimulai: ${err.message}. Muat ulang halaman lalu coba lagi.`;
}

btnStart.addEventListener('click', async () => {
  startError.hidden = true;
  btnStart.disabled = true;
  btnStart.setAttribute('aria-busy', 'true');
  btnStart.textContent = 'Memuat…';
  try {
    await init();
    btnStart.textContent = 'Berjalan';
  } catch (err) {
    console.error(err);
    startError.textContent = startErrorMessage(err);
    startError.hidden = false;
    // Layar cara main bisa digulir di HP; pastikan pesannya terlihat.
    startError.scrollIntoView({ block: 'nearest' });
    // Bisa dicoba lagi, mis. setelah izin kamera diberikan.
    btnStart.disabled = false;
    btnStart.textContent = 'Mulai';
  } finally {
    btnStart.removeAttribute('aria-busy');
  }
});
