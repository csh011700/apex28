export const PERMANENT_STATE_KEY = 'apex28_data_permanent';
export const LEGACY_STATE_KEYS = [
  'apex28_state_v6_1b_s2',
  'apex28_state_v6_1b',
  'apex28_state_v6_1',
  'apex28_state',
];
export const TIMER_KEY = 'apex28_active_timer_v1';
export const IDB_NAME = 'apex28_media_db';
export const IDB_STORE = 'images';

export const MATH_SUB_SUBJECTS = ['대수', '미적분Ⅰ', '확통'];
export const UNIT_TYPES = ['쪽', '강', '문항', '단원'];
export const STUDY_TYPES = ['수업', '예습', '복습', '숙제', '문제풀이', '자유'];
export const EVENT_TYPES = [
  { value: 'exam', label: '시험' },
  { value: 'mock', label: '모의고사' },
  { value: 'milestone', label: '마일스톤' },
  { value: 'general', label: '일반 일정' },
];

export const TEXTBOOK_ROLES = {
  main: {
    label: '본교재',
    stages: ['preview', 'solve', 'review'],
    badgeClass: 'border-indigo-200 bg-indigo-50 text-indigo-700',
  },
  sub: {
    label: '부교재',
    stages: ['solve', 'review'],
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  },
};

export const STAGE_META = {
  preview: { key: 'preview', label: '예습', studyType: '예습', color: '#6366F1' },
  solve: { key: 'solve', label: '풀기', studyType: '문제풀이', color: '#2563EB' },
  review: { key: 'review', label: '복습', studyType: '복습', color: '#059669' },
};

export const uid = (prefix = 'id') =>
  `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

export function getKstToday() {
  const kst = new Date(Date.now() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
}

export function getKstTimeNow() {
  const kst = new Date(Date.now() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(11, 19);
}

export function parseKstDate(dateStr) {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function addDaysKst(dateStr, deltaDays) {
  const dt = parseKstDate(dateStr) || parseKstDate(getKstToday());
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return dt.toISOString().slice(0, 10);
}

export function diffDaysKst(fromStr, toStr) {
  const a = parseKstDate(fromStr);
  const b = parseKstDate(toStr);
  if (!a || !b) return 0;
  return Math.round((b.getTime() - a.getTime()) / (24 * 60 * 60 * 1000));
}

export function formatHMS(totalSec) {
  const s = Math.max(0, Math.floor(Number(totalSec) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export function formatDurationShort(totalSec) {
  const s = Math.max(0, Math.floor(Number(totalSec) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h === 0 && m === 0) return s > 0 ? `${s}초` : '0분';
  if (h === 0) return `${m}분`;
  if (m === 0) return `${h}시간`;
  return `${h}시간 ${m}분`;
}

export function formatMinShort(totalMin) {
  const m = Math.max(0, Math.round(Number(totalMin) || 0));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h === 0) return `${rem}분`;
  if (rem === 0) return `${h}시간`;
  return `${h}시간 ${rem}분`;
}

export function safePct(num, den) {
  if (!den || den <= 0) return 0;
  const val = (Number(num) / Number(den)) * 100;
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(100, val));
}

// IndexedDB 표지 이미지 저장소 & 리사이저
function openMediaDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function idbGetAllCovers() {
  try {
    const db = await openMediaDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const map = {};
      const cursorReq = store.openCursor();
      cursorReq.onsuccess = (e) => {
        const cursor = e.target.result;
        if (cursor) {
          map[cursor.key] = cursor.value;
          cursor.continue();
        } else {
          resolve(map);
        }
      };
      cursorReq.onerror = () => resolve({});
    });
  } catch {
    return {};
  }
}

export async function idbSaveCover(imageId, dataUrl) {
  try {
    const db = await openMediaDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(dataUrl, imageId);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore storage errors gracefully
  }
}

export async function idbDeleteCover(imageId) {
  try {
    const db = await openMediaDb();
    await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(imageId);
      tx.oncomplete = resolve;
      tx.onerror = resolve;
    });
  } catch {
    // Ignore
  }
}

export function resizeImageToDataUrl(file, maxWidth = 480, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}