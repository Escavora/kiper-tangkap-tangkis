/**
 * Render Canvas 2D: webcam, gawang (tiang, mistar, jaring), sarung dan bola,
 * partikel, HUD skor/FPS, guncangan layar, dan panel debug.
 *
 * Urutan gambar tiap frame (diatur main.js): drawFrame, drawBall, drawGlove,
 * drawParticles, lalu HUD. Guncangan layar dihitung di drawFrame dan dipakai
 * semua fungsi gambar di bawah, jadi HUD tetap diam.
 */

import { FilesetResolver, ImageSegmenter } from 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/vision_bundle.mjs';
import { BALL_PATH } from './game.js';

const VISION_VERSION_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3';
const SEGMENTER_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite';

/**
 * Anggaran waktu pemotongan orang per frame kamera (ms). Kalau satu pemotongan lebih
 * lambat, pemotongan dilakukan tiap beberapa frame saja (maks. PERSON_MAX_INTERVAL).
 */
const PERSON_BUDGET_MS = 12;
const PERSON_MAX_INTERVAL = 4;
/** Beberapa pemotongan pertama (model baru dikompilasi) tidak dihitung. */
const PERSON_WARMUP_RUNS = 5;
/** Kalau satu pemotongan rata-rata selambat ini, fitur dimatikan sama sekali. */
const PERSON_GIVE_UP_MS = 150;
/** Sumber yang bukan <video> (mis. canvas di halaman tes) dipotong paling sering sekali per ini. */
const PERSON_NON_VIDEO_INTERVAL_MS = 1000;

const SPRITE_DIR = new URL('../assets/sprites/', import.meta.url);
const SPRITE_FILES = {
  ball: 'bola.png',
  gloveOpenLeft: 'sarung-tangan-terbuka-kiri.png',
  gloveOpenRight: 'sarung-tangan-terbuka-kanan.png',
  gloveFistLeft: 'sarung-tangan-mengepal-kiri.png',
  gloveFistRight: 'sarung-tangan-mengepal-kanan.png',
};

/** Diameter bola (piksel): besar saat ditendang dari kamera, mengecil menuju gawang. */
const BALL_NEAR_PX = 150;
const BALL_FAR_PX = 64;

/**
 * Cara sprite sarung dipasang ke tangan. `scale` dari main.js = ukuran tangan / 100, dengan
 * ukuran tangan = jarak pergelangan ke pangkal jari tengah.
 *  - heightInSize: tinggi sprite dibanding ukuran tangan (ujung jari sampai ujung manset).
 *  - palmAnchor: letak pusat telapak pada sprite, dari atas (0) ke bawah (1).
 *  - palmAnchorX: letak pusat telapak dari sisi kiri sprite KIRI (ibu jari di kanan, jadi
 *    telapak agak ke kiri); sprite kanan memakai 1 - nilai ini.
 * Kepalan lebih pendek karena jarinya tertekuk. Nilai disetel dari foto tangan sungguhan:
 * ujung jari tengah ±1.04 ukuran tangan di depan pusat telapak, pergelangan ±0.69 di belakang.
 */
const GLOVE_FIT = {
  open: { heightInSize: 2.18, palmAnchor: 0.48, palmAnchorX: 0.45 },
  fist: { heightInSize: 1.77, palmAnchor: 0.36, palmAnchorX: 0.47 },
};
/** Sarung dibuat sedikit lebih besar dari tangan, seperti sarung sungguhan. */
const GLOVE_PADDING = 1.1;
const HAND_SIZE_PER_SCALE = 100;

const SCREEN_SHAKE_MS = 600;
const SCREEN_SHAKE_PX = 14;
const NET_SHAKE_MS = 900;
const NET_SHAKE_PX = 10;
const NET_CELL_PX = 30;

const GRASS_COLORS = ['#2e7d32', '#4caf50', '#66bb6a', '#7cb342', '#8bc34a'];
const PARTICLE_GRAVITY = 900;

