/**
 * Render Canvas 2D: webcam, gawang (tiang, mistar, jaring), sarung dan bola,
 * partikel, HUD skor/FPS, guncangan layar, dan panel debug.
 *
 * Urutan gambar tiap frame (diatur main.js): drawFrame, drawBall, drawGlove, drawSaved,
 * drawParticles, drawEffects, lalu HUD. Guncangan layar dihitung di drawFrame dan dipakai
 * semua fungsi gambar di bawah, jadi HUD tetap diam.
 */

import { FilesetResolver, ImageSegmenter } from 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/vision_bundle.mjs';
import { BALL_PATH, DEFLECT_MS, SHOUT } from './game.js';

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
const SPARK_COLORS = ['#ffffff', '#fff59d', '#ffd54f', '#d4ff3a'];
const PARTICLE_GRAVITY = 900;

/** Lama tiap bagian efek penyelamatan (ms). */
const SAVE_FX = {
  /** Bola tertangkap menempel di sarung selama ini, lalu hilang. */
  caughtMs: 650,
  /** Waktu bola tertarik masuk ke sarung. */
  snapMs: 110,
  /** Sarung yang kena membesar sebentar; bola tertangkap ikut memipih. */
  pulseMs: 260,
  ringMs: 420,
  popupMs: 1100,
  shakeMs: 180,
};
/** Titik efek mengikuti tangan terlacak terdekat dalam jarak ini (piksel). */
const FOLLOW_PX = 160;
const CATCH_COLOR = '#d4ff3a';
const PARRY_COLOR = '#7fdcff';

