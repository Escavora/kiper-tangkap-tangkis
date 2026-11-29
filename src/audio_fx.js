/**
 * Analisis audio (volume mic / deteksi teriakan) dan efek suara:
 * gema stadion, peluit kiri/kanan, serta bunyi "dug"/"plak".
 * Semua suara dicampur ke satu jalur untuk speaker dan rekaman.
 */

/** Batas RMS yang dianggap teriakan (diukur di tests/audio_test.html). */
export const SHOUT_THRESHOLD = 0.15;

/** Jeda minimal antar dua teriakan, dalam ms. */
export const SHOUT_COOLDOWN_MS = 1000;

/** Volume semua efek (0-1), disisakan ruang supaya tidak pecah. */
const MASTER_GAIN = 0.8;

/** Panjang buffer noise (detik), cukup untuk bunyi terpanjang 0,15 detik. */
const NOISE_SECONDS = 1;

/** Buffer sampel per analyser, supaya getRms() tidak membuat array baru tiap frame. */
const sampleBuffers = new WeakMap();

/**
 * Menyusun jalur audio: analyser untuk mic, mixer utama, dan jalur rekaman.
 *
 *   mic → analyser                       (hanya dianalisis)
 *   efek → master → compressor → speaker
 *                              └→ recordDestination (untuk recorder.js)
 *
 * @param {AudioContext} audioContext
 * @param {MediaStreamAudioSourceNode} micSource
 * @returns {object} engine audio
 */
export function createAudioEngine(audioContext, micSource) {
  const analyser = audioContext.createAnalyser();
  analyser.fftSize = 2048; // ±43 ms suara per pembacaan
  analyser.smoothingTimeConstant = 0;
  micSource.connect(analyser); // tidak ke speaker, supaya tidak dengung

  const master = audioContext.createGain();
  master.gain.value = MASTER_GAIN;

  // Mencegah suara pecah saat beberapa bunyi tumpuk.
  const compressor = audioContext.createDynamicsCompressor();
  compressor.threshold.value = -12;
  compressor.ratio.value = 4;

  const recordDestination = audioContext.createMediaStreamDestination();
  master.connect(compressor);
  compressor.connect(audioContext.destination);
  compressor.connect(recordDestination);

  return {
    ctx: audioContext,
    micSource,
    analyser,
    master,
    compressor,
    recordDestination,
    noiseBuffer: createNoiseBuffer(audioContext, NOISE_SECONDS),
    shout: { active: false, lastAt: -Infinity },
  };
}

/**
 * Membaca volume mic saat ini (RMS) dari AnalyserNode.
 * @param {AnalyserNode} analyser
 * @returns {number} 0 (hening) sampai 1 (maksimal)
 */
export function getRms(analyser) {
  let buf = sampleBuffers.get(analyser);
  if (!buf || buf.length !== analyser.fftSize) {
    buf = new Float32Array(analyser.fftSize);
    sampleBuffers.set(analyser, buf);
  }
  analyser.getFloatTimeDomainData(buf);

  // RMS = akar dari rata-rata kuadrat sampel
  let sum = 0;
  for (let i = 0; i < buf.length; i++) {
    sum += buf[i] * buf[i];
  }
  return Math.sqrt(sum / buf.length);
}

/**
 * Mengembalikan true kalau RMS melewati batas teriakan.
 * @param {number} rms
 * @param {number} threshold
 * @returns {boolean}
 */
export function isShout(rms, threshold) {
  return rms >= threshold;
}

/**
 * Seperti isShout(), tapi hanya true sekali per teriakan, dengan jeda.
 * @param {object} engine
 * @param {number} rms
 * @param {number} [threshold=SHOUT_THRESHOLD]
 * @param {number} [now=performance.now()] - waktu dalam ms
 * @returns {boolean} true hanya di frame awal teriakan baru
 */