/** @param {URL} url @returns {Promise<HTMLImageElement | null>} null kalau gagal dimuat */
function loadImage(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => {
      console.warn(`Sprite gagal dimuat: ${url}`);
      resolve(null);
    };
    img.src = url.href;
  });
}

const clamp01 = (v) => Math.min(1, Math.max(0, v));

/**
 * Menyiapkan context 2D dan memuat sprite. Sprite yang gagal dimuat diganti
 * bentuk sederhana, jadi game tetap jalan.
 * @param {HTMLCanvasElement} canvas
 * @returns {Promise<object>} handle renderer
 */
export async function createRenderer(canvas) {
  const entries = await Promise.all(
    Object.entries(SPRITE_FILES).map(async ([key, file]) => [key, await loadImage(new URL(file, SPRITE_DIR))]),
  );
  return {
    ctx: canvas.getContext('2d'),
    sprites: Object.fromEntries(entries),
    person: await createPersonCutout(canvas.width, canvas.height),
    particles: [],
    shakeMs: 0,
    netMs: 0,
    shakeX: 0,
    shakeY: 0,
    /** Waktu berjalan (ms), untuk animasi jaring dan putaran bola. */
    clock: 0,
  };
}

/**
 * Menyiapkan pemotong orang (Selfie Segmenter) supaya pemain digambar di depan gawang.
 * Kalau modelnya gagal dimuat, mengembalikan null dan gawang digambar di atas webcam saja.
 * @returns {Promise<object | null>}
 */
async function createPersonCutout(width, height) {
  // ?tanpaPotong di alamat halaman mematikan fitur ini, untuk membandingkan FPS dan rasa main.
  if (new URLSearchParams(location.search).has('tanpaPotong')) return null;
  try {
    const vision = await FilesetResolver.forVisionTasks(`${VISION_VERSION_URL}/wasm`);
    const options = (delegate) => ({
      baseOptions: { modelAssetPath: SEGMENTER_MODEL_URL, delegate },
      runningMode: 'VIDEO',
      outputConfidenceMasks: true,
      outputCategoryMask: false,
    });
    let segmenter;
    try {
      segmenter = await ImageSegmenter.createFromOptions(vision, options('GPU'));
    } catch {
      segmenter = await ImageSegmenter.createFromOptions(vision, options('CPU'));
    }

    const layer = document.createElement('canvas');
    layer.width = width;
    layer.height = height;
    const maskCanvas = document.createElement('canvas');
    return {
      segmenter,
      layer,
      layerCtx: layer.getContext('2d'),
      maskCanvas,
      maskCtx: maskCanvas.getContext('2d'),
      maskImage: null,
      lastTime: null,
      ready: false,
      runs: 0,
      avgMs: 0,
      /** Potong tiap sekian frame kamera; pending menghitung frame yang dilewati. */
      interval: 1,
      pending: 0,
      /** Timestamp terakhir yang dikirim ke model (harus selalu naik) dan hitung gagal beruntun. */
      lastStamp: 0,
      failures: 0,
    };
  } catch (err) {
    console.warn('Pemotong orang tidak tersedia, gawang digambar di atas webcam:', err);
    return null;
  }
}

/** Menyalin confidence mask (1 = orang) ke alpha pada maskImage. */
function copyMask(person, mask) {
  const { width, height } = mask;
  if (!person.maskImage || person.maskImage.width !== width || person.maskImage.height !== height) {
    person.maskCanvas.width = width;
    person.maskCanvas.height = height;
    person.maskImage = person.maskCtx.createImageData(width, height);
  }
  const confidence = mask.getAsFloat32Array();
  const pixels = person.maskImage.data;
  for (let i = 0; i < confidence.length; i++) {
    const c = confidence[i];
    // Di bawah 0.25 dianggap latar, di atas 0.75 dianggap orang; di antaranya halus.
    pixels[i * 4 + 3] = c <= 0.25 ? 0 : c >= 0.75 ? 255 : ((c - 0.25) / 0.5) * 255;
  }
  person.maskCtx.putImageData(person.maskImage, 0, 0);
}