const easeOut = (t) => 1 - (1 - t) ** 3;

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
  // Canvas tidak menunggu font sendiri; tanpa ini HUD frame pertama memakai font cadangan.
  // Didaftarkan di sini juga supaya halaman tanpa css/style.css (mis. tes) tetap memakainya.
  const hudFont = new FontFace('Big Shoulders Display', `url(${new URL('../assets/fonts/big-shoulders-display-800.woff2', import.meta.url)})`, { weight: '800' });
  document.fonts.add(hudFont);
  await hudFont.load().catch((err) => console.warn('Font HUD gagal dimuat, pakai font sistem:', err));
  const entries = await Promise.all(
    Object.entries(SPRITE_FILES).map(async ([key, file]) => [key, await loadImage(new URL(file, SPRITE_DIR))]),
  );
  return {
    ctx: canvas.getContext('2d'),
    sprites: Object.fromEntries(entries),
    person: await createPersonCutout(canvas.width, canvas.height),
    particles: [],
    /** Penyelamatan terakhir (lihat triggerSave), gelombang, dan teks poin. */
    save: null,
    rings: [],
    popups: [],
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
  const height = fit.heightInSize * HAND_SIZE_PER_SCALE * glove.scale * GLOVE_PADDING * glovePulse(renderer, glove);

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
  const diameter = ballDiameter(ball.scale);
  const { save } = renderer;
  const deflectAge = save?.type === 'parry' ? renderer.clock - save.born : Infinity;
  const deflecting = deflectAge < DEFLECT_MS;

  if (deflecting) {
    // Jejak bola yang ditepis: salinan bayangan di posisi beberapa frame terakhir.
    save.trail.push({ x: ball.x, y: ball.y });
    if (save.trail.length > 7) save.trail.shift();
    ctx.save();
    ctx.translate(renderer.shakeX, renderer.shakeY);
    ctx.fillStyle = '#fff';
    save.trail.forEach((p, i) => {
      const k = i / save.trail.length;
      ctx.globalAlpha = 0.05 + 0.3 * k;
      ctx.beginPath();
      ctx.arc(p.x, p.y, (diameter / 2) * (0.55 + 0.4 * k), 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  ctx.save();
  // Bola tepisan memudar di akhir pantulan, bukan hilang mendadak.
  if (deflecting) ctx.globalAlpha = clamp01((DEFLECT_MS - deflectAge) / 160);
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

  // Setelah ditepis, bola berputar jauh lebih cepat.
  ctx.rotate(renderer.clock * 0.006 + (deflecting ? deflectAge * 0.03 : 0));
  drawBallSprite(ctx, sprites, diameter);
  ctx.restore();
}

/** Diameter bola (piksel) untuk skala kedekatan `scale` (lihat drawBall). */
function ballDiameter(scale) {
  const progress = clamp01((scale - BALL_PATH.startScale) / (1 - BALL_PATH.startScale));
  return BALL_NEAR_PX + (BALL_FAR_PX - BALL_NEAR_PX) * progress;
}

/** Sprite bola berpusat di (0, 0); lingkaran putih kalau sprite tidak ada. */
function drawBallSprite(ctx, sprites, diameter) {
  if (sprites.ball) {
    const height = diameter * (sprites.ball.height / sprites.ball.width);
    ctx.drawImage(sprites.ball, -diameter / 2, -height / 2, diameter, height);
  } else {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(0, 0, diameter / 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

const midpoint = (points) => ({
  x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
  y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
});

/**
 * Efek saat bola diselamatkan: teks "DITANGKAP!"/"DITEPIS!" dengan poinnya, gelombang di
 * titik kena, percikan, getar kecil, lalu animasi bola dan sarung (drawSaved, drawGlove).
 * @param {object} renderer
 * @param {'catch' | 'parry'} type
 * @param {{x: number, y: number, scale: number, points: number,
 *   hands: Array<{x: number, y: number}>, vx?: number, vy?: number}} save - payload event game.js
 */
export function triggerSave(renderer, type, save) {
  const isCatch = type === 'catch';
  const born = renderer.clock;
  const hands = save.hands.length ? save.hands.map((p) => ({ ...p })) : [{ x: save.x, y: save.y }];
  renderer.save = { type, born, x: save.x, y: save.y, diameter: ballDiameter(save.scale), hands, trail: [] };

  const color = isCatch ? CATCH_COLOR : PARRY_COLOR;
  // Tangkap: gelombang di tiap sarung yang memegang; tepis: di titik benturan dengan bola.
  for (const p of isCatch ? hands : [save]) renderer.rings.push({ x: p.x, y: p.y, born, color });

  const anchor = isCatch ? midpoint(hands) : save;
  const { width, height } = renderer.ctx.canvas;
  renderer.popups.push({
    // Dijaga di dalam layar dan di bawah bar skor.
    x: Math.min(width - 130, Math.max(130, anchor.x)),
    // Di atas ujung jari sarung (±120 px di atas telapak untuk tangan seukuran rata-rata).
    y: Math.min(height - 70, Math.max(120, anchor.y - 120)),
    born,
    text: isCatch ? 'DITANGKAP!' : 'DITEPIS!',
    points: `+${save.points}`,
    color,
  });

  renderer.shakeMs = Math.max(renderer.shakeMs, SAVE_FX.shakeMs);
  if (isCatch) spawnParticles(renderer, anchor, { vx: 0, vy: -1 }, SPARK_COLORS, Math.PI * 2);
  else spawnParticles(renderer, save, save);
}

/** Pengali ukuran sarung: membesar sebentar kalau sarung ini yang baru menyelamatkan. */
function glovePulse(renderer, glove) {
  const { save } = renderer;
  if (!save) return 1;
  const age = renderer.clock - save.born;
  if (age > SAVE_FX.pulseMs) return 1;
  const hit = save.hands.some((p) => Math.hypot(p.x - glove.x, p.y - glove.y) < 40);
  return hit ? 1 + 0.2 * Math.sin((age / SAVE_FX.pulseMs) * Math.PI) : 1;
}

/**
 * Mengikutkan titik tangan penyelamatan terakhir ke tangan terlacak terdekat, lalu
 * menggambar bola tertangkap: tertarik ke sarung (atau ke tengah dua sarung), memipih
 * sesaat, ikut bergerak bersama tangan, lalu memudar. Dipanggil setelah drawGlove: sarung
 * lebih besar dari bola, jadi bola di belakangnya tidak terlihat.
 * @param {object} renderer
 * @param {Array<{x: number, y: number}>} handCenters - pusat telapak terlacak frame ini
 */
export function drawSaved(renderer, handCenters) {
  const { ctx, sprites, save } = renderer;
  if (!save) return;
  const age = renderer.clock - save.born;
  if (age > Math.max(SAVE_FX.caughtMs, DEFLECT_MS)) {
    renderer.save = null;
    return;
  }
  for (const p of save.hands) {
    let best = null;
    let bestDist = FOLLOW_PX;
    for (const c of handCenters) {
      const d = Math.hypot(c.x - p.x, c.y - p.y);
      if (d <= bestDist) [best, bestDist] = [c, d];
    }
    if (best) Object.assign(p, { x: best.x, y: best.y });
  }
  if (save.type !== 'catch' || age > SAVE_FX.caughtMs) return;

  const target = midpoint(save.hands);
  const snap = easeOut(clamp01(age / SAVE_FX.snapMs));
  const squash = Math.sin(clamp01(age / SAVE_FX.pulseMs) * Math.PI) * 0.25;
  // Dua tangan menekan bola dari samping; satu tangan menelan bola ke telapak.
  const [sx, sy] = save.hands.length >= 2 ? [1 - squash, 1 + squash * 0.5] : [1 - squash * 0.6, 1 - squash * 0.6];
  const shrink = 1 - 0.15 * clamp01(age / SAVE_FX.caughtMs);

  ctx.save();
  ctx.globalAlpha = clamp01((SAVE_FX.caughtMs - age) / (SAVE_FX.caughtMs * 0.35));
  ctx.translate(
    renderer.shakeX + save.x + (target.x - save.x) * snap,
    renderer.shakeY + save.y + (target.y - save.y) * snap,
  );
  ctx.scale(sx * shrink, sy * shrink);
  drawBallSprite(ctx, sprites, save.diameter);
  ctx.restore();
}

/**
 * Gelombang di titik kena dan teks poin yang melayang naik. Dipanggil setelah
 * drawParticles (yang memajukan jam animasi), di atas sarung.
 * @param {object} renderer
 */
export function drawEffects(renderer) {
  const { ctx, clock } = renderer;
  renderer.rings = renderer.rings.filter((r) => clock - r.born < SAVE_FX.ringMs);
  renderer.popups = renderer.popups.filter((p) => clock - p.born < SAVE_FX.popupMs);

  ctx.save();
  ctx.translate(renderer.shakeX, renderer.shakeY);
  for (const r of renderer.rings) {
    const t = (clock - r.born) / SAVE_FX.ringMs;
    ctx.globalAlpha = 1 - t;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = 9 * (1 - t) + 1;
    ctx.beginPath();
    ctx.arc(r.x, r.y, 20 + 75 * easeOut(t), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = HUD_BG;
  for (const p of renderer.popups) {
    const age = clock - p.born;
    const t = age / SAVE_FX.popupMs;
    // Muncul membesar melewati ukuran asli lalu mengendap, naik pelan, memudar di akhir.
    const pop = age < 140 ? 0.6 + 0.6 * (age / 140) : 1.2 - 0.2 * clamp01((age - 140) / 120);
    ctx.globalAlpha = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
    ctx.save();
    ctx.translate(p.x, p.y - 45 * easeOut(t));
    ctx.scale(pop, pop);
    ctx.lineWidth = 7;
    ctx.font = display(40);
    ctx.letterSpacing = '1.5px';
    ctx.strokeText(p.text, 0, 0);
    ctx.fillStyle = '#fff';
    ctx.fillText(p.text, 0, 0);
    ctx.font = display(56);
    ctx.letterSpacing = '0px';
    ctx.strokeText(p.points, 0, 46);
    ctx.fillStyle = p.color;
    ctx.fillText(p.points, 0, 46);
    ctx.restore();
  }
  ctx.restore();
}

/**
 * Memunculkan partikel di suatu posisi, menyebar searah `direction` selebar `spread`
 * radian. Bawaannya rumput (tangkis); tangkap memakai percikan kilau ke segala arah.
 * @param {object} renderer
 * @param {{x: number, y: number}} origin
 * @param {{vx: number, vy: number}} direction
 * @param {string[]} [colors]
 * @param {number} [spread]
 */
export function spawnParticles(renderer, origin, direction, colors = GRASS_COLORS, spread = 1.6) {
  const base = Math.atan2(direction.vy, direction.vx);
  for (let i = 0; i < 28; i++) {
    const angle = base + (Math.random() - 0.5) * spread;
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
      color: colors[Math.floor(Math.random() * colors.length)],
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
const HUD_MUTED = '#9bb3a3';
/** Warna garis dan tinta gelap, sama dengan --border dan --accent-ink di css/style.css. */
const HUD_BORDER = '#2c4a37';
const HUD_INK = '#0f1a14';
const SHOUT_SLOTS = SHOUT.MAX_PER_ROUND;

/**
 * Semua teks canvas memakai satu huruf: huruf papan skor judul game. Label kecil dan data
 * dibedakan lewat ukuran, jarak huruf, dan warna, bukan huruf lain.
 */
const FONT_DISPLAY = "'Big Shoulders Display', system-ui, sans-serif";
const display = (px) => `800 ${px}px ${FONT_DISPLAY}`;
const FONT_LABEL = display(13);
const FONT_DATA = display(15);

/** Panel HUD: latar gelap membulat dengan garis tepi, sama untuk semua kotak di canvas. */
function fillBox(ctx, x, y, w, h, radius) {
  ctx.fillStyle = HUD_BG;
  ctx.strokeStyle = HUD_BORDER;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  ctx.stroke();
}

/**
 * Pesan di tengah layar (instruksi dan hasil kalibrasi) dalam panel HUD.
 * @param {{ctx: CanvasRenderingContext2D}} renderer
 * @param {string} text
 */
export function drawBanner(renderer, text) {
  const { ctx } = renderer;
  const { width, height } = ctx.canvas;
  ctx.save();
  ctx.font = display(24);
  ctx.letterSpacing = '0.5px';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const boxWidth = ctx.measureText(text).width + 48;
  fillBox(ctx, (width - boxWidth) / 2, height / 2 - 28, boxWidth, 56, 14);
  ctx.fillStyle = '#fff';
  ctx.fillText(text, width / 2, height / 2 + 1);
  ctx.restore();
}

/** Huruf label HUD: kecil, kapital, direnggangkan supaya tetap terbaca di atas video. */
function setLabel(ctx) {
  ctx.font = FONT_LABEL;
  ctx.letterSpacing = '1.2px';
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
  const { canvas } = ctx;
  // Canvas tampil kecil (mis. di HP) membuat HUD ikut mengecil; HUD digambar lebih besar
  // sebanding supaya label tetap terbaca. Di layar lebar skalanya 1.
  // Maks. 1.6: papan skor (±490 px) masih muat di canvas 854 px.
  const s = Math.min(1.6, Math.max(1, canvas.width / (canvas.clientWidth || canvas.width)));
  const width = canvas.width / s;
  const height = canvas.height / s;
  const now = performance.now();
  ctx.save();
  ctx.scale(s, s);

  const boardRight = drawScoreboard(ctx, renderer, hud, width, now);

  // FPS dan latensi: info teknis, sengaja kecil dan redup.
  ctx.textBaseline = 'middle';
  ctx.font = FONT_DATA;
  ctx.letterSpacing = '0px';
  const perf = `${hud.fps.toFixed(0)} FPS · ${hud.latencyMs.toFixed(0)} ms`;
  fillBox(ctx, 10, height - 38, ctx.measureText(perf).width + 20, 28, 8);
  ctx.fillStyle = HUD_MUTED;
  ctx.fillText(perf, 20, height - 24);

  if (hud.recordingMs !== null) drawRecBadge(ctx, hud.recordingMs, width, now, boardRight);
  if (hud.whistleSide) drawWhistleCue(ctx, hud.whistleSide, width, height, now);

  ctx.restore();
}

/**
 * Papan skor siaran di atas tengah: petak SKOR lime (gaya tombol utama halaman) yang
 * berdenyut saat skor naik, lalu SELAMAT dan KEBOBOLAN, lalu jatah TERIAK sebagai penanda.
 */
function drawScoreboard(ctx, renderer, hud, width, now) {
  if (renderer.hudScore !== undefined && hud.score > renderer.hudScore) renderer.hudBumpAt = now;
  renderer.hudScore = hud.score;
  const bump = renderer.hudBumpAt ? Math.max(0, 1 - (now - renderer.hudBumpAt) / 450) : 0;

  const top = 8;
  const h = 52;
  const baseline = top + 39;
  const pad = 16;
  const labelGap = 7;
  const measureLabel = (text) => {
    setLabel(ctx);
    return ctx.measureText(text).width;
  };
  const measureNumber = (text, px) => {
    ctx.font = display(px);
    ctx.letterSpacing = '0px';
    return ctx.measureText(text).width;
  };

  const score = String(hud.score);
  const skorLabel = measureLabel('SKOR');
  const tileW = pad + skorLabel + labelGap + Math.max(measureNumber(score, 38), 22) + pad;
  const stats = [
    ['SELAMAT', String(hud.saves)],
    ['KEBOBOLAN', String(hud.conceded)],
  ].map(([label, value]) => ({ label, value, lw: measureLabel(label), vw: measureNumber(value, 26) }));
  const pipR = 5;
  const pipGap = 7;
  const pipsW = SHOUT_SLOTS * pipR * 2 + (SHOUT_SLOTS - 1) * pipGap;
  const teriakLabel = measureLabel('TERIAK');
  const sections = [
    ...stats.map((st) => st.lw + labelGap + st.vw),
    teriakLabel + labelGap + 2 + pipsW,
  ];
  const total = tileW + sections.reduce((sum, w) => sum + w + pad * 2, 0);
  const x0 = (width - total) / 2;

  // Panel dan bingkai: warna latar dan garis halaman.
  ctx.fillStyle = HUD_BG;
  ctx.strokeStyle = HUD_BORDER;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x0, top, total, h, 12);
  ctx.fill();
  ctx.stroke();

  // Petak skor.
  ctx.fillStyle = HUD_ACCENT;
  ctx.beginPath();
  ctx.roundRect(x0, top, tileW, h, [12, 0, 0, 12]);
  ctx.fill();
  if (bump > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${0.45 * bump})`;
    ctx.fill();
  }
  ctx.textBaseline = 'alphabetic';
  setLabel(ctx);
  ctx.fillStyle = 'rgba(15, 26, 20, 0.7)';
  ctx.fillText('SKOR', x0 + pad, baseline);
  const numX = x0 + pad + skorLabel + labelGap;
  ctx.save();
  // Denyut membesar dari kaki angka, jadi angka tidak melompat dari garis dasarnya.
  ctx.translate(numX, baseline);
  ctx.scale(1 + 0.18 * bump, 1 + 0.18 * bump);
  ctx.font = display(38);
  ctx.letterSpacing = '0px';
  ctx.fillStyle = HUD_INK;
  ctx.fillText(score, 0, 0);
  ctx.restore();

  // Bagian lain dipisah garis tipis.
  let x = x0 + tileW;
  const divider = () => {
    ctx.strokeStyle = HUD_BORDER;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, top + 12);
    ctx.lineTo(x, top + h - 12);
    ctx.stroke();
  };
  stats.forEach((st, i) => {
    if (i > 0) divider();
    setLabel(ctx);
    ctx.fillStyle = HUD_MUTED;
    ctx.fillText(st.label, x + pad, baseline);
    ctx.font = display(26);
    ctx.letterSpacing = '0px';
    ctx.fillStyle = '#fff';
    ctx.fillText(st.value, x + pad + st.lw + labelGap, baseline);
    x += st.lw + labelGap + st.vw + pad * 2;
  });

  divider();
  setLabel(ctx);
  ctx.fillStyle = HUD_MUTED;
  ctx.fillText('TERIAK', x + pad, baseline);
  // Penanda jatah teriak: penuh = masih ada, cincin = sudah dipakai.
  let px = x + pad + teriakLabel + labelGap + 2 + pipR;
  for (let i = 0; i < SHOUT_SLOTS; i++) {
    ctx.beginPath();
    ctx.arc(px, baseline - 5, pipR, 0, Math.PI * 2);
    if (i < hud.shoutsLeft) {
      ctx.fillStyle = HUD_ACCENT;
      ctx.fill();
    } else {
      ctx.strokeStyle = HUD_BORDER;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    px += pipR * 2 + pipGap;
  }
  return x0 + total;
}

/**
 * Lencana REC kanan atas dengan titik merah yang berdenyut. Turun ke bawah papan skor
 * kalau keduanya bertabrakan (layar sempit).
 */
function drawRecBadge(ctx, recordingMs, width, now, boardRight) {
  const clock = formatClock(recordingMs);
  setLabel(ctx);
  const labelWidth = ctx.measureText('REC').width;
  ctx.font = display(22);
  ctx.letterSpacing = '0.5px';
  const recWidth = 30 + labelWidth + 8 + ctx.measureText(clock).width + 14;
  const left = width - recWidth - 10;
  const y = left < boardRight + 8 ? 68 : 12;
  fillBox(ctx, left, y, recWidth, 36, 14);
  ctx.globalAlpha = 0.55 + 0.45 * Math.sin(now / 220);
  ctx.fillStyle = '#ff3b3b';
  ctx.beginPath();
  ctx.arc(left + 17, y + 18, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.textBaseline = 'alphabetic';
  setLabel(ctx);
  ctx.fillStyle = '#fff';
  ctx.fillText('REC', left + 30, y + 26);
  ctx.font = display(22);
  ctx.letterSpacing = '0.5px';
  ctx.fillText(clock, left + 30 + labelWidth + 8, y + 26);
}

/**
 * Arah peluit: tiga chevron lime di tepi layar yang menyala bergantian ke arah luar,
 * dengan tulisan PELUIT DARI KIRI/KANAN di bawahnya.
 */
function drawWhistleCue(ctx, side, width, height, now) {
  const isLeft = side === 'left';
  const dir = isLeft ? -1 : 1;
  const cy = height * 0.45;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < 3; i++) {
    // i = 0 paling luar; gelombang terang berjalan dari dalam ke tepi.
    const cx = isLeft ? 26 + 20 * i : width - 26 - 20 * i;
    const alpha = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(now / 110 + i * 1.2));
    ctx.beginPath();
    ctx.moveTo(cx - dir * 12, cy - 20);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx - dir * 12, cy + 20);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = HUD_BG;
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = HUD_ACCENT;
    ctx.lineWidth = 5;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.textBaseline = 'middle';
  ctx.textAlign = isLeft ? 'left' : 'right';
  ctx.font = display(22);
  ctx.letterSpacing = '1px';
  ctx.lineWidth = 6;
  ctx.strokeStyle = HUD_BG;
  ctx.fillStyle = HUD_ACCENT;
  const label = isLeft ? 'PELUIT DARI KIRI' : 'PELUIT DARI KANAN';
  const lx = isLeft ? 14 : width - 14;
  ctx.strokeText(label, lx, cy + 44);
  ctx.fillText(label, lx, cy + 44);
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

  ctx.font = display(16);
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
  ctx.font = display(16);
  ctx.letterSpacing = '0.5px';
  const panelWidth = Math.max(...rows.map((r) => ctx.measureText(r).width)) + 20;
  const top = 92;
  fillBox(ctx, 10, top, panelWidth, rows.length * 22 + 12, 8);
  ctx.fillStyle = '#fff';
  rows.forEach((row, i) => ctx.fillText(row, 20, top + 17 + i * 22));

  ctx.restore();
}