export function detectShout(engine, rms, threshold = SHOUT_THRESHOLD, now = performance.now()) {
  const state = engine.shout;

  // Volume harus turun dulu sebelum teriakan berikutnya dihitung.
  if (!isShout(rms, threshold)) {
    state.active = false;
    return false;
  }
  if (state.active || now - state.lastAt < SHOUT_COOLDOWN_MS) {
    return false;
  }
  state.active = true;
  state.lastAt = now;
  return true;
}

/**
 * Mengalirkan mic lewat DelayNode + feedback gain selama durasi tertentu.
 * @param {object} engine
 * @param {number} durationMs
 */
export function enableEcho(engine, durationMs) {
  // TODO
}

/**
 * Peluit diarahkan sesuai target tendangan: pan = (xTarget / lebar) * 2 - 1.
 * @param {object} engine
 * @param {number} pan - nilai -1 (kiri) sampai 1 (kanan)
 */
export function playWhistle(engine, pan) {
  // TODO
}

/**
 * Bunyi tangkap: noise low-pass + nada sine turun, hasilnya "dug" berat.
 * @param {object} engine
 */
export function playCatchSound(engine) {
  playNoiseHit(engine, { type: 'lowpass', frequency: 400, q: 1, duration: 0.15, peak: 0.9 });
  playThump(engine, { from: 140, to: 50, duration: 0.18, peak: 0.8 });
}

/**
 * Bunyi tangkis: noise high-pass pendek, hasilnya "plak" tajam.
 * @param {object} engine
 */
export function playParrySound(engine) {
  playNoiseHit(engine, { type: 'highpass', frequency: 2000, q: 0.8, duration: 0.08, peak: 1 });
}

/** Bunyi kebobolan: sorakan penonton lawan. */
export function playGoalSound(engine) {
  // TODO
}

/**
 * Stream audio dari mixer utama, dipakai recorder.
 * @param {object} engine
 * @returns {MediaStream}
 */
export function getOutputStream(engine) {
  // TODO
}

/**
 * Membuat buffer white noise satu channel.
 * @param {AudioContext} ctx
 * @param {number} seconds
 * @returns {AudioBuffer}
 */
function createNoiseBuffer(ctx, seconds) {
  const buffer = ctx.createBuffer(1, Math.round(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

/**
 * Memberi volume naik cepat lalu meredup ke sebuah GainNode.
 * @param {GainNode} env
 * @param {number} t - waktu mulai (detik)
 * @param {number} peak - volume puncak
 * @param {number} duration - durasi (detik)
 */
function applyEnvelope(env, t, peak, duration) {
  // Ramp eksponensial tidak bisa sampai 0, jadi pakai 0.0001 (tak terdengar).
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(peak, t + 0.005);
  env.gain.exponentialRampToValueAtTime(0.0001, t + duration);
}

/**
 * Memutar semburan noise pendek yang sudah difilter.
 * @param {object} engine
 * @param {{type: BiquadFilterType, frequency: number, q: number,
 *          duration: number, peak: number}} opts
 */
function playNoiseHit(engine, { type, frequency, q, duration, peak }) {
  const { ctx } = engine;
  const t = ctx.currentTime;

  const source = ctx.createBufferSource();
  source.buffer = engine.noiseBuffer;

  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = frequency;
  filter.Q.value = q;

  const env = ctx.createGain();
  applyEnvelope(env, t, peak, duration);

  source.connect(filter).connect(env).connect(engine.master);
  // Titik mulai acak supaya bunyi berulang tidak terdengar sama persis.
  source.start(t, Math.random() * (NOISE_SECONDS - duration));
  source.stop(t + duration + 0.02);
}

/**
 * Memutar nada sine yang turun cepat, seperti benturan tumpul.
 * @param {object} engine
 * @param {{from: number, to: number, duration: number, peak: number}} opts
 */
function playThump(engine, { from, to, duration, peak }) {
  const { ctx } = engine;
  const t = ctx.currentTime;

  const osc = ctx.createOscillator();
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + duration);

  const env = ctx.createGain();
  applyEnvelope(env, t, peak, duration);

  osc.connect(env).connect(engine.master);
  osc.start(t);
  osc.stop(t + duration + 0.02);
}
