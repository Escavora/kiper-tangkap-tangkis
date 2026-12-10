/**
 * Ruang kosong di kiri-kanan canvas (layar lebih lebar dari 16:9): panel pengingat
 * gerakan (kiri) dan jalannya pertandingan (kanan).
 * Semuanya di luar canvas, jadi tidak ikut terekam.
 */

const ASPECT = 16 / 9;
/** Panel samping baru tampil kalau ruang di tiap sisi minimal selebar ini (px). */
const MIN_SIDE_PX = 140;
/** Canvas boleh dikecilkan demi panel samping, tapi tidak sampai lebih sempit dari ini (px). */
const MIN_CANVAS_PX = 560;
/** Lebar panel yang diinginkan, sebagai bagian dari lebar stage (tiap sisi). */
const SIDE_RATIO = 0.12;
/** Lebar panel tempat ukuran huruf di CSS berskala 1; panel lebih sempit/lebar ikut mengecil/membesar. */
const BASE_SIDE_PX = 220;
const MIN_SCALE = 0.75;
const MAX_SCALE = 1.25;
const FLASH_MS = 700;
const LOG_MAX = 12;
const BEST_KEY = 'kiper-tangkap-tangkis:rekor';

const LOG_LABEL = { catch: 'Tangkap', parry: 'Tepis', goal: 'Gol' };

/**
 * @param {{stage: HTMLElement}} els
 */
export function createSidePanels({ stage }) {
  const best = stage.querySelector('#stat-best');
  const streak = stage.querySelector('#stat-streak');
  const log = stage.querySelector('#kick-log');
  const state = { kicks: 0, streak: 0, best: readBest(), score: 0 };
  best.textContent = state.best;

  // Lebar ruang samping = sisa lebar stage setelah canvas 16:9 (object-fit: contain).
  // Kalau sisa itu kurang dari lebar panel yang diinginkan (layar 16:10, scaling, jendela
  // tidak penuh), canvas dikecilkan untuk memberi ruang, asal canvas masih >= MIN_CANVAS_PX.
  // Huruf dan jarak panel ikut berskala dengan lebarnya, jadi proporsional di layar mana pun.
  new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect;
    const natural = (width - Math.min(width, height * ASPECT)) / 2;
    const wanted = Math.max(MIN_SIDE_PX, width * SIDE_RATIO);
    let side = natural;
    let reserve = 0;
    if (natural < wanted && width - 2 * wanted >= MIN_CANVAS_PX) {
      side = wanted;
      reserve = wanted;
    }
    const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, side / BASE_SIDE_PX));
    stage.style.setProperty('--side', `${side}px`);
    stage.style.setProperty('--side-reserve', `${reserve}px`);
    stage.style.setProperty('--side-scale', scale.toFixed(3));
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
    /**
     * Event game yang relevan untuk panel.
     * @param {string} type - 'catch' | 'parry' | 'goal' | 'shout'
     * @param {number} score - skor setelah event
     * @param {number} gameStreak - beruntun dari game (sama dengan hitungan menang ronde)
     * @param {number} [points]
     */
    onEvent(type, score, gameStreak, points) {
      if (type === 'shout') {
        flash('shout');
        return;
      }
      flash(type);
      state.streak = gameStreak;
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