/**
 * Untuk tiap frame kamera baru: potong orang dari webcam jadi lapisan tersendiri
 * (tercermin, sama seperti webcam), yang digambar di depan gawang.
 */
function updatePerson(renderer, videoEl) {
  const person = renderer.person;
  if (!person) return;
  const isVideo = 'currentTime' in videoEl;
  if (isVideo && (videoEl.readyState < 2 || videoEl.currentTime === person.lastTime)) return;
  if (!isVideo && performance.now() - person.lastStamp < PERSON_NON_VIDEO_INTERVAL_MS && person.ready) return;
  person.lastTime = isVideo ? videoEl.currentTime : null;
  // Kalau lambat, lewati sebagian frame; lapisan orang terakhir tetap dipakai.
  person.pending += 1;
  if (person.pending < person.interval && person.ready) return;
  person.pending = 0;

  const { width, height } = renderer.ctx.canvas;
  const startedAt = performance.now();
  // Model menolak timestamp yang tidak naik, jadi dipaksa naik minimal 1 ms.
  person.lastStamp = Math.max(startedAt, person.lastStamp + 1);
  try {
    person.segmenter.segmentForVideo(videoEl, person.lastStamp, (result) => {
      copyMask(person, result.confidenceMasks[0]);
    });
    const { layerCtx } = person;
    layerCtx.clearRect(0, 0, width, height);
    layerCtx.save();
    layerCtx.translate(width, 0);
    layerCtx.scale(-1, 1);
    layerCtx.drawImage(videoEl, 0, 0, width, height);
    layerCtx.globalCompositeOperation = 'destination-in';
    layerCtx.drawImage(person.maskCanvas, 0, 0, width, height);
    layerCtx.restore();
    person.ready = true;
    person.failures = 0;
  } catch (err) {
    // Gagal sesekali (mis. frame rusak) diabaikan; gagal terus-menerus mematikan fitur.
    person.failures += 1;
    if (person.failures === 1) console.warn('Pemotongan orang gagal:', err);
    if (person.failures >= 5) {
      console.warn('Pemotongan orang gagal terus, dimatikan:', err);
      renderer.person = null;
    }
    return;
  }

  person.runs += 1;
  if (person.runs <= PERSON_WARMUP_RUNS) return;
  const cost = performance.now() - startedAt;
  person.avgMs = person.avgMs ? person.avgMs * 0.9 + cost * 0.1 : cost;
  if (person.avgMs > PERSON_GIVE_UP_MS) {
    console.warn(`Pemotongan orang terlalu lambat (${person.avgMs.toFixed(0)} ms), dimatikan.`);
    renderer.person = null;
    return;
  }
  if (person.runs % 10 === 0) {
    const wanted = Math.min(PERSON_MAX_INTERVAL, Math.max(1, Math.ceil(person.avgMs / PERSON_BUDGET_MS)));
    if (wanted !== person.interval) {
      console.info(`Pemotongan orang ${person.avgMs.toFixed(0)} ms, dipotong tiap ${wanted} frame kamera.`);
      person.interval = wanted;
    }
  }
}

/** Bingkai gawang: jarak dari tepi layar (pecahan lebar/tinggi) dan sudut atas membulat. */
const GOAL_FRAME = { sideInset: 0.053, topInset: 0.13, cornerRadius: 26, postWidth: 10 };

