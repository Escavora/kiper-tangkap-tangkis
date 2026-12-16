/**
 * Deteksi teriakan dan efek suara (gema, peluit, "dug"/"plak", menang/kalah).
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

/** Gema: jarak antar pantulan (detik) dan sisa volume tiap pantulan (harus < 1). */
const ECHO_DELAY_S = 0.25;
const ECHO_FEEDBACK = 0.45;

/** Pantulan makin redup di nada tinggi, seperti gema di stadion. */
const ECHO_LOWPASS_HZ = 2500;

/** Waktu naik/turun pintu gema (detik), supaya tidak ada bunyi "klik". */
const ECHO_FADE_S = 0.05;

/** Peluit: nada dasar, getaran bola kecil di dalamnya, dan durasi (detik). */
const WHISTLE_HZ = 2800;
const WHISTLE_TRILL_HZ = 28;
const WHISTLE_TRILL_DEPTH_HZ = 180;
const WHISTLE_DURATION = 0.45;

/**
 * Bunyi hitung mundur: "tit" pendek di tiap angka, nada lebih tinggi dan lebih panjang
 * saat "MULAI!". Gelombang segitiga supaya tetap jelas di speaker laptop.
 */
const COUNTDOWN_BEEP = { hz: 880, goHz: 1320, duration: 0.12, goDuration: 0.4, peak: 0.35 };

/**
 * Sorak kebobolan: "goalloop.wav" oleh huubjeroen, CC0,
 * https://freesound.org/people/huubjeroen/sounds/113698/ (diubah ke MP3).
 * Alamatnya dihitung dari file ini, jadi jalan dari index.html maupun tests/.
 */
const GOAL_SOUND_URL = new URL('../assets/audio/sorak_gol.mp3', import.meta.url);

/** File aslinya pelan (puncak 0,37), jadi dikuatkan sedikit. */
const GOAL_GAIN = 1.5;

/** Fade di awal dan akhir sorakan (detik), karena file aslinya potongan loop. */
const GOAL_FADE_IN_S = 0.05;
const GOAL_FADE_OUT_S = 0.8;

/**
 * Durasi maks sorakan (detik). Tendangan baru bisa datang 1,5 detik setelah
 * gol, jadi sorakan penuh 5 detik akan menumpuk.
 */
const GOAL_MAX_S = 3;

/** Lama meredam sorakan saat peluit berikutnya bunyi (detik). */
const GOAL_DUCK_S = 0.3;

/**
 * Bunyi akhir ronde (CC0, diubah ke MP3):
 * - menang: "8-Bit Level Complete" oleh Qvantor,
 *   https://freesound.org/people/Qvantor/sounds/878321/
 * - kalah: "8-bit Game Over Sound/Tune" oleh EVRetro,
 *   https://freesound.org/people/EVRetro/sounds/533034/
 */
const ROUND_END_SOUND_URLS = {
  win: new URL('../assets/audio/menang.mp3', import.meta.url),
  lose: new URL('../assets/audio/kalah.mp3', import.meta.url),
};

/** Penguat per file, supaya keduanya sama keras (puncak asli: menang 0,22, kalah 0,45). */
const ROUND_END_GAIN = { win: 2, lose: 1 };

/** Jingle menang (2,3 dtk) diputar dua kali supaya sepanjang game over (4,8 dtk). */
const ROUND_END_REPEAT = { win: 2, lose: 1 };

/**
 * Menyusun jalur audio: analyser untuk mic, mixer utama, dan jalur rekaman.
 *
 *   mic → analyser                       (hanya dianalisis)
 *   mic → echoGate → delay ⇄ feedback    (gema, gate tertutup sampai enableEcho)
 *                     └→ master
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

  const echo = createEchoChain(audioContext, micSource, master);

  const engine = {
    ctx: audioContext,
    micSource,
    analyser,
    master,
    compressor,
    recordDestination,
    echo,
    noiseBuffer: createNoiseBuffer(audioContext, NOISE_SECONDS),
    shout: { active: false, lastAt: -Infinity },
    goalBuffer: null,
    goalPlaying: null,
    roundEndBuffers: { win: null, lose: null },
  };
  // Dimuat di belakang; selesai jauh sebelum gol pertama.
  engine.goalReady = loadGoalSound(engine);
  engine.roundEndReady = loadRoundEndSounds(engine);
  return engine;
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
  const { ctx, echo } = engine;
  const t = ctx.currentTime;
  const gate = echo.gate.gain;

  // Teriakan baru saat gema masih jalan: jadwal tutup yang lama dibatalkan.
  gate.cancelScheduledValues(t);
  gate.setValueAtTime(gate.value, t);
  gate.linearRampToValueAtTime(1, t + ECHO_FADE_S);

  // Hanya input mic yang ditutup; sisa pantulan meredup alami.
  const end = t + durationMs / 1000;
  gate.setValueAtTime(1, end);
  gate.linearRampToValueAtTime(0, end + ECHO_FADE_S);
}

/**
 * Peluit diarahkan sesuai target tendangan: pan = (xTarget / lebar) * 2 - 1.
 * @param {object} engine
 * @param {number} pan - nilai -1 (kiri) sampai 1 (kanan)
 */
