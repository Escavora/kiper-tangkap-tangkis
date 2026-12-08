/**
 * Mengambil webcam dan mic lewat getUserMedia, plus AudioContext bersama.
 */

/**
 * 16:9 seperti webcam laptop umumnya; tinggi tetap 480, jadi beban deteksi hampir sama.
 * shortcut: menganggap browser memberi 16:9; kalau kamera memberi 4:3 gambar melebar,
 * potong di drawFrame kalau itu terjadi.
 */
export const VIDEO_CONSTRAINTS = {
  width: 854,
  height: 480,
  frameRate: 30,
};

/**
 * Meminta izin webcam + mic dan menyiapkan elemen <video>.
 * @param {HTMLVideoElement} videoEl
 * @returns {Promise<{
 *   stream: MediaStream,
 *   audioContext: AudioContext,
 *   micSource: MediaStreamAudioSourceNode
 * }>}
 */
export async function startCapture(videoEl) {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: VIDEO_CONSTRAINTS,
    // Auto gain meratakan volume, sehingga teriakan tidak terbaca RMS.
    audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false },
  });

  videoEl.srcObject = stream;
  await videoEl.play();

  const audioContext = new AudioContext();
  const micSource = audioContext.createMediaStreamSource(stream);

  return { stream, audioContext, micSource };
}

/**
 * Mematikan semua track dan menutup AudioContext.
 * @param {MediaStream} stream
 * @param {AudioContext} audioContext
 */
export function stopCapture(stream, audioContext) {
  stream.getTracks().forEach((track) => track.stop());
  audioContext.close();
}