/** Jalur bingkai terbuka di bawah: tiang kiri, mistar, tiang kanan. */
function goalPath(ctx, width, height) {
  const left = width * GOAL_FRAME.sideInset;
  const right = width * (1 - GOAL_FRAME.sideInset);
  const top = height * GOAL_FRAME.topInset;
  const r = GOAL_FRAME.cornerRadius;
  ctx.beginPath();
  ctx.moveTo(left, height + 4);
  ctx.lineTo(left, top + r);
  ctx.arcTo(left, top, left + r, top, r);
  ctx.lineTo(right - r, top);
  ctx.arcTo(right, top, right, top + r, r);
  ctx.lineTo(right, height + 4);
  return { left, right, top };
}

/**
 * Gawang di belakang pemain: tiang dan mistar putih menjorok dari tepi layar, jaring
 * hanya di dalam bingkai. Jaring bergetar saat kebobolan.
 */
function drawGoal(renderer) {
  const { ctx } = renderer;
  const { width, height } = ctx.canvas;
  const amp = renderer.netMs > 0 ? (NET_SHAKE_PX * renderer.netMs) / NET_SHAKE_MS : 0;
  const wave = (a, b) => amp * Math.sin(a * 0.05 + b * 0.02 + renderer.clock * 0.04);
  const rowStep = 24;

  ctx.save();
  const { left, right, top } = goalPath(ctx, width, height);

  // Jaring: selubung tipis + grid, dipotong ke bagian dalam bingkai.
  ctx.save();
  ctx.lineTo(left, height + 4);
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fillRect(left, top, right - left, height - top);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let x = left; x <= right; x += NET_CELL_PX) {
    for (let y = top; y <= height; y += rowStep) {
      if (y === top) ctx.moveTo(x + wave(y, x), y);
      else ctx.lineTo(x + wave(y, x), y);
    }
  }
  for (let y = top; y <= height; y += NET_CELL_PX) {
    for (let x = left; x <= right; x += rowStep) {
      if (x === left) ctx.moveTo(x, y + wave(x, y));
      else ctx.lineTo(x, y + wave(x, y));
    }
  }
  ctx.stroke();
  ctx.restore();

  // Tiang dan mistar: garis luar gelap lalu putih.
  goalPath(ctx, width, height);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(15, 26, 20, 0.85)';
  ctx.lineWidth = GOAL_FRAME.postWidth + 6;
  ctx.stroke();
  ctx.strokeStyle = '#f5f5f5';
  ctx.lineWidth = GOAL_FRAME.postWidth;
  ctx.stroke();
  ctx.restore();
}

/**
 * Menggambar frame webcam (dicerminkan, karena posisi tangan juga dicerminkan),
 * gawang di atasnya, lalu pemain di depan gawang, serta menentukan guncangan layar frame ini.
 * @param {object} renderer
 * @param {HTMLVideoElement} videoEl
 */
