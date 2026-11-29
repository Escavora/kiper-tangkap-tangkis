/**
 * Media capture: webcam and microphone via getUserMedia,
 * plus the shared AudioContext.
 */

export const VIDEO_CONSTRAINTS = {
  width: 640,
  height: 480,
  frameRate: 30,
};

/**
 * Requests webcam + mic access and prepares the <video> element.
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
    // Auto gain flattens volume spikes, which would hide shouts from the RMS check.
    audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false },
  });

  videoEl.srcObject = stream;
  await videoEl.play();

  const audioContext = new AudioContext();
  const micSource = audioContext.createMediaStreamSource(stream);

  return { stream, audioContext, micSource };
}

/**
 * Stops all tracks and closes the AudioContext.
 * @param {MediaStream} stream
 * @param {AudioContext} audioContext
 */
export function stopCapture(stream, audioContext) {
  stream.getTracks().forEach((track) => track.stop());
  audioContext.close();
}
