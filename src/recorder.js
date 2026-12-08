/**
 * Merekam permainan beserta suaranya: canvas.captureStream(30) + jalur
 * audio gabungan → MediaRecorder → file .webm yang bisa diunduh.
 */

export const RECORD_FPS = 30;
export const RECORD_MIME_TYPE = 'video/webm';

/**
 * Format yang dicoba berurutan. Chrome bisa VP9, Firefox hanya VP8;
 * yang terakhir dibiarkan browser memilih codec-nya sendiri.
 */
const MIME_CANDIDATES = [
  `${RECORD_MIME_TYPE};codecs=vp9,opus`,
  `${RECORD_MIME_TYPE};codecs=vp8,opus`,
  RECORD_MIME_TYPE,
];

/**
 * Data diambil tiap detik, supaya rekaman panjang tidak tertahan
 * di memori encoder sampai tombol berhenti ditekan.
 */
const CHUNK_MS = 1000;

/**
 * @param {HTMLCanvasElement} canvas
 * @param {MediaStream} audioStream - master mix from audio_fx
 * @returns {object} recorder handle
 */
export function createRecorder(canvas, audioStream) {
  const stream = new MediaStream([
    ...canvas.captureStream(RECORD_FPS).getVideoTracks(),
    ...audioStream.getAudioTracks(),
  ]);

  const mimeType = MIME_CANDIDATES.find((type) => MediaRecorder.isTypeSupported(type));
  const mediaRecorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);

  const recorder = { mediaRecorder, chunks: [] };
  mediaRecorder.ondataavailable = (e) => {
    if (e.data.size > 0) recorder.chunks.push(e.data);
  };
  return recorder;
}

/** Mulai merekam. Rekaman sebelumnya dibuang dari memori. */
export function startRecording(recorder) {
  if (recorder.mediaRecorder.state !== 'inactive') return;
  recorder.chunks = [];
  recorder.mediaRecorder.start(CHUNK_MS);
}

/**
 * Menghentikan rekaman dan mengembalikan videonya.
 * @returns {Promise<Blob>}
 */
export function stopRecording(recorder) {
  const { mediaRecorder } = recorder;
  return new Promise((resolve, reject) => {
    if (mediaRecorder.state === 'inactive') {
      reject(new Error('Perekam belum dimulai'));
      return;
    }
    // Potongan terakhir datang lewat ondataavailable sebelum onstop.
    mediaRecorder.onstop = () => {
      const type = mediaRecorder.mimeType || RECORD_MIME_TYPE;
      resolve(new Blob(recorder.chunks, { type }));
    };
    mediaRecorder.stop();
  });
}

/**
 * Mengarahkan link unduh ke video hasil rekaman.
 * @param {Blob} blob
 * @param {HTMLAnchorElement} linkEl
 */
export function createDownloadLink(blob, linkEl) {
  // URL rekaman lama dilepas, kalau tidak videonya tetap tersimpan di memori.
  if (linkEl.href.startsWith('blob:')) URL.revokeObjectURL(linkEl.href);

  linkEl.href = URL.createObjectURL(blob);
  linkEl.download = `kiper-tangkap-tangkis-${timestamp()}.webm`;
  linkEl.hidden = false;
}

/**
 * Waktu sekarang untuk nama file, misalnya 20261206-143005.
 * @returns {string}
 */
function timestamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`
    + `-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}