export function drawFrame(renderer, videoEl) {
  const { ctx } = renderer;
  const { width, height } = ctx.canvas;
  const strength = renderer.shakeMs > 0 ? renderer.shakeMs / SCREEN_SHAKE_MS : 0;
  renderer.shakeX = (Math.random() * 2 - 1) * SCREEN_SHAKE_PX * strength;
  renderer.shakeY = (Math.random() * 2 - 1) * SCREEN_SHAKE_PX * 0.6 * strength;

  ctx.save();
  ctx.fillStyle = '#0f1a14';
  ctx.fillRect(0, 0, width, height);
  ctx.translate(renderer.shakeX, renderer.shakeY);

  ctx.save();
  ctx.translate(width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(videoEl, 0, 0, width, height);
  ctx.restore();

  drawGoal(renderer);

  // Pemain digambar lagi di atas gawang, jadi gawang terlihat di belakang pemain.
  updatePerson(renderer, videoEl);
  if (renderer.person?.ready) ctx.drawImage(renderer.person.layer, 0, 0, width, height);
  ctx.restore();
}

/**
 * Sprite sarung di telapak: ganti buka/tutup dan ikut arah tangan. Tangan di sisi
 * kiri layar memakai sarung kiri (tampilan sudah dicerminkan), sisi kanan sarung kanan.
 * @param {object} renderer
 * @param {{x: number, y: number, angle: number, isOpen: boolean, scale: number}} glove
 */
export function drawGlove(renderer, glove) {
  const { ctx, sprites } = renderer;
  const isLeft = glove.x < ctx.canvas.width / 2;
  const key = `glove${glove.isOpen ? 'Open' : 'Fist'}${isLeft ? 'Left' : 'Right'}`;
  const sprite = sprites[key];
  const fit = GLOVE_FIT[glove.isOpen ? 'open' : 'fist'];
  const height = fit.heightInSize * HAND_SIZE_PER_SCALE * glove.scale * GLOVE_PADDING;

  ctx.save();
  ctx.translate(renderer.shakeX + glove.x, renderer.shakeY + glove.y);
  ctx.rotate(glove.angle);
  if (sprite) {
    const width = height * (sprite.width / sprite.height);
    const anchorX = isLeft ? fit.palmAnchorX : 1 - fit.palmAnchorX;
    ctx.drawImage(sprite, -width * anchorX, -height * fit.palmAnchor, width, height);
  } else {
    // Pengganti kalau sprite tidak ada: penuh = terbuka, cincin = kepal.
    ctx.fillStyle = ctx.strokeStyle = '#ffeb3b';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, height * 0.2, 0, Math.PI * 2);
    if (glove.isOpen) ctx.fill();
    else ctx.stroke();
  }
  ctx.restore();
}

/**
 * Bola pseudo-3D. `ball.scale` adalah kedekatan ke bidang gawang (0.2 awal, 1 sampai),
 * jadi bola digambar makin kecil seiring scale naik. Cincin target muncul di hit zone.
 * @param {object} renderer
 * @param {{x: number, y: number, scale: number, inHitZone: boolean}} ball
 */
