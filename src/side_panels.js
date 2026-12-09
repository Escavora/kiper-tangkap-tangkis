/**
 * Ruang kosong di kiri-kanan canvas (layar lebih lebar dari 16:9): latar ambient dari
 * video, panel pengingat gerakan (kiri), dan jalannya pertandingan (kanan).
 * Semuanya di luar canvas, jadi tidak ikut terekam.
 */

const ASPECT = 16 / 9;
/** Panel samping baru tampil kalau ruang di tiap sisi minimal selebar ini (px). */
const MIN_SIDE_PX = 180;
/** Latar ambient disalin dari canvas tiap sekian frame; diblur CSS, jadi tidak perlu sering. */
const AMBIENT_EVERY = 3;
const FLASH_MS = 700;
const LOG_MAX = 12;
const BEST_KEY = 'kiper-tangkap-tangkis:rekor';

const LOG_LABEL = { catch: 'Tangkap', parry: 'Tepis', goal: 'Gol' };

/**
 * @param {{stage: HTMLElement, canvas: HTMLCanvasElement, ambient: HTMLCanvasElement}} els
 */
export function createSidePanels({ stage, canvas, ambient }) {
  const actx = ambient.getContext('2d');
  const best = stage.querySelector('#stat-best');
  const streak = stage.querySelector('#stat-streak');
  const log = stage.querySelector('#kick-log');
  const state = { frame: 0, kicks: 0, streak: 0, best: readBest(), score: 0 };
  best.textContent = state.best;

  // Lebar ruang samping = sisa lebar stage setelah canvas 16:9 (object-fit: contain).
  new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect;
    const side = (width - Math.min(width, height * ASPECT)) / 2;
    stage.style.setProperty('--side', `${side}px`);
    stage.toggleAttribute('data-sides', side >= MIN_SIDE_PX);
  }).observe(stage);

  function flash(move) {
    const row = stage.querySelector(`[data-move="${move}"]`);
    if (!row) return;
    row.classList.remove('is-hit');
    // Paksa reflow supaya animasi bisa diulang walau baris yang sama kena lagi.
    void row.offsetWidth;
    row.classList.add('is-hit');
    clearTimeout(row.flashTimer);
    row.flashTimer = setTimeout(() => row.classList.remove('is-hit'), FLASH_MS);
  }

  function addLog(kind, points) {
    state.kicks += 1;
    const item = document.createElement('li');
    item.className = `kick-log__item kick-log__item--${kind}`;
    item.innerHTML =
      `<span class="kick-log__no">${state.kicks}</span>` +
      `<span class="kick-log__mark" aria-hidden="true"></span>` +
      `<span class="kick-log__label">${LOG_LABEL[kind]}</span>` +
      `<span class="kick-log__pts">${points}</span>`;
    log.prepend(item);
    while (log.children.length > LOG_MAX) log.lastElementChild.remove();
  }

  return {
    /** Salin frame canvas ke latar ambient (dipanggil tiap frame game). */
    drawAmbient() {
      if (state.frame++ % AMBIENT_EVERY) return;
      actx.drawImage(canvas, 0, 0, ambient.width, ambient.height);
    },

    /**
     * Event game yang relevan untuk panel.
     * @param {string} type - 'catch' | 'parry' | 'goal' | 'shout'
     * @param {number} score - skor setelah event
     * @param {number} [points]
     */
    onEvent(type, score, points) {
      if (type === 'shout') {
        flash('shout');
        return;
      }
      flash(type);
      state.streak = type === 'goal' ? 0 : state.streak + 1;
      streak.textContent = state.streak;
      addLog(type, type === 'goal' ? '✕' : `+${points}`);
      if (score > state.best) {
        state.best = score;
        best.textContent = score;
        best.closest('.side__stat').classList.add('is-record');
        try {
          localStorage.setItem(BEST_KEY, String(score));
        } catch {
          // Penyimpanan bisa ditolak (mode privat); rekor tetap tampil selama halaman terbuka.
        }
      }
    },

    /** Ronde baru: kosongkan riwayat dan beruntun; rekor tetap. */
    reset() {
      state.kicks = 0;
      state.streak = 0;
      streak.textContent = 0;
      log.replaceChildren();
      best.closest('.side__stat').classList.remove('is-record');
    },
  };
}

function readBest() {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}