export function playWhistle(engine, pan) {
  const { ctx } = engine;
  const t = ctx.currentTime;
  const duration = WHISTLE_DURATION;

  // Sorak gol yang masih jalan diredam, supaya peluit (tanda bola baru) jelas.
  fadeOutGoalSound(engine, GOAL_DUCK_S);

  const panner = ctx.createStereoPanner();
  panner.pan.value = Math.max(-1, Math.min(1, pan));
  panner.connect(engine.master);

  // Nada tinggi bergetar cepat, seperti peluit wasit.
  const osc = ctx.createOscillator();
  osc.frequency.value = WHISTLE_HZ;
  const trill = ctx.createOscillator();
  trill.frequency.value = WHISTLE_TRILL_HZ;
  const trillDepth = ctx.createGain();
  trillDepth.gain.value = WHISTLE_TRILL_DEPTH_HZ;
  trill.connect(trillDepth).connect(osc.frequency);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
  env.gain.setValueAtTime(0.35, t + duration - 0.08);
  env.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(env).connect(panner);

  // Desis napas tipis di sekitar nada peluit.
  playNoiseHit(engine, {
    type: 'bandpass', frequency: WHISTLE_HZ, q: 2, duration, peak: 0.15, output: panner,
  });

  for (const node of [osc, trill]) {
    node.start(t);
    node.stop(t + duration + 0.02);
  }
}

/**
 * Bunyi hitung mundur sebelum ronde.
 * @param {object} engine
 * @param {boolean} isGo - true untuk "MULAI!" (nada tinggi), false untuk angka 3, 2, 1
 */
export function playCountdownBeep(engine, isGo) {
  const { ctx } = engine;
  const t = ctx.currentTime;
  const duration = isGo ? COUNTDOWN_BEEP.goDuration : COUNTDOWN_BEEP.duration;

  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.value = isGo ? COUNTDOWN_BEEP.goHz : COUNTDOWN_BEEP.hz;

  // Nada ditahan rata lalu diputus cepat, beda dengan "dug"/"plak" yang langsung meredup.
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(COUNTDOWN_BEEP.peak, t + 0.01);
  env.gain.setValueAtTime(COUNTDOWN_BEEP.peak, t + duration - 0.04);
  env.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(env).connect(engine.master);

  osc.start(t);
  osc.stop(t + duration + 0.02);
}

/**
 * Bunyi tangkap: noise low-pass + nada sine turun, hasilnya "dug" berat.
 * Ditambah "tok" pendek di nada menengah, karena speaker laptop hampir tidak
 * membunyikan frekuensi di bawah ~200 Hz; bass-nya tetap untuk headphone.
 * @param {object} engine
 */
export function playCatchSound(engine) {
  playNoiseHit(engine, { type: 'bandpass', frequency: 1200, q: 1.2, duration: 0.04, peak: 0.7 });
  playNoiseHit(engine, { type: 'lowpass', frequency: 600, q: 1, duration: 0.15, peak: 0.9 });
  playThump(engine, { from: 240, to: 70, duration: 0.18, peak: 0.8 });
}

/**
 * Bunyi tangkis: noise high-pass pendek, hasilnya "plak" tajam.
 * @param {object} engine
 */
export function playParrySound(engine) {
  playNoiseHit(engine, { type: 'highpass', frequency: 2000, q: 0.8, duration: 0.08, peak: 1 });
}

/**
 * Bunyi kebobolan: sorakan penonton lawan dari assets/audio/sorak_gol.mp3.
 * Kalau file belum termuat (atau gagal dimuat), tidak ada bunyi.
 * @param {object} engine
 */
export function playGoalSound(engine) {
  const { ctx, goalBuffer } = engine;
  if (!goalBuffer) return;
  const t = ctx.currentTime;
  const end = t + Math.min(goalBuffer.duration, GOAL_MAX_S);
  fadeOutGoalSound(engine, GOAL_FADE_IN_S); // gol beruntun: sorakan lama tidak menumpuk

  const source = ctx.createBufferSource();
  source.buffer = goalBuffer;

  const env = ctx.createGain();
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(GOAL_GAIN, t + GOAL_FADE_IN_S);
  env.gain.setValueAtTime(GOAL_GAIN, end - GOAL_FADE_OUT_S);
  env.gain.linearRampToValueAtTime(0, end);

  source.connect(env).connect(engine.master);
  source.start(t);
  source.stop(end);

  const playing = { source, env };
  engine.goalPlaying = playing;
  source.onended = () => {
    if (engine.goalPlaying === playing) engine.goalPlaying = null;
  };
}