export function drawBall(renderer, ball) {
  const { ctx, sprites } = renderer;
  const progress = clamp01((ball.scale - BALL_PATH.startScale) / (1 - BALL_PATH.startScale));
  const diameter = BALL_NEAR_PX + (BALL_FAR_PX - BALL_NEAR_PX) * progress;

  ctx.save();
  ctx.translate(renderer.shakeX + ball.x, renderer.shakeY + ball.y);

  if (ball.inHitZone) {
    const radius = diameter * 0.75 + Math.sin(renderer.clock * 0.02) * 4;
    // Merah = bola di zona kena; hijau = tangan sudah dalam jangkauan, ayun atau genggam sekarang.
    ctx.strokeStyle = ball.touched ? '#4cff7a' : '#ff5252';
    ctx.lineWidth = ball.touched ? 6 : 4;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.moveTo(-radius - 10, 0);
    ctx.lineTo(-radius + 12, 0);
    ctx.moveTo(radius - 12, 0);
    ctx.lineTo(radius + 10, 0);
    ctx.moveTo(0, -radius - 10);
    ctx.lineTo(0, -radius + 12);
    ctx.moveTo(0, radius - 12);
    ctx.lineTo(0, radius + 10);
    ctx.stroke();
  }

  ctx.rotate(renderer.clock * 0.006);
  if (sprites.ball) {
    const height = diameter * (sprites.ball.height / sprites.ball.width);
    ctx.drawImage(sprites.ball, -diameter / 2, -height / 2, diameter, height);
  } else {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(0, 0, diameter / 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Memunculkan partikel rumput di suatu posisi (saat tangkis), menyebar searah `direction`.
 * @param {object} renderer
 * @param {{x: number, y: number}} origin
 * @param {{vx: number, vy: number}} direction
 */
export function spawnParticles(renderer, origin, direction) {
  const base = Math.atan2(direction.vy, direction.vx);
  for (let i = 0; i < 28; i++) {
    const angle = base + (Math.random() - 0.5) * 1.6;
    const speed = 150 + Math.random() * 350;
    renderer.particles.push({
      x: origin.x,
      y: origin.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 80,
      age: 0,
      life: 500 + Math.random() * 400,
      size: 4 + Math.random() * 5,
      rotation: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 12,
      color: GRASS_COLORS[Math.floor(Math.random() * GRASS_COLORS.length)],
    });
  }
}

/**
 * Memperbarui dan menggambar partikel aktif. Dipanggil sekali per frame, jadi
 * di sini juga waktu animasi dan sisa guncangan dikurangi.
 * @param {object} renderer
 * @param {number} dt - waktu berlalu (ms)
 */
export function drawParticles(renderer, dt) {
  const { ctx } = renderer;
  renderer.clock += dt;
  renderer.shakeMs = Math.max(0, renderer.shakeMs - dt);
  renderer.netMs = Math.max(0, renderer.netMs - dt);

  const seconds = dt / 1000;
  renderer.particles = renderer.particles.filter((p) => (p.age += dt) < p.life);

  ctx.save();
  ctx.translate(renderer.shakeX, renderer.shakeY);
  for (const p of renderer.particles) {
    p.vy += PARTICLE_GRAVITY * seconds;
    p.x += p.vx * seconds;
    p.y += p.vy * seconds;
    p.rotation += p.spin * seconds;
    ctx.globalAlpha = 1 - p.age / p.life;
    ctx.fillStyle = p.color;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    ctx.fillRect(-p.size / 2, -p.size / 5, p.size, p.size / 2.5);
    ctx.restore();
  }
  ctx.restore();
}

/** Guncangan jaring + layar saat kebobolan. */
export function triggerGoalShake(renderer) {
  renderer.shakeMs = SCREEN_SHAKE_MS;
  renderer.netMs = NET_SHAKE_MS;
}

const HUD_BG = 'rgba(15, 26, 20, 0.85)';
const HUD_ACCENT = '#d4ff3a';

/** Kotak gelap membulat di belakang teks HUD. */
function fillBox(ctx, x, y, w, h, radius) {
  ctx.fillStyle = HUD_BG;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
}

/** @param {number} ms @returns {string} mm:ss */
function formatClock(ms) {
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * Skor (atas tengah), FPS dan latensi (kiri bawah), timer REC (kanan atas),
 * dan tanda arah peluit. Hanya memakai renderer.ctx.
 * @param {{ctx: CanvasRenderingContext2D}} renderer
 * @param {{score: number, saves: number, conceded: number, shoutsLeft: number,
 *   fps: number, latencyMs: number, recordingMs: number | null,
 *   whistleSide: 'left' | 'right' | null}} hud
 */
export function drawHud(renderer, hud) {
  const { ctx } = renderer;
  const { width, height } = ctx.canvas;
  ctx.save();
  ctx.textBaseline = 'middle';

  // Bar skor: ukur dulu tiga teksnya supaya kotaknya pas.
  const parts = [
    { text: `Skor ${hud.score}`, font: 'bold 20px sans-serif', color: '#fff' },
    { text: `Selamat ${hud.saves} · Kebobolan ${hud.conceded}`, font: '13px sans-serif', color: '#fff' },
    { text: `Teriak ${hud.shoutsLeft}`, font: 'bold 15px sans-serif', color: HUD_ACCENT },
  ];
  const gap = 28;
  const padding = 18;
  for (const part of parts) {
    ctx.font = part.font;
    part.width = ctx.measureText(part.text).width;
  }
  const barWidth = parts.reduce((sum, p) => sum + p.width, 0) + gap * 2 + padding * 2;
  let x = (width - barWidth) / 2;
  fillBox(ctx, x, 10, barWidth, 40, 14);
  x += padding;
  for (const part of parts) {
    ctx.font = part.font;
    ctx.fillStyle = part.color;
    ctx.fillText(part.text, x, 30);
    x += part.width + gap;
  }

  // FPS dan latensi, selalu tampil.
  ctx.font = 'bold 14px sans-serif';
  const perf = `${hud.fps.toFixed(0)} FPS · ${hud.latencyMs.toFixed(0)} ms`;
  fillBox(ctx, 10, height - 38, ctx.measureText(perf).width + 20, 28, 8);
  ctx.fillStyle = '#fff';
  ctx.fillText(perf, 20, height - 24);

  if (hud.recordingMs !== null) {
    const rec = `REC ${formatClock(hud.recordingMs)}`;
    const recWidth = ctx.measureText(rec).width + 40;
    fillBox(ctx, width - recWidth - 10, 14, recWidth, 32, 14);
    ctx.fillStyle = '#ff3b3b';
    ctx.beginPath();
    ctx.arc(width - recWidth + 6, 30, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(rec, width - recWidth + 18, 30);
  }

  if (hud.whistleSide) {
    const isLeft = hud.whistleSide === 'left';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = isLeft ? 'left' : 'right';
    ctx.lineWidth = 4;
    ctx.strokeStyle = HUD_BG;
    ctx.fillStyle = HUD_ACCENT;
    const cue = isLeft ? '((( peluit dari kiri' : 'peluit dari kanan )))';
    const cueX = isLeft ? 16 : width - 16;
    ctx.strokeText(cue, cueX, 72);
    ctx.fillText(cue, cueX, 72);
  }

  ctx.restore();
}

/**
 * Panel debug: landmark, pusat dan arah telapak, openness, speed, dan RMS mic.
 * Hanya memakai renderer.ctx.
 * @param {{ctx: CanvasRenderingContext2D}} renderer
 * @param {{
 *   landmarks: Array<Array<{x: number, y: number}>>,
 *   hands: Array<{center: {x: number, y: number}, size: number, angle: number,
 *     openness: number, speed: number, isOpen: boolean}>,
 *   rms: number
 * }} debug - landmarks asli MediaPipe (0..1, belum dicerminkan);
 *   hands dari tracker (piksel canvas, sudah dicerminkan)
 */
export function drawDebugPanel(renderer, debug) {
  const { ctx } = renderer;
  const { width, height } = ctx.canvas;
  ctx.save();

  ctx.fillStyle = '#ff3b5c';
  for (const hand of debug.landmarks) {
    for (const p of hand) {
      ctx.beginPath();
      ctx.arc((1 - p.x) * width, p.y * height, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.font = 'bold 14px sans-serif';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = '#00e676';
  ctx.lineWidth = 2;
  debug.hands.forEach((hand, i) => {
    const { x, y } = hand.center;
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, Math.PI * 2);
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.sin(hand.angle) * hand.size, y - Math.cos(hand.angle) * hand.size);
    ctx.stroke();
    // Nomor ini cocok dengan baris di panel.
    ctx.fillStyle = '#00e676';
    ctx.fillText(`${i + 1}`, x + 14, y);
  });

  const rows = [
    `Mic ${debug.rms.toFixed(2)}`,
    ...debug.hands.map(
      (hand, i) =>
        `${i + 1}. ${hand.isOpen ? 'Terbuka' : 'Kepal'} ${hand.openness.toFixed(2)} | ` +
        `Cepat ${hand.speed.toFixed(2)} | ${((hand.angle * 180) / Math.PI).toFixed(0)}°`,
    ),
  ];
  ctx.font = '14px ui-monospace, Consolas, monospace';
  const panelWidth = Math.max(...rows.map((r) => ctx.measureText(r).width)) + 20;
  const top = 92;
  fillBox(ctx, 10, top, panelWidth, rows.length * 22 + 12, 8);
  ctx.fillStyle = '#fff';
  rows.forEach((row, i) => ctx.fillText(row, 20, top + 17 + i * 22));

  ctx.restore();
}