/**
 * Bunyi akhir ronde: jingle menang atau game over.
 * Sorak gol yang masih bunyi diredam dulu supaya tidak tumpuk.
 * Kalau file belum termuat (atau gagal dimuat), tidak ada bunyi.
 * @param {object} engine
 * @param {'win' | 'lose'} result
 */
export function playRoundEndSound(engine, result) {
  const { ctx } = engine;
  const buffer = engine.roundEndBuffers[result];
  if (!buffer) return;
  fadeOutGoalSound(engine, GOAL_DUCK_S);

  const gain = ctx.createGain();
  gain.gain.value = ROUND_END_GAIN[result];
  gain.connect(engine.master);

  // Diulang tepat di ujung putaran sebelumnya, jadi tidak ada jeda.
  const t = ctx.currentTime;
  for (let i = 0; i < ROUND_END_REPEAT[result]; i++) {
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(gain);
    source.start(t + i * buffer.duration);
  }
}

/**
 * Meredam sorak gol yang sedang bunyi (kalau ada) sampai diam.
 * @param {object} engine
 * @param {number} seconds - lama peredaman
 */
function fadeOutGoalSound(engine, seconds) {
  const playing = engine.goalPlaying;
  if (!playing) return;
  engine.goalPlaying = null;

  const t = engine.ctx.currentTime;
  const gain = playing.env.gain;
  gain.cancelScheduledValues(t);
  gain.setValueAtTime(gain.value, t);
  gain.linearRampToValueAtTime(0, t + seconds);
  playing.source.stop(t + seconds);
}

/**
 * Stream audio dari mixer utama, dipakai recorder.
 * @param {object} engine
 * @returns {MediaStream}
 */
export function getOutputStream(engine) {
  // Diambil setelah compressor, jadi isinya sama dengan yang keluar di speaker.
  return engine.recordDestination.stream;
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
 * Memuat dan men-decode file sorak gol ke engine.goalBuffer.
 * @param {object} engine
 * @returns {Promise<boolean>} true kalau berhasil
 */
async function loadGoalSound(engine) {
  try {
    const response = await fetch(GOAL_SOUND_URL);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    engine.goalBuffer = await engine.ctx.decodeAudioData(await response.arrayBuffer());
    return true;
  } catch (err) {
    console.warn(`Sorak gol gagal dimuat (${GOAL_SOUND_URL}):`, err);
    return false;
  }
}

/**
 * Memuat jingle menang dan kalah ke engine.roundEndBuffers.
 * @param {object} engine
 * @returns {Promise<boolean>} true kalau keduanya termuat
 */
async function loadRoundEndSounds(engine) {
  const results = await Promise.all(
    Object.entries(ROUND_END_SOUND_URLS).map(async ([result, url]) => {
      try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        engine.roundEndBuffers[result] = await engine.ctx.decodeAudioData(await response.arrayBuffer());
        return true;
      } catch (err) {
        console.warn(`Bunyi ${result} gagal dimuat (${url}):`, err);
        return false;
      }
    }),
  );
  return results.every(Boolean);
}

/**
 * Menyusun jalur gema dari mic. Gate mulai tertutup (gain 0).
 * @param {AudioContext} ctx
 * @param {MediaStreamAudioSourceNode} micSource
 * @param {AudioNode} output
 * @returns {{gate: GainNode, delay: DelayNode, feedback: GainNode}}
 */
function createEchoChain(ctx, micSource, output) {
  const gate = ctx.createGain();
  gate.gain.value = 0;

  const delay = ctx.createDelay(1);
  delay.delayTime.value = ECHO_DELAY_S;

  const feedback = ctx.createGain();
  feedback.gain.value = ECHO_FEEDBACK;

  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = ECHO_LOWPASS_HZ;

  // Hanya pantulan yang ke speaker, suara asli mic tidak (supaya tidak dengung).
  micSource.connect(gate).connect(delay);
  delay.connect(tone).connect(feedback).connect(delay);
  delay.connect(output);

  return { gate, delay, feedback };
}

/**
 * Memutar semburan noise pendek yang sudah difilter.
 * @param {object} engine
 * @param {{type: BiquadFilterType, frequency: number, q: number,
 *          duration: number, peak: number, output?: AudioNode}} opts
 */
function playNoiseHit(engine, { type, frequency, q, duration, peak, output = engine.master }) {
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

  source.connect(filter).connect(env).connect(output);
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
