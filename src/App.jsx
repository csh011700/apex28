import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  BookOpen,
  Calendar,
  BarChart3,
  CheckSquare,
  Clock,
  History,
  Library,
  Map,
  Settings,
  Plus,
  Play,
  Pause,
  Square,
  Trash2,
  X,
  ChevronLeft,
  ChevronRight,
  Upload,
  Download,
  RotateCcw,
  AlertTriangle,
  Sparkles,
  Menu,
  ArrowLeft,
  Copy,
  Target,
} from 'lucide-react';

// ============================================================================
// 1. CONSTANTS, KST DATE HELPERS & FORMATTERS
// ============================================================================
const PERMANENT_STATE_KEY = 'apex28_data_permanent';
const LEGACY_STATE_KEYS = [
  'apex28_state_v6_1b_s2',
  'apex28_state_v6_1b',
  'apex28_state_v6_1',
  'apex28_state',
];
const TIMER_KEY = 'apex28_active_timer_v1';
const IDB_NAME = 'apex28_media_db';
const IDB_STORE = 'images';

const MATH_SUB_SUBJECTS = ['대수', '미적분Ⅰ', '확통'];
const UNIT_TYPES = ['쪽', '강', '문항', '단원'];
const STUDY_TYPES = ['수업', '예습', '복습', '숙제', '문제풀이', '자유'];
const EVENT_TYPES = [
  { value: 'exam', label: '시험' },
  { value: 'mock', label: '모의고사' },
  { value: 'milestone', label: '마일스톤' },
  { value: 'general', label: '일반 일정' },
];

const TEXTBOOK_ROLES = {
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

const STAGE_META = {
  preview: { key: 'preview', label: '예습', studyType: '예습', color: '#6366F1' },
  solve: { key: 'solve', label: '풀기', studyType: '문제풀이', color: '#2563EB' },
  review: { key: 'review', label: '복습', studyType: '복습', color: '#059669' },
};

const uid = (prefix = 'id') =>
  `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

function getKstToday() {
  const kst = new Date(Date.now() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
}

function getKstTimeNow() {
  const kst = new Date(Date.now() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(11, 19);
}

function parseKstDate(dateStr) {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function addDaysKst(dateStr, deltaDays) {
  const dt = parseKstDate(dateStr) || parseKstDate(getKstToday());
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return dt.toISOString().slice(0, 10);
}

function diffDaysKst(fromStr, toStr) {
  const a = parseKstDate(fromStr);
  const b = parseKstDate(toStr);
  if (!a || !b) return 0;
  return Math.round((b.getTime() - a.getTime()) / (24 * 60 * 60 * 1000));
}

function formatHMS(totalSec) {
  const s = Math.max(0, Math.floor(Number(totalSec) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

function formatDurationShort(totalSec) {
  const s = Math.max(0, Math.floor(Number(totalSec) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h === 0 && m === 0) return s > 0 ? `${s}초` : '0분';
  if (h === 0) return `${m}분`;
  if (m === 0) return `${h}시간`;
  return `${h}시간 ${m}분`;
}

function formatMinShort(totalMin) {
  const m = Math.max(0, Math.round(Number(totalMin) || 0));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h === 0) return `${rem}분`;
  if (rem === 0) return `${h}시간`;
  return `${h}시간 ${rem}분`;
}

function safePct(num, den) {
  if (!den || den <= 0) return 0;
  const val = (Number(num) / Number(den)) * 100;
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(100, val));
}

// ============================================================================
// 2. INDEXEDDB COVER IMAGE STORE & CANVAS RESIZER
// ============================================================================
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

async function idbGetAllCovers() {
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

async function idbSaveCover(imageId, dataUrl) {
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

async function idbDeleteCover(imageId) {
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

function resizeImageToDataUrl(file, maxWidth = 480, quality = 0.82) {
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

// ============================================================================
// 3. NON-OVERLAPPING INTERVAL MERGE & STAGE PROGRESS ENGINE
// ============================================================================
function computeRangeCoverage(rangeLogs = [], totalAmount = 100, upToDate = null) {
  const validLogs = (Array.isArray(rangeLogs) ? rangeLogs : [])
    .filter((lg) => lg && (!upToDate || String(lg.date || '') <= upToDate))
    .map((lg) => {
      const a = Math.max(1, Math.floor(Number(lg.start) || 1));
      const b = Math.max(1, Math.floor(Number(lg.end) || 1));
      return { start: Math.min(a, b), end: Math.max(a, b), date: lg.date || '' };
    })
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  let merged = [];
  let reviewCount = 0;

  const mergeIntervals = (intervals) => {
    if (intervals.length === 0) return [];
    const sorted = [...intervals].sort((x, y) => x[0] - y[0]);
    const res = [sorted[0]];
    for (let i = 1; i < sorted.length; i++) {
      const last = res[res.length - 1];
      const cur = sorted[i];
      if (cur[0] <= last[1] + 1) {
        last[1] = Math.max(last[1], cur[1]);
      } else {
        res.push([cur[0], cur[1]]);
      }
    }
    return res;
  };

  const countUnits = (intervals) =>
    intervals.reduce((acc, [s, e]) => acc + Math.max(0, e - s + 1), 0);

  for (const lg of validLogs) {
    const prevUnits = countUnits(merged);
    const nextMerged = mergeIntervals([...merged, [lg.start, lg.end]]);
    const nextUnits = countUnits(nextMerged);
    if (nextUnits === prevUnits) {
      reviewCount += 1;
    }
    merged = nextMerged;
  }

  const total = Math.max(1, Number(totalAmount) || 1);
  const uniqueAmount = Math.min(total, countUnits(merged));
  const pct = safePct(uniqueAmount, total);
  return { uniqueAmount, totalAmount: total, pct, reviewCount };
}

function evaluateStageProgress(stageObj, totalAmount = 100, upToDate = null) {
  const checklist = Array.isArray(stageObj?.checklist) ? stageObj.checklist : [];
  const rangeLogs = Array.isArray(stageObj?.rangeLogs) ? stageObj.rangeLogs : [];

  if (checklist.length > 0) {
    const completed = checklist.filter(
      (it) => it.completed && (!upToDate || (it.completedAt && it.completedAt <= upToDate))
    ).length;
    const pct = safePct(completed, checklist.length);
    return {
      mode: 'checklist',
      completedAmount: completed,
      totalAmount: checklist.length,
      pct,
      reviewCount: 0,
    };
  }

  const cov = computeRangeCoverage(rangeLogs, totalAmount, upToDate);
  return {
    mode: 'range',
    completedAmount: cov.uniqueAmount,
    totalAmount: cov.totalAmount,
    pct: cov.pct,
    reviewCount: cov.reviewCount,
  };
}

function getTextbookRoleStages(role) {
  return role === 'sub' ? TEXTBOOK_ROLES.sub.stages : TEXTBOOK_ROLES.main.stages;
}

function evaluateTextbookAllStages(tb, upToDate = null) {
  const stages = tb?.stages || {
    preview: { checklist: [], rangeLogs: [] },
    solve: { checklist: tb?.checklist || [], rangeLogs: tb?.rangeLogs || [] },
    review: { checklist: [], rangeLogs: [] },
  };
  return {
    preview: evaluateStageProgress(stages.preview, tb?.totalAmount || 100, upToDate),
    solve: evaluateStageProgress(stages.solve, tb?.totalAmount || 100, upToDate),
    review: evaluateStageProgress(stages.review, tb?.totalAmount || 100, upToDate),
  };
}

function evaluateTextbookProgress(tb, upToDate = null) {
  const stageSolve = tb?.stages?.solve || {
    checklist: tb?.checklist || [],
    rangeLogs: tb?.rangeLogs || [],
  };
  return evaluateStageProgress(stageSolve, tb?.totalAmount || 100, upToDate);
}

// ============================================================================
// 4. STEP 6-2 PROGRESS PREDICTION ENGINE
// ============================================================================
function predictTextbookProgress(tb, today = getKstToday()) {
  const cur = evaluateTextbookProgress(tb, today);
  const targetDate = tb.targetDate || '';
  if (cur.pct >= 100) {
    return {
      status: 'completed',
      label: '완료',
      currentPct: 100,
      dailyVelocity: 0,
      predictedDate: today,
      slackDays: targetDate ? diffDaysKst(today, targetDate) : null,
      requiredDailyVelocity: 0,
      windowDays: 14,
    };
  }

  const calcDelta = (days) => {
    const startDate = addDaysKst(today, -days);
    const prev = evaluateTextbookProgress(tb, startDate);
    return Math.max(0, cur.completedAmount - prev.completedAmount);
  };

  let windowDays = 14;
  let gained = calcDelta(14);
  if (gained <= 0) {
    windowDays = 30;
    gained = calcDelta(30);
  }

  const remaining = Math.max(0, cur.totalAmount - cur.completedAmount);
  if (gained <= 0) {
    const daysLeft = targetDate ? diffDaysKst(today, targetDate) : null;
    const requiredDailyVelocity = daysLeft && daysLeft > 0 ? remaining / daysLeft : remaining;
    return {
      status: 'insufficient',
      label: '기록 부족',
      currentPct: cur.pct,
      dailyVelocity: 0,
      predictedDate: '',
      slackDays: null,
      requiredDailyVelocity,
      windowDays,
    };
  }

  const dailyVelocity = gained / windowDays;
  const daysNeeded = Math.ceil(remaining / dailyVelocity);
  const predictedDate = addDaysKst(today, Math.min(daysNeeded, 730));
  const slackDays = targetDate ? diffDaysKst(predictedDate, targetDate) : null;

  let status = 'ontrack';
  let label = '적정';
  if (slackDays !== null) {
    if (slackDays >= 3) {
      status = 'ahead';
      label = `${slackDays}일 여유`;
    } else if (slackDays >= 0) {
      status = 'ontrack';
      label = slackDays === 0 ? '목표일 일치' : `${slackDays}일 여유`;
    } else {
      status = 'delayed';
      label = `${Math.abs(slackDays)}일 지연 예상`;
    }
  } else {
    label = `예상 ${predictedDate.slice(5)}`;
  }

  const daysUntilTarget = targetDate ? Math.max(1, diffDaysKst(today, targetDate)) : null;
  const requiredDailyVelocity =
    daysUntilTarget !== null ? remaining / daysUntilTarget : dailyVelocity;

  return {
    status,
    label,
    currentPct: cur.pct,
    dailyVelocity,
    predictedDate,
    slackDays,
    requiredDailyVelocity,
    windowDays,
  };
}

function predictCourseProgress(course, textbooks, today = getKstToday()) {
  const linked = textbooks.filter((tb) => tb.courseId === course.id);
  if (linked.length === 0) {
    return { avgPct: 0, status: 'none', delayedCount: 0, completedCount: 0, totalCount: 0 };
  }
  const preds = linked.map((tb) => predictTextbookProgress(tb, today));
  const avgPct = preds.reduce((s, p) => s + p.currentPct, 0) / preds.length;
  const delayedCount = preds.filter((p) => p.status === 'delayed').length;
  const completedCount = preds.filter((p) => p.status === 'completed').length;
  const insufficientCount = preds.filter((p) => p.status === 'insufficient').length;

  let status = 'ontrack';
  if (completedCount === linked.length) status = 'completed';
  else if (delayedCount > 0) status = 'delayed';
  else if (insufficientCount === linked.length) status = 'insufficient';
  else status = 'ahead';

  return { avgPct, status, delayedCount, completedCount, totalCount: linked.length };
}

// ============================================================================
// 5. DEFAULT STATE, PERMANENT LOCAL PERSISTENCE & SAMPLE DATA
// ============================================================================
function createEmptyStages() {
  return {
    preview: { checklist: [], rangeLogs: [] },
    solve: { checklist: [], rangeLogs: [] },
    review: { checklist: [], rangeLogs: [] },
  };
}

function createDefaultState() {
  const subjects = [
    { id: 'sub_math', name: '수학', color: '#2563EB' },
    { id: 'sub_kor', name: '국어', color: '#E11D48' },
    { id: 'sub_eng', name: '영어', color: '#059669' },
    { id: 'sub_sci', name: '통합과학', color: '#7C3AED' },
    { id: 'sub_soc', name: '통합사회', color: '#D97706' },
  ];

  const instructors = [
    { id: 'inst_ldj', subjectId: 'sub_math', name: '이동준', curriculumMode: 'math_ldj_seasons' },
    { id: 'inst_kdw', subjectId: 'sub_kor', name: '김동욱', curriculumMode: 'kor_kdw_5col' },
    { id: 'inst_kdh', subjectId: 'sub_eng', name: '김동하', curriculumMode: 'season_grid' },
    { id: 'inst_ydy', subjectId: 'sub_sci', name: '윤도영', curriculumMode: 'season_grid' },
    { id: 'inst_lskm', subjectId: 'sub_soc', name: '이승헌 × 김미향', curriculumMode: 'sequence' },
  ];

  const courses = [
    // 수학 · 이동준 (시즌 1 (15주) — 시즌 2 (7주) — 시즌 3 (18주))
    { id: 'c_math_s1', subjectId: 'sub_math', instructorId: 'inst_ldj', title: '시즌 1 (15주)', seasonLabel: '시즌 1', periodLabel: '15주', weeks: 15, startMonth: 12, endMonth: 3, row: 'main', order: 1 },
    { id: 'c_math_s2', subjectId: 'sub_math', instructorId: 'inst_ldj', title: '시즌 2 (7주)', seasonLabel: '시즌 2', periodLabel: '7주', weeks: 7, startMonth: 4, endMonth: 5, row: 'main', order: 2 },
    { id: 'c_math_s3', subjectId: 'sub_math', instructorId: 'inst_ldj', title: '시즌 3 (18주)', seasonLabel: '시즌 3', periodLabel: '18주', weeks: 18, startMonth: 6, endMonth: 11, row: 'main', order: 3 },

    // 국어 · 김동욱 (5칸 메인 + 일~장 병행 연필통)
    { id: 'c_kor_1', subjectId: 'sub_kor', instructorId: 'inst_kdw', title: '수능 국어는 김동욱입니다', seasonLabel: '', periodLabel: '12~2월', startMonth: 12, endMonth: 2, row: 'main', order: 1 },
    { id: 'c_kor_2', subjectId: 'sub_kor', instructorId: 'inst_kdw', title: '일', seasonLabel: '', periodLabel: '3~4월', startMonth: 3, endMonth: 4, row: 'main', order: 2 },
    { id: 'c_kor_3', subjectId: 'sub_kor', instructorId: 'inst_kdw', title: '취', seasonLabel: '', periodLabel: '5~6월', startMonth: 5, endMonth: 6, row: 'main', order: 3 },
    { id: 'c_kor_4', subjectId: 'sub_kor', instructorId: 'inst_kdw', title: '월', seasonLabel: '', periodLabel: '7~8월', startMonth: 7, endMonth: 8, row: 'main', order: 4 },
    { id: 'c_kor_5', subjectId: 'sub_kor', instructorId: 'inst_kdw', title: '장', seasonLabel: '', periodLabel: '9~11월', startMonth: 9, endMonth: 11, row: 'main', order: 5 },
    { id: 'c_kor_pencil', subjectId: 'sub_kor', instructorId: 'inst_kdw', title: '연필통', seasonLabel: '', periodLabel: '3~11월', startMonth: 3, endMonth: 11, row: 'parallel', colStart: 2, colSpan: 4, order: 6 },

    // 영어 · 김동하 (5시즌)
    { id: 'c_eng_1', subjectId: 'sub_eng', instructorId: 'inst_kdh', title: '겨울방학', seasonLabel: '시즌 I', periodLabel: '12~2월', weekLabel: '1~9주차', startMonth: 12, endMonth: 2, row: 'main', order: 1 },
    { id: 'c_eng_2', subjectId: 'sub_eng', instructorId: 'inst_kdh', title: '학평·중간고사 대비', seasonLabel: '시즌 II', periodLabel: '3~4월', weekLabel: '10~15주차', startMonth: 3, endMonth: 4, row: 'main', order: 2 },
    { id: 'c_eng_3', subjectId: 'sub_eng', instructorId: 'inst_kdh', title: '6월 평가원 대비', seasonLabel: '시즌 III', periodLabel: '5~6월', weekLabel: '16~21주차', startMonth: 5, endMonth: 6, row: 'main', order: 3 },
    { id: 'c_eng_4', subjectId: 'sub_eng', instructorId: 'inst_kdh', title: '여름방학·8월 평가원 대비', seasonLabel: '시즌 IV', periodLabel: '7~8월', weekLabel: '22~30주차', startMonth: 7, endMonth: 8, row: 'main', order: 4 },
    { id: 'c_eng_5', subjectId: 'sub_eng', instructorId: 'inst_kdh', title: 'FINAL 모의고사', seasonLabel: '시즌 FINAL', periodLabel: '9~11월', weekLabel: '31~40주차', startMonth: 9, endMonth: 11, row: 'main', order: 5 },

    // 통합과학 · 윤도영 (3단계)
    { id: 'c_sci_1', subjectId: 'sub_sci', instructorId: 'inst_ydy', title: '1단계 개념반', seasonLabel: '1단계', periodLabel: '12월 하순~3월 중순', weekLabel: '12주', startMonth: 12, endMonth: 3, row: 'main', order: 1 },
    { id: 'c_sci_2', subjectId: 'sub_sci', instructorId: 'inst_ydy', title: '2단계 실전반', seasonLabel: '2단계', periodLabel: '3월 하순~6월 중순', weekLabel: '10주', startMonth: 3, endMonth: 6, row: 'main', order: 2 },
    { id: 'c_sci_3', subjectId: 'sub_sci', instructorId: 'inst_ydy', title: '3단계 FINAL', seasonLabel: '3단계', periodLabel: '7월 중순~11월 중순', weekLabel: '18주', startMonth: 7, endMonth: 11, row: 'main', order: 3 },

    // 통합사회 · 이승헌 × 김미향 (4시즌 순서형)
    { id: 'c_soc_1', subjectId: 'sub_soc', instructorId: 'inst_lskm', title: '시즌 1 STANDARD', seasonLabel: '시즌 1', periodLabel: '12~2월', startMonth: 12, endMonth: 2, row: 'main', order: 1 },
    { id: 'c_soc_2', subjectId: 'sub_soc', instructorId: 'inst_lskm', title: '시즌 2 DEPTH', seasonLabel: '시즌 2', periodLabel: '3~5월', startMonth: 3, endMonth: 5, row: 'main', order: 2 },
    { id: 'c_soc_3', subjectId: 'sub_soc', instructorId: 'inst_lskm', title: '시즌 3 INSIGHT', seasonLabel: '시즌 3', periodLabel: '6~8월', startMonth: 6, endMonth: 8, row: 'main', order: 3 },
    { id: 'c_soc_4', subjectId: 'sub_soc', instructorId: 'inst_lskm', title: '시즌 4 JUST ONE', seasonLabel: '시즌 4', periodLabel: '9~11월', startMonth: 9, endMonth: 11, row: 'main', order: 4 },
  ];

  return {
    subjects,
    instructors,
    courses,
    textbooks: [],
    studyTasks: [],
    studySessions: [],
    calendarEvents: [],
    updatedAt: 0,
  };
}

function normalizeChecklist(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((it) => it && typeof it === 'object')
    .map((it) => ({
      id: it.id || uid('chk'),
      title: String(it.title || '항목'),
      completed: Boolean(it.completed ?? it.done),
      completedAt: it.completedAt ? String(it.completedAt) : '',
    }));
}

function normalizeRangeLogs(logs) {
  if (!Array.isArray(logs)) return [];
  return logs
    .filter((lg) => lg && typeof lg === 'object')
    .map((lg) => ({
      id: lg.id || uid('rl'),
      start: Math.max(1, Math.floor(Number(lg.start) || 1)),
      end: Math.max(1, Math.floor(Number(lg.end) || 1)),
      date: String(lg.date || getKstToday()),
      memo: String(lg.memo || ''),
    }));
}

function syncTextbookSolveFields(tb) {
  const solve = tb.stages?.solve || { checklist: [], rangeLogs: [] };
  return {
    ...tb,
    checklist: solve.checklist,
    rangeLogs: solve.rangeLogs,
  };
}

function normalizeState(raw) {
  const base = createDefaultState();
  if (!raw || typeof raw !== 'object') return base;

  const subjects =
    Array.isArray(raw.subjects) && raw.subjects.length > 0
      ? raw.subjects.map((s, i) => ({
          id: s.id || base.subjects[i]?.id || uid('sub'),
          name: String(s.name || '과목'),
          color: String(s.color || '#2563EB'),
        }))
      : base.subjects;

  const instructors =
    Array.isArray(raw.instructors) && raw.instructors.length > 0
      ? raw.instructors.map((i) => ({
          id: i.id || uid('inst'),
          subjectId: subjects.some((s) => s.id === i.subjectId) ? i.subjectId : subjects[0].id,
          name: String(i.name || '강사'),
          curriculumMode:
            i.id === 'inst_ldj' && i.curriculumMode === 'math_ldj_46w'
              ? 'math_ldj_seasons'
              : i.curriculumMode || 'sequence',
        }))
      : base.instructors;

  const LEGACY_LDJ_MAP = {
    crs_math_s1_calc: { courseId: 'c_math_s1', mathSubSubject: '미적분Ⅰ' },
    crs_math_s1_alg: { courseId: 'c_math_s1', mathSubSubject: '대수' },
    crs_math_s1_prob: { courseId: 'c_math_s1', mathSubSubject: '확통' },
    crs_math_s2_calc: { courseId: 'c_math_s2', mathSubSubject: '미적분Ⅰ' },
    crs_math_s2_alg: { courseId: 'c_math_s2', mathSubSubject: '대수' },
    crs_math_s2_prob: { courseId: 'c_math_s2', mathSubSubject: '확통' },
    crs_math_s3_surv: { courseId: 'c_math_s3', mathSubSubject: '대수' },
  };
  const NEW_LDJ_COURSES = base.courses.filter((c) => c.instructorId === 'inst_ldj');

  let rawCourses =
    Array.isArray(raw.courses) && raw.courses.length > 0 ? raw.courses : base.courses;
  if (rawCourses.some((c) => c && LEGACY_LDJ_MAP[c.id])) {
    const nonLegacy = rawCourses.filter((c) => c && !LEGACY_LDJ_MAP[c.id]);
    const existingIds = new Set(nonLegacy.map((c) => c.id));
    rawCourses = [
      ...NEW_LDJ_COURSES.filter((c) => !existingIds.has(c.id)),
      ...nonLegacy,
    ];
  }

  const courses = rawCourses.map((c, idx) => ({
    id: c.id || uid('crs'),
    subjectId: subjects.some((s) => s.id === c.subjectId) ? c.subjectId : subjects[0].id,
    instructorId: instructors.some((i) => i.id === c.instructorId)
      ? c.instructorId
      : instructors.find((i) => i.subjectId === c.subjectId)?.id || instructors[0].id,
    title: String(c.title || '강좌'),
    seasonLabel: String(c.seasonLabel || ''),
    periodLabel: String(c.periodLabel || ''),
    weekLabel: String(c.weekLabel || ''),
    weeks: Number(c.weeks) || 0,
    startMonth: Number(c.startMonth) || 1,
    endMonth: Number(c.endMonth) || 12,
    row: c.row === 'parallel' ? 'parallel' : 'main',
    colStart: Number(c.colStart) || 0,
    colSpan: Number(c.colSpan) || 0,
    order: Number(c.order) || idx + 1,
  }));

  const inferMathSub = (tb, legacyInfo) => {
    if (MATH_SUB_SUBJECTS.includes(tb.mathSubSubject)) return tb.mathSubSubject;
    const t = String(tb.title || '');
    if (t.includes('미적분')) return '미적분Ⅰ';
    if (t.includes('확통') || t.includes('확률')) return '확통';
    if (legacyInfo?.mathSubSubject) return legacyInfo.mathSubSubject;
    return '대수';
  };

  const textbooks = Array.isArray(raw.textbooks)
    ? raw.textbooks
        .filter((tb) => tb && typeof tb === 'object')
        .map((tb) => {
          const subjectId = subjects.some((s) => s.id === tb.subjectId)
            ? tb.subjectId
            : subjects[0].id;
          const legacyInfo = LEGACY_LDJ_MAP[tb.courseId];
          const mappedCourseId = legacyInfo ? legacyInfo.courseId : tb.courseId;

          const role = tb.role === 'sub' ? 'sub' : 'main';
          const legacyChecklist = normalizeChecklist(tb.checklist || tb.items);
          const legacyRangeLogs = normalizeRangeLogs(tb.rangeLogs);

          const stages =
            tb.stages && typeof tb.stages === 'object'
              ? {
                  preview: {
                    checklist: normalizeChecklist(tb.stages.preview?.checklist),
                    rangeLogs: normalizeRangeLogs(tb.stages.preview?.rangeLogs),
                  },
                  solve: {
                    checklist: normalizeChecklist(tb.stages.solve?.checklist ?? legacyChecklist),
                    rangeLogs: normalizeRangeLogs(tb.stages.solve?.rangeLogs ?? legacyRangeLogs),
                  },
                  review: {
                    checklist: normalizeChecklist(tb.stages.review?.checklist),
                    rangeLogs: normalizeRangeLogs(tb.stages.review?.rangeLogs),
                  },
                }
              : {
                  preview: { checklist: [], rangeLogs: [] },
                  solve: { checklist: legacyChecklist, rangeLogs: legacyRangeLogs },
                  review: { checklist: [], rangeLogs: [] },
                };

          return syncTextbookSolveFields({
            id: tb.id || uid('tb'),
            subjectId,
            courseId: courses.some((c) => c.id === mappedCourseId) ? mappedCourseId : '',
            mathSubSubject: subjectId === 'sub_math' ? inferMathSub(tb, legacyInfo) : '',
            role,
            title: String(tb.title || '교재'),
            coverImageId: tb.coverImageId ? String(tb.coverImageId) : '',
            unitType: UNIT_TYPES.includes(tb.unitType || tb.unit) ? (tb.unitType || tb.unit) : '쪽',
            totalAmount: Math.max(1, Number(tb.totalAmount) || 100),
            targetDate: String(tb.targetDate || ''),
            memo: String(tb.memo || ''),
            stages,
          });
        })
    : [];

  const studyTasks = Array.isArray(raw.studyTasks)
    ? raw.studyTasks
        .filter((t) => t && typeof t === 'object')
        .map((t) => ({
          id: t.id || uid('task'),
          date: String(t.date || getKstToday()),
          subjectId: subjects.some((s) => s.id === t.subjectId) ? t.subjectId : subjects[0].id,
          title: String(t.title || '할 일'),
          studyType: STUDY_TYPES.includes(t.studyType) ? t.studyType : '문제풀이',
          plannedMinutes: Math.max(0, Number(t.plannedMinutes) || 30),
          completed: Boolean(t.completed),
          completedAt: t.completedAt ? String(t.completedAt) : '',
          courseId: String(t.courseId || ''),
          textbookId: String(t.textbookId || ''),
        }))
    : [];

  const studySessions = Array.isArray(raw.studySessions)
    ? raw.studySessions
        .filter((s) => s && typeof s === 'object')
        .map((s) => ({
          id: s.id || uid('sess'),
          date: String(s.date || getKstToday()),
          subjectId: subjects.some((sub) => sub.id === s.subjectId) ? s.subjectId : subjects[0].id,
          taskId: s.taskId ? String(s.taskId) : '',
          title: String(s.title || '학습 세션'),
          studyType: s.studyType && STUDY_TYPES.includes(s.studyType) ? s.studyType : '',
          durationSec: Math.max(0, Math.floor(Number(s.durationSec) || 0)),
          source: s.source === 'manual' ? 'manual' : 'timer',
          startedAt: s.startedAt ? String(s.startedAt) : '',
          endedAt: s.endedAt ? String(s.endedAt) : '',
          memo: String(s.memo || ''),
        }))
    : [];

  const calendarEvents = Array.isArray(raw.calendarEvents)
    ? raw.calendarEvents
        .filter((ev) => ev && typeof ev === 'object')
        .map((ev) => ({
          id: ev.id || uid('ev'),
          date: String(ev.date || getKstToday()),
          title: String(ev.title || '일정'),
          type: EVENT_TYPES.some((t) => t.value === ev.type) ? ev.type : 'exam',
          memo: String(ev.memo || ''),
        }))
    : [];

  return {
    subjects,
    instructors,
    courses,
    textbooks,
    studyTasks,
    studySessions,
    calendarEvents,
    updatedAt: Number(raw.updatedAt) || 0,
  };
}

function persistLocalStateSync(nextState) {
  try {
    const payload = { ...nextState, updatedAt: nextState.updatedAt || Date.now() };
    localStorage.setItem(PERMANENT_STATE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore quota errors gracefully
  }
}

function loadInitialState() {
  try {
    const permanentRaw = localStorage.getItem(PERMANENT_STATE_KEY);
    if (permanentRaw) {
      return normalizeState(JSON.parse(permanentRaw));
    }
  } catch {
    // Fall through to legacy keys
  }

  for (const key of LEGACY_STATE_KEYS) {
    try {
      const legacyRaw = localStorage.getItem(key);
      if (legacyRaw) {
        const migrated = normalizeState(JSON.parse(legacyRaw));
        persistLocalStateSync(migrated);
        return migrated;
      }
    } catch {
      // Try next key
    }
  }

  return createDefaultState();
}

function buildSampleData(prev) {
  const today = getKstToday();
  const sampleTextbooks = [
    syncTextbookSolveFields({
      id: uid('tb'),
      subjectId: 'sub_math',
      courseId: 'c_math_s1',
      mathSubSubject: '미적분Ⅰ',
      role: 'main',
      title: '미적분Ⅰ 개념·기출 본교재',
      coverImageId: '',
      unitType: '쪽',
      totalAmount: 240,
      targetDate: addDaysKst(today, 18),
      memo: '오답 2회독 필수',
      stages: {
        preview: {
          checklist: [],
          rangeLogs: [
            { id: uid('rl'), start: 1, end: 90, date: addDaysKst(today, -10), memo: '개념 예습' },
            { id: uid('rl'), start: 91, end: 150, date: addDaysKst(today, -3), memo: '미분법 예습' },
          ],
        },
        solve: {
          checklist: [],
          rangeLogs: [
            { id: uid('rl'), start: 1, end: 45, date: addDaysKst(today, -12), memo: '' },
            { id: uid('rl'), start: 46, end: 92, date: addDaysKst(today, -7), memo: '' },
            { id: uid('rl'), start: 93, end: 128, date: addDaysKst(today, -2), memo: '' },
            { id: uid('rl'), start: 46, end: 65, date: addDaysKst(today, -1), memo: '틀린 문제 재풀이' },
          ],
        },
        review: {
          checklist: [],
          rangeLogs: [
            { id: uid('rl'), start: 1, end: 60, date: addDaysKst(today, -4), memo: '1차 복습' },
          ],
        },
      },
    }),
    syncTextbookSolveFields({
      id: uid('tb'),
      subjectId: 'sub_math',
      courseId: 'c_math_s1',
      mathSubSubject: '대수',
      role: 'sub',
      title: '대수 워크북 (부교재)',
      coverImageId: '',
      unitType: '문항',
      totalAmount: 200,
      targetDate: addDaysKst(today, 10),
      memo: '지수·로그 집중',
      stages: {
        preview: { checklist: [], rangeLogs: [] },
        solve: {
          checklist: [],
          rangeLogs: [
            { id: uid('rl'), start: 1, end: 35, date: addDaysKst(today, -11), memo: '' },
            { id: uid('rl'), start: 36, end: 62, date: addDaysKst(today, -4), memo: '' },
          ],
        },
        review: {
          checklist: [],
          rangeLogs: [
            { id: uid('rl'), start: 1, end: 30, date: addDaysKst(today, -2), memo: '오답 복습' },
          ],
        },
      },
    }),
    syncTextbookSolveFields({
      id: uid('tb'),
      subjectId: 'sub_kor',
      courseId: 'c_kor_1',
      mathSubSubject: '',
      role: 'main',
      title: '수능 국어는 김동욱입니다 본교재',
      coverImageId: '',
      unitType: '강',
      totalAmount: 12,
      targetDate: addDaysKst(today, 22),
      memo: '지문 반응 훈련',
      stages: {
        preview: {
          checklist: Array.from({ length: 12 }, (_, idx) => ({
            id: uid('chk'),
            title: `${idx + 1}강 지문 예습`,
            completed: idx < 8,
            completedAt: idx < 8 ? addDaysKst(today, -12 + idx) : '',
          })),
          rangeLogs: [],
        },
        solve: {
          checklist: Array.from({ length: 12 }, (_, idx) => ({
            id: uid('chk'),
            title: `${idx + 1}강 수강 및 풀이`,
            completed: idx < 7,
            completedAt: idx < 7 ? addDaysKst(today, -11 + idx) : '',
          })),
          rangeLogs: [],
        },
        review: {
          checklist: Array.from({ length: 12 }, (_, idx) => ({
            id: uid('chk'),
            title: `${idx + 1}강 복습`,
            completed: idx < 4,
            completedAt: idx < 4 ? addDaysKst(today, -8 + idx) : '',
          })),
          rangeLogs: [],
        },
      },
    }),
    syncTextbookSolveFields({
      id: uid('tb'),
      subjectId: 'sub_eng',
      courseId: 'c_eng_1',
      mathSubSubject: '',
      role: 'sub',
      title: '겨울방학 구문·독해 부교재',
      coverImageId: '',
      unitType: '쪽',
      totalAmount: 140,
      targetDate: addDaysKst(today, 15),
      memo: '',
      stages: {
        preview: { checklist: [], rangeLogs: [] },
        solve: {
          checklist: [],
          rangeLogs: [
            { id: uid('rl'), start: 1, end: 50, date: addDaysKst(today, -9), memo: '' },
            { id: uid('rl'), start: 51, end: 98, date: addDaysKst(today, -1), memo: '' },
          ],
        },
        review: {
          checklist: [],
          rangeLogs: [
            { id: uid('rl'), start: 1, end: 40, date: addDaysKst(today, -3), memo: '' },
          ],
        },
      },
    }),
  ];

  const sampleTasks = [
    {
      id: uid('task'),
      date: today,
      subjectId: 'sub_math',
      title: '[풀기] 미적분Ⅰ 기출 20문항',
      studyType: '문제풀이',
      plannedMinutes: 90,
      completed: true,
      completedAt: today,
      courseId: 'c_math_s1',
      textbookId: sampleTextbooks[0].id,
    },
    {
      id: uid('task'),
      date: today,
      subjectId: 'sub_kor',
      title: '[예습] 9강 독서 지문 분석',
      studyType: '예습',
      plannedMinutes: 60,
      completed: false,
      completedAt: '',
      courseId: 'c_kor_1',
      textbookId: sampleTextbooks[2].id,
    },
    {
      id: uid('task'),
      date: today,
      subjectId: 'sub_eng',
      title: '[복습] 구문 독해 오답 정리',
      studyType: '복습',
      plannedMinutes: 50,
      completed: false,
      completedAt: '',
      courseId: 'c_eng_1',
      textbookId: sampleTextbooks[3].id,
    },
  ];

  const sampleSessions = [];
  const subOrder = ['sub_math', 'sub_kor', 'sub_eng', 'sub_sci', 'sub_soc'];
  const typeOrder = ['문제풀이', '수업', '복습', '예습', ''];
  for (let d = 13; d >= 0; d--) {
    const dt = addDaysKst(today, -d);
    const sub1 = subOrder[d % subOrder.length];
    const sub2 = subOrder[(d + 1) % subOrder.length];
    sampleSessions.push({
      id: uid('sess'),
      date: dt,
      subjectId: sub1,
      taskId: d === 0 ? sampleTasks[0].id : '',
      title: d === 0 ? '[풀기] 미적분Ⅰ 기출 20문항' : '집중 문제풀이 세션',
      studyType: d === 0 ? '문제풀이' : typeOrder[d % typeOrder.length],
      durationSec: (65 + (d % 4) * 20) * 60,
      source: d % 3 === 0 ? 'manual' : 'timer',
      memo: '',
    });
    sampleSessions.push({
      id: uid('sess'),
      date: dt,
      subjectId: sub2,
      taskId: '',
      title: '복습 및 정리',
      studyType: d % 4 === 0 ? '' : '복습',
      durationSec: (40 + (d % 3) * 15) * 60,
      source: 'timer',
      memo: '',
    });
  }

  const sampleEvents = [
    { id: uid('ev'), date: addDaysKst(today, 25), title: '3월 전국연합학력평가', type: 'mock', memo: '전 과목 실전 점검' },
    { id: uid('ev'), date: addDaysKst(today, 55), title: '1학기 중간고사', type: 'exam', memo: '내신 집중 기간' },
    { id: uid('ev'), date: addDaysKst(today, 110), title: '6월 평가원 모의평가', type: 'mock', memo: '상반기 총점검' },
  ];

  return {
    ...prev,
    textbooks: [...prev.textbooks, ...sampleTextbooks],
    studyTasks: [...sampleTasks, ...prev.studyTasks],
    studySessions: [...sampleSessions, ...prev.studySessions],
    calendarEvents: [...prev.calendarEvents, ...sampleEvents],
  };
}

// ============================================================================
// 6. ERROR BOUNDARY
// ============================================================================
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || '알 수 없는 오류' };
  }
  componentDidCatch(error, info) {
    console.error('Apex28 ErrorBoundary:', error, info);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 text-center space-y-4 shadow-sm">
            <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="text-base font-semibold text-slate-900">화면을 불러오는 중 문제가 발생했습니다</h2>
            <p className="text-xs text-slate-500 break-words">{this.state.message}</p>
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
              >
                새로고침
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    localStorage.removeItem(PERMANENT_STATE_KEY);
                    localStorage.removeItem(TIMER_KEY);
                  } catch {}
                  window.location.reload();
                }}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50"
              >
                데이터 초기화 후 복구
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// ============================================================================
// 7. GLOBAL FLOATING MINI TIMER BAR & SWITCH MODAL
// ============================================================================
function FloatingMiniTimerBar({
  activeTimer,
  elapsedSec,
  subjects,
  onTogglePause,
  onSaveFinish,
  onDiscard,
  onGoToTimer,
}) {
  if (!activeTimer) return null;
  const sub = subjects.find((s) => s.id === activeTimer.subjectId);
  return (
    <div className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 min-w-0">
        <span
          className={`w-2.5 h-2.5 rounded-full shrink-0 ${
            activeTimer.isRunning ? 'bg-emerald-500 animate-pulse' : 'bg-amber-400'
          }`}
        />
        {sub && (
          <span
            className="px-2 py-0.5 rounded-full text-[11px] font-medium text-white shrink-0"
            style={{ backgroundColor: sub.color }}
          >
            {sub.name}
          </span>
        )}
        <span className="text-xs font-medium text-slate-800 truncate max-w-[180px] sm:max-w-[260px]">
          {activeTimer.title || '집중 학습'}
        </span>
        <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
          {formatHMS(elapsedSec)}
        </span>
      </div>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onTogglePause}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
        >
          {activeTimer.isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          <span>{activeTimer.isRunning ? '일시정지' : '재개'}</span>
        </button>
        <button
          type="button"
          onClick={onSaveFinish}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-xs font-medium text-white"
        >
          <Square className="w-3 h-3" />
          <span>저장 후 종료</span>
        </button>
        <button
          type="button"
          onClick={onDiscard}
          className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-600 text-xs text-slate-500"
          title="기록 폐기"
        >
          취소
        </button>
        <button
          type="button"
          onClick={onGoToTimer}
          className="px-2 py-1.5 rounded-lg text-xs text-blue-600 hover:bg-blue-50 font-medium"
        >
          타이머 화면
        </button>
      </div>
    </div>
  );
}

function TimerSwitchModal({ pendingRequest, activeTimer, elapsedSec, onSaveAndSwitch, onKeepCurrent }) {
  if (!pendingRequest || !activeTimer) return null;
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
      <div className="max-w-sm w-full bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-xl">
        <h3 className="text-sm font-semibold text-slate-900">이미 실행 중인 타이머가 있습니다</h3>
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs space-y-1">
          <div className="text-slate-500">현재 타이머</div>
          <div className="font-semibold text-slate-900 flex items-center justify-between">
            <span className="truncate">{activeTimer.title || '집중 학습'}</span>
            <span className="font-mono text-blue-600">{formatHMS(elapsedSec)}</span>
          </div>
        </div>
        <div className="text-xs text-slate-600">
          현재 기록을 저장하고 <span className="font-semibold text-slate-900">"{pendingRequest.title}"</span> 타이머로 전환할까요?
        </div>
        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onKeepCurrent}
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            현재 유지
          </button>
          <button
            type="button"
            onClick={onSaveAndSwitch}
            className="px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
          >
            저장 후 전환
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 8. SHARED TEXTBOOK CARD COMPONENT
// ============================================================================
function TextbookCard({ tb, subject, coverUrl, onClick }) {
  const roleInfo = TEXTBOOK_ROLES[tb.role === 'sub' ? 'sub' : 'main'];
  const stageStats = evaluateTextbookAllStages(tb);
  const primaryPct = Math.round(stageStats.solve.pct);
  const stageKeys = getTextbookRoleStages(tb.role);

  return (
    <button
      type="button"
      onClick={onClick}
      className="group text-left rounded-xl border border-slate-200 bg-white hover:border-blue-400 hover:shadow-sm transition-all overflow-hidden flex flex-col"
    >
      <div className="aspect-[3/4] w-full bg-slate-100 relative overflow-hidden flex items-center justify-center">
        {coverUrl ? (
          <img
            src={coverUrl}
            alt={tb.title}
            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
          />
        ) : (
          <div className="flex flex-col items-center justify-center gap-1.5 text-slate-400 p-3 text-center">
            <BookOpen className="w-7 h-7 opacity-60" />
            <span className="text-[11px] font-medium line-clamp-2 text-slate-500">{tb.title}</span>
          </div>
        )}
        <div className="absolute top-2 left-2 flex flex-wrap gap-1">
          <span className={`px-1.5 py-0.5 rounded-md border text-[10px] font-semibold ${roleInfo.badgeClass}`}>
            {roleInfo.label}
          </span>
          {tb.subjectId === 'sub_math' && tb.mathSubSubject && (
            <span className="px-1.5 py-0.5 rounded-md border border-blue-200 bg-blue-50 text-blue-700 text-[10px] font-semibold">
              {tb.mathSubSubject}
            </span>
          )}
        </div>
      </div>

      <div className="p-3 space-y-2 flex-1 flex flex-col justify-between">
        <div className="space-y-1">
          {subject && (
            <div className="inline-flex items-center gap-1 text-[10.5px] text-slate-500">
              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: subject.color }} />
              <span>{subject.name}</span>
            </div>
          )}
          <div className="text-xs font-semibold text-slate-900 line-clamp-2 leading-snug">{tb.title}</div>
        </div>

        <div className="space-y-1.5 pt-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-500">풀기 진도</span>
            <span className="font-mono font-semibold text-slate-800">{primaryPct}%</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-blue-600 transition-all"
              style={{ width: `${primaryPct}%` }}
            />
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-slate-500 font-mono">
            {stageKeys.map((sk) => (
              <span key={sk}>
                {STAGE_META[sk].label} {Math.round(stageStats[sk].pct)}%
              </span>
            ))}
          </div>
        </div>
      </div>
    </button>
  );
}

// ============================================================================
// 9. MENU 1: COURSE MANAGEMENT VIEW
// ============================================================================
function CourseManagementView({
  state,
  coverMap,
  selectedSubjectId,
  setSelectedSubjectId,
  selectedInstructorId,
  setSelectedInstructorId,
  selectedCourseId,
  setSelectedCourseId,
  selectedMathSubSubject,
  setSelectedMathSubSubject,
  onAddInstructor,
  onAddCourse,
  onAddTextbook,
  onOpenTextbook,
}) {
  const [roleFilter, setRoleFilter] = useState('all');
  const [showAddInst, setShowAddInst] = useState(false);
  const [newInstName, setNewInstName] = useState('');

  const [showAddCourse, setShowAddCourse] = useState(false);
  const [courseForm, setCourseForm] = useState({ title: '', seasonLabel: '', periodLabel: '' });

  const [showAddTb, setShowAddTb] = useState(false);
  const [tbForm, setTbForm] = useState({
    title: '',
    role: 'main',
    unitType: '쪽',
    totalAmount: '150',
    targetDate: '',
    mathSubSubject: '대수',
  });
  const [tbCoverPreview, setTbCoverPreview] = useState('');

  const isMathSubject = selectedSubjectId === 'sub_math';

  const subjectInstructors = useMemo(
    () => state.instructors.filter((i) => i.subjectId === selectedSubjectId),
    [state.instructors, selectedSubjectId]
  );

  const currentInstructor =
    subjectInstructors.find((i) => i.id === selectedInstructorId) || subjectInstructors[0] || null;

  const instructorCourses = useMemo(() => {
    if (!currentInstructor) return [];
    return state.courses
      .filter((c) => c.instructorId === currentInstructor.id)
      .sort((a, b) => (a.order || 0) - (b.order || 0));
  }, [state.courses, currentInstructor]);

  const currentCourse =
    instructorCourses.find((c) => c.id === selectedCourseId) || instructorCourses[0] || null;

  const allCourseTextbooks = useMemo(() => {
    if (!currentCourse) return [];
    return state.textbooks.filter((tb) => tb.courseId === currentCourse.id);
  }, [state.textbooks, currentCourse]);

  const mathSubCounts = useMemo(() => {
    const counts = { 대수: 0, '미적분Ⅰ': 0, 확통: 0 };
    if (!isMathSubject) return counts;
    for (const tb of allCourseTextbooks) {
      const k = MATH_SUB_SUBJECTS.includes(tb.mathSubSubject) ? tb.mathSubSubject : '대수';
      counts[k] = (counts[k] || 0) + 1;
    }
    return counts;
  }, [isMathSubject, allCourseTextbooks]);

  const courseTextbooks = useMemo(() => {
    let list = allCourseTextbooks;
    if (isMathSubject) {
      list = list.filter(
        (tb) =>
          (MATH_SUB_SUBJECTS.includes(tb.mathSubSubject) ? tb.mathSubSubject : '대수') ===
          selectedMathSubSubject
      );
    }
    if (roleFilter !== 'all') {
      list = list.filter((tb) => (tb.role === 'sub' ? 'sub' : 'main') === roleFilter);
    }
    return list;
  }, [allCourseTextbooks, isMathSubject, selectedMathSubSubject, roleFilter]);

  const handleSelectSubject = (subId) => {
    setSelectedSubjectId(subId);
    const firstInst = state.instructors.find((i) => i.subjectId === subId);
    if (firstInst) {
      setSelectedInstructorId(firstInst.id);
      const firstCrs = state.courses
        .filter((c) => c.instructorId === firstInst.id)
        .sort((a, b) => (a.order || 0) - (b.order || 0))[0];
      if (firstCrs) setSelectedCourseId(firstCrs.id);
    }
  };

  const handleSelectInstructor = (instId) => {
    setSelectedInstructorId(instId);
    const firstCrs = state.courses
      .filter((c) => c.instructorId === instId)
      .sort((a, b) => (a.order || 0) - (b.order || 0))[0];
    if (firstCrs) setSelectedCourseId(firstCrs.id);
  };

  const courseBtnClass = (active) =>
    `w-full px-3 py-2 rounded-lg border text-xs font-medium text-center transition-colors truncate ${
      active
        ? 'bg-blue-50 border-blue-500 text-blue-700'
        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
    }`;

  const renderCurriculumDiagram = () => {
    if (!currentInstructor) {
      return <div className="text-xs text-slate-400 py-2">등록된 강사가 없습니다.</div>;
    }
    const mode = currentInstructor.curriculumMode;

    if (mode === 'math_ldj_seasons') {
      return (
        <div className="overflow-x-auto pb-1">
          <div className="flex items-center gap-2 min-w-[480px]">
            {instructorCourses.map((crs, idx) => (
              <React.Fragment key={crs.id}>
                <div className="flex-1 min-w-[130px]">
                  <button
                    type="button"
                    onClick={() => setSelectedCourseId(crs.id)}
                    className={courseBtnClass(currentCourse?.id === crs.id)}
                  >
                    {crs.title}
                  </button>
                </div>
                {idx < instructorCourses.length - 1 && (
                  <div className="w-4 h-px bg-slate-300 shrink-0" />
                )}
              </React.Fragment>
            ))}
          </div>
        </div>
      );
    }

    if (mode === 'kor_kdw_5col') {
      const mainRow = instructorCourses.filter((c) => c.row !== 'parallel');
      const parallelRow = instructorCourses.filter((c) => c.row === 'parallel');
      return (
        <div className="overflow-x-auto pb-1">
          <div className="min-w-[600px] space-y-2">
            <div className="grid grid-cols-5 gap-2 items-center">
              {mainRow.map((crs, idx) => (
                <div key={crs.id} className="relative flex items-center">
                  <button
                    type="button"
                    onClick={() => setSelectedCourseId(crs.id)}
                    className={courseBtnClass(currentCourse?.id === crs.id)}
                    title={crs.title}
                  >
                    {crs.title}
                  </button>
                  {idx < mainRow.length - 1 && (
                    <span className="w-2 h-px bg-slate-300 absolute -right-2 top-1/2" />
                  )}
                </div>
              ))}
            </div>
            {parallelRow.length > 0 && (
              <div className="grid grid-cols-5 gap-2">
                {parallelRow.map((crs) => (
                  <div key={crs.id} className="col-start-2 col-span-4">
                    <button
                      type="button"
                      onClick={() => setSelectedCourseId(crs.id)}
                      className={courseBtnClass(currentCourse?.id === crs.id)}
                    >
                      {crs.title}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      );
    }

    if (mode === 'season_grid') {
      return (
        <div className="overflow-x-auto pb-1">
          <div className="flex items-stretch gap-2 min-w-[540px]">
            {instructorCourses.map((crs, idx) => (
              <React.Fragment key={crs.id}>
                <div className="flex-1 min-w-[110px] flex flex-col gap-1">
                  <div className="text-[10.5px] text-slate-500 text-center font-medium truncate">
                    {crs.seasonLabel || `단계 ${idx + 1}`}
                    {crs.periodLabel ? ` · ${crs.periodLabel}` : ''}
                    {crs.weekLabel ? ` (${crs.weekLabel})` : ''}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedCourseId(crs.id)}
                    className={courseBtnClass(currentCourse?.id === crs.id)}
                    title={crs.title}
                  >
                    {crs.title}
                  </button>
                </div>
                {idx < instructorCourses.length - 1 && (
                  <div className="w-3 h-px bg-slate-300 self-end mb-4 shrink-0" />
                )}
              </React.Fragment>
            ))}
          </div>
        </div>
      );
    }

    return (
      <div className="overflow-x-auto pb-1">
        <div className="flex items-center gap-2 min-w-[460px]">
          {instructorCourses.map((crs, idx) => (
            <React.Fragment key={crs.id}>
              <div className="flex-1 min-w-[115px]">
                <button
                  type="button"
                  onClick={() => setSelectedCourseId(crs.id)}
                  className={courseBtnClass(currentCourse?.id === crs.id)}
                >
                  {crs.title}
                </button>
              </div>
              {idx < instructorCourses.length - 1 && (
                <div className="w-4 h-px bg-slate-300 shrink-0" />
              )}
            </React.Fragment>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-lg font-bold text-slate-900">강좌 관리</h1>
        <button
          type="button"
          onClick={() => {
            setCourseForm({ title: '', seasonLabel: '', periodLabel: '' });
            setShowAddCourse(true);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>강좌 추가</span>
        </button>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {state.subjects.map((sub) => {
          const active = sub.id === selectedSubjectId;
          return (
            <button
              key={sub.id}
              type="button"
              onClick={() => handleSelectSubject(sub.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-medium shrink-0 transition-colors ${
                active
                  ? 'border-slate-300 bg-white text-slate-900 shadow-xs'
                  : 'border-transparent bg-transparent text-slate-600 hover:bg-white/70'
              }`}
            >
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: sub.color }} />
              <span>{sub.name}</span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {subjectInstructors.length === 1 ? (
            <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-xs font-semibold text-slate-800">
              {subjectInstructors[0].name}
            </span>
          ) : (
            subjectInstructors.map((inst) => (
              <button
                key={inst.id}
                type="button"
                onClick={() => handleSelectInstructor(inst.id)}
                className={`px-3 py-1 rounded-lg text-xs font-medium border transition-colors ${
                  currentInstructor?.id === inst.id
                    ? 'border-blue-500 bg-blue-50 text-blue-700'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {inst.name}
              </button>
            ))
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            setNewInstName('');
            setShowAddInst(true);
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs text-slate-600 hover:bg-slate-50 shrink-0"
        >
          <Plus className="w-3 h-3" />
          <span>강사 추가</span>
        </button>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-4">
        {renderCurriculumDiagram()}
      </section>

      {isMathSubject && currentCourse && (
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {MATH_SUB_SUBJECTS.map((subName) => {
            const active = selectedMathSubSubject === subName;
            return (
              <button
                key={subName}
                type="button"
                onClick={() => setSelectedMathSubSubject(subName)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border text-xs font-medium shrink-0 transition-colors ${
                  active
                    ? 'border-blue-500 bg-blue-50 text-blue-700'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span>{subName}</span>
                <span className="font-mono text-[10.5px] opacity-75">({mathSubCounts[subName] || 0})</span>
              </button>
            );
          })}
        </div>
      )}

      {currentCourse && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                {currentCourse.title}
                {isMathSubject && (
                  <span className="ml-1.5 text-blue-600 font-medium">· {selectedMathSubSubject}</span>
                )}
              </h2>
              <span className="text-xs text-slate-400">교재 {courseTextbooks.length}권</span>
            </div>

            <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg">
              {[
                { key: 'all', label: '전체' },
                { key: 'main', label: '본교재' },
                { key: 'sub', label: '부교재' },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setRoleFilter(opt.key)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                    roleFilter === opt.key
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {courseTextbooks.map((tb) => (
              <TextbookCard
                key={tb.id}
                tb={tb}
                subject={state.subjects.find((s) => s.id === tb.subjectId)}
                coverUrl={tb.coverImageId ? coverMap[tb.coverImageId] : ''}
                onClick={() => onOpenTextbook(tb.id)}
              />
            ))}

            <button
              type="button"
              onClick={() => {
                setTbForm({
                  title: '',
                  role: roleFilter === 'sub' ? 'sub' : 'main',
                  unitType: '쪽',
                  totalAmount: '150',
                  targetDate: '',
                  mathSubSubject: isMathSubject ? selectedMathSubSubject : '',
                });
                setTbCoverPreview('');
                setShowAddTb(true);
              }}
              className="rounded-xl border border-dashed border-slate-300 bg-white hover:border-blue-400 hover:bg-blue-50/30 transition-colors flex flex-col items-center justify-center gap-2 min-h-[220px] text-slate-500"
            >
              <Plus className="w-6 h-6" />
              <span className="text-xs font-medium">교재 추가</span>
            </button>
          </div>
        </section>
      )}

      {showAddInst && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newInstName.trim()) return;
              onAddInstructor(selectedSubjectId, newInstName.trim());
              setShowAddInst(false);
            }}
            className="max-w-sm w-full bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-xl"
          >
            <h3 className="text-sm font-semibold text-slate-900">강사 추가</h3>
            <input
              type="text"
              placeholder="강사 이름"
              value={newInstName}
              onChange={(e) => setNewInstName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              autoFocus
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddInst(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs"
              >
                취소
              </button>
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium"
              >
                추가
              </button>
            </div>
          </form>
        </div>
      )}

      {showAddCourse && currentInstructor && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!courseForm.title.trim()) return;
              onAddCourse({
                subjectId: selectedSubjectId,
                instructorId: currentInstructor.id,
                title: courseForm.title.trim(),
                seasonLabel: courseForm.seasonLabel.trim(),
                periodLabel: courseForm.periodLabel.trim(),
              });
              setShowAddCourse(false);
            }}
            className="max-w-sm w-full bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-xl"
          >
            <h3 className="text-sm font-semibold text-slate-900">강좌 추가 ({currentInstructor.name})</h3>
            <input
              type="text"
              placeholder="강좌명"
              value={courseForm.title}
              onChange={(e) => setCourseForm((f) => ({ ...f, title: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              autoFocus
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="시즌 (선택)"
                value={courseForm.seasonLabel}
                onChange={(e) => setCourseForm((f) => ({ ...f, seasonLabel: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
              <input
                type="text"
                placeholder="기간 (예: 3~4월)"
                value={courseForm.periodLabel}
                onChange={(e) => setCourseForm((f) => ({ ...f, periodLabel: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddCourse(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs"
              >
                취소
              </button>
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium"
              >
                추가
              </button>
            </div>
          </form>
        </div>
      )}

      {showAddTb && currentCourse && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!tbForm.title.trim()) return;
              onAddTextbook(
                {
                  subjectId: selectedSubjectId,
                  courseId: currentCourse.id,
                  mathSubSubject: isMathSubject ? tbForm.mathSubSubject || selectedMathSubSubject : '',
                  role: tbForm.role,
                  title: tbForm.title.trim(),
                  unitType: tbForm.unitType,
                  totalAmount: Math.max(1, Number(tbForm.totalAmount) || 100),
                  targetDate: tbForm.targetDate,
                },
                tbCoverPreview
              );
              setShowAddTb(false);
            }}
            className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-xl max-h-[90vh] overflow-y-auto"
          >
            <h3 className="text-sm font-semibold text-slate-900">교재 추가 ({currentCourse.title})</h3>

            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-slate-500">교재 구분</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTbForm((f) => ({ ...f, role: 'main' }))}
                  className={`p-2.5 rounded-xl border text-left transition-colors ${
                    tbForm.role === 'main'
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-800'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-semibold">본교재</div>
                  <div className="text-[10.5px] opacity-80">예습 · 풀기 · 복습</div>
                </button>
                <button
                  type="button"
                  onClick={() => setTbForm((f) => ({ ...f, role: 'sub' }))}
                  className={`p-2.5 rounded-xl border text-left transition-colors ${
                    tbForm.role === 'sub'
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-semibold">부교재</div>
                  <div className="text-[10.5px] opacity-80">풀기 · 복습</div>
                </button>
              </div>
            </div>

            {isMathSubject && (
              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-slate-500">수학 세부 과목</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {MATH_SUB_SUBJECTS.map((subName) => (
                    <button
                      key={subName}
                      type="button"
                      onClick={() => setTbForm((f) => ({ ...f, mathSubSubject: subName }))}
                      className={`py-1.5 rounded-lg border text-xs font-medium ${
                        tbForm.mathSubSubject === subName
                          ? 'border-blue-500 bg-blue-50 text-blue-700'
                          : 'border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      {subName}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <input
              type="text"
              placeholder="교재명"
              value={tbForm.title}
              onChange={(e) => setTbForm((f) => ({ ...f, title: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              autoFocus
            />

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">단위</label>
                <select
                  value={tbForm.unitType}
                  onChange={(e) => setTbForm((f) => ({ ...f, unitType: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                >
                  {UNIT_TYPES.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">총 분량</label>
                <input
                  type="number"
                  min="1"
                  value={tbForm.totalAmount}
                  onChange={(e) => setTbForm((f) => ({ ...f, totalAmount: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-slate-500 mb-1">목표 완료일 (선택)</label>
              <input
                type="date"
                value={tbForm.targetDate}
                onChange={(e) => setTbForm((f) => ({ ...f, targetDate: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-500 mb-1">표지 사진 (IndexedDB 저장)</label>
              <div className="flex items-center gap-3">
                {tbCoverPreview && (
                  <img src={tbCoverPreview} alt="preview" className="w-12 h-16 object-cover rounded-lg border border-slate-200" />
                )}
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs text-slate-700 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>이미지 선택</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        const dataUrl = await resizeImageToDataUrl(file);
                        setTbCoverPreview(dataUrl);
                      } catch {}
                    }}
                  />
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddTb(false)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs"
              >
                취소
              </button>
              <button
                type="submit"
                className="px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
              >
                등록
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 10. TEXTBOOK DETAIL VIEW
// ============================================================================
function TextbookDetailView({
  textbook,
  subject,
  course,
  coverUrl,
  onBack,
  onUpdateTextbook,
  onDeleteTextbook,
  onSaveCover,
  onRemoveCover,
  onSendToTodayTask,
}) {
  const [activeStage, setActiveStage] = useState('solve');
  const [newItemTitle, setNewItemTitle] = useState('');
  const [bulkPrefix, setBulkPrefix] = useState('');
  const [bulkStart, setBulkStart] = useState('1');
  const [bulkEnd, setBulkEnd] = useState('20');
  const [bulkAllStages, setBulkAllStages] = useState(true);

  const [rangeStart, setRangeStart] = useState('');
  const [rangeEnd, setRangeEnd] = useState('');
  const [rangeDate, setRangeDate] = useState(getKstToday());
  const [rangeMemo, setRangeMemo] = useState('');
  const [toastMsg, setToastMsg] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const roleStages = getTextbookRoleStages(textbook.role);
  const currentStageKey = roleStages.includes(activeStage) ? activeStage : 'solve';
  const stageStats = evaluateTextbookAllStages(textbook);
  const curStageData = textbook.stages?.[currentStageKey] || { checklist: [], rangeLogs: [] };
  const curEval = stageStats[currentStageKey];

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 2500);
  };

  const updateStageData = (stageKey, updater) => {
    const prevStages = textbook.stages || createEmptyStages();
    const nextStage = updater(prevStages[stageKey] || { checklist: [], rangeLogs: [] });
    const nextStages = { ...prevStages, [stageKey]: nextStage };
    onUpdateTextbook(textbook.id, { stages: nextStages });
  };

  const handleAddChecklistItem = (e) => {
    e.preventDefault();
    if (!newItemTitle.trim()) return;
    const title = newItemTitle.trim();
    updateStageData(currentStageKey, (st) => ({
      ...st,
      checklist: [...st.checklist, { id: uid('chk'), title, completed: false, completedAt: '' }],
    }));
    setNewItemTitle('');
  };

  const handleBulkGenerate = (e) => {
    e.preventDefault();
    const s = Math.max(1, parseInt(bulkStart, 10) || 1);
    const en = Math.min(s + 199, Math.max(s, parseInt(bulkEnd, 10) || s));
    const unitLabel = bulkPrefix.trim() || textbook.unitType || '강';
    const makeItems = () =>
      Array.from({ length: en - s + 1 }, (_, i) => ({
        id: uid('chk'),
        title: `${s + i}${unitLabel}`,
        completed: false,
        completedAt: '',
      }));

    if (bulkAllStages) {
      const prevStages = textbook.stages || createEmptyStages();
      const nextStages = { ...prevStages };
      for (const sk of roleStages) {
        const existing = nextStages[sk] || { checklist: [], rangeLogs: [] };
        nextStages[sk] = { ...existing, checklist: [...existing.checklist, ...makeItems()] };
      }
      onUpdateTextbook(textbook.id, { stages: nextStages });
      showToast(`모든 단계(${roleStages.map((k) => STAGE_META[k].label).join('·')})에 ${en - s + 1}개 항목을 생성했습니다.`);
    } else {
      updateStageData(currentStageKey, (st) => ({
        ...st,
        checklist: [...st.checklist, ...makeItems()],
      }));
      showToast(`${STAGE_META[currentStageKey].label} 단계에 ${en - s + 1}개 항목을 생성했습니다.`);
    }
  };

  const handleCopySolveChecklist = () => {
    const solveItems = textbook.stages?.solve?.checklist || [];
    if (solveItems.length === 0) return;
    const copied = solveItems.map((it) => ({
      id: uid('chk'),
      title: it.title,
      completed: false,
      completedAt: '',
    }));
    updateStageData(currentStageKey, (st) => ({ ...st, checklist: copied }));
    showToast(`풀기 목차 ${copied.length}개를 가져왔습니다.`);
  };

  const handleAddRangeLog = (e) => {
    e.preventDefault();
    const a = parseInt(rangeStart, 10);
    const b = parseInt(rangeEnd, 10);
    if (!Number.isFinite(a) || !Number.isFinite(b) || a < 1 || b < 1) return;
    const start = Math.min(a, b);
    const end = Math.max(a, b);
    updateStageData(currentStageKey, (st) => ({
      ...st,
      rangeLogs: [
        { id: uid('rl'), start, end, date: rangeDate || getKstToday(), memo: rangeMemo.trim() },
        ...st.rangeLogs,
      ],
    }));
    setRangeStart('');
    setRangeEnd('');
    setRangeMemo('');
  };

  const solveChecklistCount = textbook.stages?.solve?.checklist?.length || 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>강좌 관리로 돌아가기</span>
        </button>

        {!confirmDelete ? (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs text-rose-600 hover:bg-rose-50"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>교재 삭제</span>
          </button>
        ) : (
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-rose-600 font-medium">정말 삭제할까요?</span>
            <button
              type="button"
              onClick={() => onDeleteTextbook(textbook.id)}
              className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-medium"
            >
              삭제
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs"
            >
              취소
            </button>
          </div>
        )}
      </div>

      {toastMsg && (
        <div className="rounded-xl bg-blue-50 border border-blue-200 px-3.5 py-2 text-xs text-blue-700 font-medium">
          {toastMsg}
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 flex flex-col sm:flex-row gap-5">
        <div className="w-32 shrink-0 space-y-2 mx-auto sm:mx-0">
          <div className="aspect-[3/4] rounded-xl bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center">
            {coverUrl ? (
              <img src={coverUrl} alt={textbook.title} className="w-full h-full object-cover" />
            ) : (
              <BookOpen className="w-8 h-8 text-slate-400" />
            )}
          </div>
          <div className="flex items-center gap-1">
            <label className="flex-1 text-center py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-medium text-slate-700 cursor-pointer">
              {coverUrl ? '변경' : '표지 등록'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    const dataUrl = await resizeImageToDataUrl(file);
                    onSaveCover(textbook.id, dataUrl);
                  } catch {}
                }}
              />
            </label>
            {coverUrl && (
              <button
                type="button"
                onClick={() => onRemoveCover(textbook.id)}
                className="px-2 py-1.5 rounded-lg border border-slate-200 text-[11px] text-rose-600 hover:bg-rose-50"
              >
                삭제
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {subject && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-[11px] font-medium text-slate-700">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: subject.color }} />
                {subject.name}
              </span>
            )}
            {course && <span className="text-xs text-slate-500">{course.title}</span>}
          </div>

          <input
            type="text"
            value={textbook.title}
            onChange={(e) => onUpdateTextbook(textbook.id, { title: e.target.value })}
            className="w-full text-base font-bold text-slate-900 border-b border-transparent hover:border-slate-200 focus:border-blue-500 focus:outline-none pb-1"
          />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">교재 구분</label>
              <div className="flex rounded-lg border border-slate-200 overflow-hidden">
                <button
                  type="button"
                  onClick={() => onUpdateTextbook(textbook.id, { role: 'main' })}
                  className={`flex-1 py-1.5 text-[11px] font-medium ${
                    textbook.role !== 'sub'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  본교재
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateTextbook(textbook.id, { role: 'sub' });
                    if (activeStage === 'preview') setActiveStage('solve');
                  }}
                  className={`flex-1 py-1.5 text-[11px] font-medium ${
                    textbook.role === 'sub'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  부교재
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-slate-500 mb-1">단위 / 총 분량</label>
              <div className="flex gap-1">
                <select
                  value={textbook.unitType}
                  onChange={(e) => onUpdateTextbook(textbook.id, { unitType: e.target.value })}
                  className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                >
                  {UNIT_TYPES.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="1"
                  value={textbook.totalAmount}
                  onChange={(e) =>
                    onUpdateTextbook(textbook.id, { totalAmount: Math.max(1, Number(e.target.value) || 1) })
                  }
                  className="w-full px-2 py-1.5 rounded-lg border border-slate-200 font-mono text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-slate-500 mb-1">목표 완료일</label>
              <input
                type="date"
                value={textbook.targetDate || ''}
                onChange={(e) => onUpdateTextbook(textbook.id, { targetDate: e.target.value })}
                className="w-full px-2 py-1.5 rounded-lg border border-slate-200 font-mono text-xs"
              />
            </div>

            {textbook.subjectId === 'sub_math' && (
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">수학 세부 과목</label>
                <select
                  value={textbook.mathSubSubject || '대수'}
                  onChange={(e) => onUpdateTextbook(textbook.id, { mathSubSubject: e.target.value })}
                  className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                >
                  {MATH_SUB_SUBJECTS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div>
            <label className="block text-[11px] text-slate-500 mb-1">메모</label>
            <input
              type="text"
              placeholder="학습 전략, 오답 주의사항 등"
              value={textbook.memo || ''}
              onChange={(e) => onUpdateTextbook(textbook.id, { memo: e.target.value })}
              className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs"
            />
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-1.5">
            {roleStages.map((sk) => {
              const active = currentStageKey === sk;
              const pct = Math.round(stageStats[sk].pct);
              return (
                <button
                  key={sk}
                  type="button"
                  onClick={() => setActiveStage(sk)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-blue-50 text-blue-700 border border-blue-500'
                      : 'bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {STAGE_META[sk].label} <span className="font-mono ml-1">({pct}%)</span>
                </button>
              );
            })}
          </div>
          <div className="text-xs text-slate-500 font-mono">
            {curEval.completedAmount} / {curEval.totalAmount}
            {curEval.mode === 'checklist' ? '항목' : textbook.unitType}
            {curEval.reviewCount > 0 && (
              <span className="ml-2 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-sans font-medium">
                복습 {curEval.reviewCount}회
              </span>
            )}
          </div>
        </div>

        <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full rounded-full transition-all"
            style={{
              width: `${Math.round(curEval.pct)}%`,
              backgroundColor: STAGE_META[currentStageKey].color,
            }}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-1">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-900">
                {STAGE_META[currentStageKey].label} 목차 / 체크리스트 ({curStageData.checklist.length})
              </h3>
              {currentStageKey !== 'solve' && curStageData.checklist.length === 0 && solveChecklistCount > 0 && (
                <button
                  type="button"
                  onClick={handleCopySolveChecklist}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 text-[11px] font-medium hover:bg-blue-100"
                >
                  <Copy className="w-3 h-3" />
                  <span>풀기 목차 가져오기</span>
                </button>
              )}
            </div>

            <form onSubmit={handleAddChecklistItem} className="flex gap-1.5">
              <input
                type="text"
                placeholder="개별 항목 추가 (예: 1강 극한)"
                value={newItemTitle}
                onChange={(e) => setNewItemTitle(e.target.value)}
                className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
              >
                추가
              </button>
            </form>

            <form onSubmit={handleBulkGenerate} className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2">
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <input
                  type="number"
                  min="1"
                  value={bulkStart}
                  onChange={(e) => setBulkStart(e.target.value)}
                  className="w-16 px-2 py-1 rounded-lg border border-slate-200 bg-white font-mono"
                />
                <span className="text-slate-400">~</span>
                <input
                  type="number"
                  min="1"
                  value={bulkEnd}
                  onChange={(e) => setBulkEnd(e.target.value)}
                  className="w-16 px-2 py-1 rounded-lg border border-slate-200 bg-white font-mono"
                />
                <input
                  type="text"
                  placeholder={textbook.unitType}
                  value={bulkPrefix}
                  onChange={(e) => setBulkPrefix(e.target.value)}
                  className="w-20 px-2 py-1 rounded-lg border border-slate-200 bg-white"
                />
                <button
                  type="submit"
                  className="ml-auto px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-slate-700 font-medium hover:bg-slate-100"
                >
                  일괄 생성
                </button>
              </div>
              <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={bulkAllStages}
                  onChange={(e) => setBulkAllStages(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>모든 단계에 목차 함께 생성 (완료 체크는 단계별 독립)</span>
              </label>
            </form>

            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl">
              {curStageData.checklist.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-400">
                  등록된 목차가 없습니다. 목차를 추가하거나 오른쪽에서 구간을 기록하세요.
                </div>
              ) : (
                curStageData.checklist.map((item) => (
                  <div key={item.id} className="px-3 py-2 flex items-center justify-between gap-2 hover:bg-slate-50">
                    <label className="flex items-center gap-2 min-w-0 flex-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.completed}
                        onChange={() => {
                          const today = getKstToday();
                          updateStageData(currentStageKey, (st) => ({
                            ...st,
                            checklist: st.checklist.map((c) =>
                              c.id === item.id
                                ? { ...c, completed: !c.completed, completedAt: !c.completed ? today : '' }
                                : c
                            ),
                          }));
                        }}
                        className="rounded border-slate-300"
                      />
                      <span
                        className={`text-xs truncate ${
                          item.completed ? 'line-through text-slate-400' : 'text-slate-800'
                        }`}
                      >
                        {item.title}
                      </span>
                    </label>
                    <div className="flex items-center gap-1 shrink-0">
                      {item.completedAt && (
                        <span className="text-[10px] font-mono text-slate-400">{item.completedAt.slice(5)}</span>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          onSendToTodayTask({
                            subjectId: textbook.subjectId,
                            courseId: textbook.courseId,
                            textbookId: textbook.id,
                            studyType: STAGE_META[currentStageKey].studyType,
                            title: `[${STAGE_META[currentStageKey].label}] ${textbook.title} - ${item.title}`,
                          });
                          showToast('오늘의 할 일에 추가되었습니다.');
                        }}
                        className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 text-[10.5px] font-medium hover:bg-blue-100"
                      >
                        + 오늘 할 일
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateStageData(currentStageKey, (st) => ({
                            ...st,
                            checklist: st.checklist.filter((c) => c.id !== item.id),
                          }))
                        }
                        className="p-1 text-slate-400 hover:text-rose-600"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-slate-900">
              {STAGE_META[currentStageKey].label} 구간 기록 ({textbook.unitType} 기준 · 비중복 자동 병합)
            </h3>

            <form onSubmit={handleAddRangeLog} className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2">
              <div className="grid grid-cols-3 gap-2 text-xs">
                <input
                  type="number"
                  min="1"
                  placeholder={`시작 ${textbook.unitType}`}
                  value={rangeStart}
                  onChange={(e) => setRangeStart(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-mono"
                />
                <input
                  type="number"
                  min="1"
                  placeholder={`끝 ${textbook.unitType}`}
                  value={rangeEnd}
                  onChange={(e) => setRangeEnd(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-mono"
                />
                <input
                  type="date"
                  value={rangeDate}
                  onChange={(e) => setRangeDate(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-mono"
                />
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  placeholder="메모 (선택)"
                  value={rangeMemo}
                  onChange={(e) => setRangeMemo(e.target.value)}
                  className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                />
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
                >
                  구간 기록
                </button>
              </div>
            </form>

            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl">
              {curStageData.rangeLogs.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-400">아직 기록된 학습 구간이 없습니다.</div>
              ) : (
                curStageData.rangeLogs.map((lg) => (
                  <div key={lg.id} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <span className="font-mono font-semibold text-slate-800">
                        {lg.start} ~ {lg.end} {textbook.unitType}
                      </span>
                      <span className="ml-2 font-mono text-[11px] text-slate-400">{lg.date}</span>
                      {lg.memo && <span className="ml-2 text-slate-500">{lg.memo}</span>}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        updateStageData(currentStageKey, (st) => ({
                          ...st,
                          rangeLogs: st.rangeLogs.filter((r) => r.id !== lg.id),
                        }))
                      }
                      className="p-1 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

// ============================================================================
// 11. MENU 2: YEARLY ROADMAP VIEW (STEP 6-1A/B + STEP 6-2 PREDICTION)
// ============================================================================
function YearlyRoadmapView({
  state,
  coverMap,
  onUpdateTextbook,
  onAddEvent,
  onUpdateEvent,
  onDeleteEvent,
  onOpenCourseInManager,
  onOpenTextbook,
}) {
  const today = getKstToday();
  const [cycleMode, setCycleMode] = useState('exam');
  const [showCourses, setShowCourses] = useState(true);
  const [showDeadlines, setShowDeadlines] = useState(true);
  const [showExams, setShowExams] = useState(true);
  const [showPrediction, setShowPrediction] = useState(true);

  const [selectedItem, setSelectedItem] = useState(null);
  const [showAddEvent, setShowAddEvent] = useState(false);
  const [eventForm, setEventForm] = useState({ date: today, title: '', type: 'exam', memo: '' });

  const months = useMemo(
    () => (cycleMode === 'exam' ? [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]),
    [cycleMode]
  );

  const monthToPosPct = useCallback(
    (m, dayRatio = 0) => {
      const idx = months.indexOf(m);
      if (idx === -1) return 0;
      return ((idx + dayRatio) / 12) * 100;
    },
    [months]
  );

  const dateToPosPct = useCallback(
    (dateStr) => {
      if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
      const [, m, d] = dateStr.split('-').map(Number);
      return monthToPosPct(m, Math.min(0.95, (d - 1) / 31));
    },
    [monthToPosPct]
  );

  const todayPosPct = dateToPosPct(today);

  const predictionSummary = useMemo(() => {
    const items = state.textbooks.map((tb) => ({
      tb,
      pred: predictTextbookProgress(tb, today),
    }));
    return {
      completed: items.filter((x) => x.pred.status === 'completed'),
      ontrack: items.filter((x) => x.pred.status === 'ahead' || x.pred.status === 'ontrack'),
      delayed: items.filter((x) => x.pred.status === 'delayed'),
      insufficient: items.filter((x) => x.pred.status === 'insufficient'),
    };
  }, [state.textbooks, today]);

  const statusDotColor = (status) => {
    if (status === 'completed') return '#059669';
    if (status === 'delayed') return '#E11D48';
    if (status === 'ahead' || status === 'ontrack') return '#2563EB';
    return '#94A3B8';
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-bold text-slate-900">연간 로드맵</h1>
        <button
          type="button"
          onClick={() => {
            setEventForm({ date: today, title: '', type: 'exam', memo: '' });
            setShowAddEvent(true);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>시험 · 일정 추가</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-xl p-2.5">
        <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg">
          <button
            type="button"
            onClick={() => setCycleMode('exam')}
            className={`px-2.5 py-1 rounded-md text-xs font-medium ${
              cycleMode === 'exam' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
            }`}
          >
            수험 사이클 (12~11월)
          </button>
          <button
            type="button"
            onClick={() => setCycleMode('calendar')}
            className={`px-2.5 py-1 rounded-md text-xs font-medium ${
              cycleMode === 'calendar' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
            }`}
          >
            달력 기준 (1~12월)
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {[
            { label: '강좌', active: showCourses, toggle: () => setShowCourses((v) => !v) },
            { label: '교재 마감일', active: showDeadlines, toggle: () => setShowDeadlines((v) => !v) },
            { label: '시험 일정', active: showExams, toggle: () => setShowExams((v) => !v) },
            { label: '진도 예측', active: showPrediction, toggle: () => setShowPrediction((v) => !v) },
          ].map((f) => (
            <button
              key={f.label}
              type="button"
              onClick={f.toggle}
              className={`px-2.5 py-1 rounded-lg border font-medium transition-colors ${
                f.active
                  ? 'border-blue-500 bg-blue-50 text-blue-700'
                  : 'border-slate-200 bg-white text-slate-500'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {showPrediction && (
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-semibold text-slate-800 inline-flex items-center gap-1">
              <Target className="w-3.5 h-3.5 text-blue-600" />
              진도 예측 요약
            </span>
            <span className="text-emerald-700 font-medium">완료 {predictionSummary.completed.length}</span>
            <span className="text-blue-700 font-medium">여유·적정 {predictionSummary.ontrack.length}</span>
            <span className="text-rose-600 font-semibold">지연 예상 {predictionSummary.delayed.length}</span>
            <span className="text-slate-400">기록 부족 {predictionSummary.insufficient.length}</span>
          </div>
          {predictionSummary.delayed.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {predictionSummary.delayed.slice(0, 3).map(({ tb, pred }) => (
                <button
                  key={tb.id}
                  type="button"
                  onClick={() => setSelectedItem({ type: 'textbook', id: tb.id })}
                  className="px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-medium hover:bg-rose-100"
                >
                  {tb.title} ({pred.label})
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white overflow-x-auto">
        <div className="min-w-[760px] p-4 space-y-2 relative">
          {showExams && state.calendarEvents.length > 0 && (
            <div className="flex items-center">
              <div className="w-24 shrink-0 text-[10.5px] text-slate-400 font-medium">시험·일정</div>
              <div className="flex-1 relative h-6">
                {state.calendarEvents.map((ev) => {
                  const pos = dateToPosPct(ev.date);
                  if (pos === null) return null;
                  return (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => setSelectedItem({ type: 'event', id: ev.id })}
                      style={{ left: `${pos}%` }}
                      className="absolute -translate-x-1/2 top-0 px-1.5 py-0.5 rounded bg-rose-50 border border-rose-200 text-[10px] font-medium text-rose-700 whitespace-nowrap hover:bg-rose-100 z-10"
                    >
                      {ev.title}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex items-center border-b border-slate-200 pb-2">
            <div className="w-24 shrink-0 text-xs font-semibold text-slate-500">과목</div>
            <div className="flex-1 grid grid-cols-12 text-center text-[11px] font-mono text-slate-500">
              {months.map((m) => (
                <div key={m}>{m}월</div>
              ))}
            </div>
          </div>

          <div className="relative divide-y divide-slate-100">
            {todayPosPct !== null && (
              <div
                style={{ left: `calc(6rem + (100% - 6rem) * ${todayPosPct / 100})` }}
                className="absolute top-0 bottom-0 w-px bg-blue-500 z-10 pointer-events-none"
              />
            )}

            {showExams &&
              state.calendarEvents.map((ev) => {
                const pos = dateToPosPct(ev.date);
                if (pos === null) return null;
                return (
                  <div
                    key={`line_${ev.id}`}
                    style={{ left: `calc(6rem + (100% - 6rem) * ${pos / 100})` }}
                    className="absolute top-0 bottom-0 border-l border-dashed border-rose-300 pointer-events-none"
                  />
                );
              })}

            {state.subjects.map((sub) => {
              const subCourses = state.courses.filter((c) => c.subjectId === sub.id);
              const subTextbooks = state.textbooks.filter((tb) => tb.subjectId === sub.id && tb.targetDate);
              return (
                <div key={sub.id} className="flex items-center py-3 min-h-[56px]">
                  <div className="w-24 shrink-0 flex items-center gap-1.5 pr-2">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: sub.color }} />
                    <span className="text-xs font-semibold text-slate-800 truncate">{sub.name}</span>
                  </div>

                  <div className="flex-1 relative min-h-[36px]">
                    {showCourses &&
                      subCourses.map((crs) => {
                        const startIdx = months.indexOf(crs.startMonth || 1);
                        const endIdx = months.indexOf(crs.endMonth || 12);
                        const leftIdx = startIdx >= 0 ? startIdx : 0;
                        const span = endIdx >= leftIdx ? endIdx - leftIdx + 1 : 1;
                        const leftPct = (leftIdx / 12) * 100;
                        const widthPct = Math.max(8, (span / 12) * 100);
                        const cp = predictCourseProgress(crs, state.textbooks, today);
                        const isParallel = crs.row === 'parallel';

                        return (
                          <button
                            key={crs.id}
                            type="button"
                            onClick={() => setSelectedItem({ type: 'course', id: crs.id })}
                            style={{
                              left: `${leftPct}%`,
                              width: `calc(${widthPct}% - 4px)`,
                              top: isParallel ? '22px' : '0px',
                            }}
                            className="absolute h-5 rounded-md border border-slate-200 bg-slate-50 hover:border-blue-400 hover:bg-blue-50/60 px-1.5 flex items-center justify-between gap-1 text-[10px] text-slate-700 overflow-hidden"
                            title={`${crs.title} (${Math.round(cp.avgPct)}%)`}
                          >
                            <span className="truncate font-medium">{crs.title}</span>
                            <span className="flex items-center gap-1 shrink-0 font-mono text-[9.5px] text-slate-500">
                              {cp.totalCount > 0 && <span>{Math.round(cp.avgPct)}%</span>}
                              {showPrediction && cp.totalCount > 0 && (
                                <span
                                  className="w-1.5 h-1.5 rounded-full"
                                  style={{ backgroundColor: statusDotColor(cp.status) }}
                                />
                              )}
                            </span>
                          </button>
                        );
                      })}

                    {showDeadlines &&
                      subTextbooks.map((tb) => {
                        const tPos = dateToPosPct(tb.targetDate);
                        if (tPos === null) return null;
                        const pred = predictTextbookProgress(tb, today);
                        const pPos = showPrediction && pred.predictedDate ? dateToPosPct(pred.predictedDate) : null;

                        return (
                          <React.Fragment key={tb.id}>
                            {pPos !== null && (
                              <>
                                <div
                                  style={{
                                    left: `${Math.min(tPos, pPos)}%`,
                                    width: `${Math.abs(pPos - tPos)}%`,
                                  }}
                                  className="absolute bottom-0.5 border-t border-dashed border-slate-400 pointer-events-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => setSelectedItem({ type: 'textbook', id: tb.id })}
                                  style={{ left: `${pPos}%`, borderColor: statusDotColor(pred.status) }}
                                  className="absolute bottom-0 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-white border-2 z-10"
                                  title={`${tb.title} 예상 완료: ${pred.predictedDate}`}
                                />
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => setSelectedItem({ type: 'textbook', id: tb.id })}
                              style={{ left: `${tPos}%`, backgroundColor: sub.color }}
                              className="absolute bottom-0 -translate-x-1/2 w-2.5 h-2.5 rotate-45 z-20 hover:scale-125 transition-transform"
                              title={`${tb.title} 목표일: ${tb.targetDate}`}
                            />
                          </React.Fragment>
                        );
                      })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {selectedItem && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
          {selectedItem.type === 'course' &&
            (() => {
              const crs = state.courses.find((c) => c.id === selectedItem.id);
              if (!crs) return null;
              const inst = state.instructors.find((i) => i.id === crs.instructorId);
              const linkedTbs = state.textbooks.filter((tb) => tb.courseId === crs.id);
              return (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">{crs.title}</h3>
                      <div className="text-xs text-slate-500">
                        {inst?.name} {crs.periodLabel ? `· ${crs.periodLabel}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenCourseInManager(crs)}
                        className="px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 text-xs font-medium hover:bg-blue-100"
                      >
                        강좌 관리에서 열기
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedItem(null)}
                        className="p-1 text-slate-400 hover:text-slate-700"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {linkedTbs.length === 0 ? (
                    <div className="text-xs text-slate-400 py-2">이 강좌에 연결된 교재가 없습니다.</div>
                  ) : (
                    <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
                      {linkedTbs.map((tb) => {
                        const roleInfo = TEXTBOOK_ROLES[tb.role === 'sub' ? 'sub' : 'main'];
                        const st = evaluateTextbookAllStages(tb);
                        const pred = predictTextbookProgress(tb, today);
                        const cover = tb.coverImageId ? coverMap[tb.coverImageId] : '';
                        return (
                          <div key={tb.id} className="p-3 flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-9 h-12 rounded bg-slate-100 overflow-hidden shrink-0 flex items-center justify-center">
                                {cover ? (
                                  <img src={cover} alt={tb.title} className="w-full h-full object-cover" />
                                ) : (
                                  <BookOpen className="w-4 h-4 text-slate-400" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => onOpenTextbook(tb.id)}
                                    className="text-xs font-semibold text-slate-900 hover:text-blue-600 truncate"
                                  >
                                    {tb.title}
                                  </button>
                                  <span className={`px-1.5 py-0.5 rounded border text-[10px] font-medium ${roleInfo.badgeClass}`}>
                                    {roleInfo.label}
                                  </span>
                                  {tb.subjectId === 'sub_math' && tb.mathSubSubject && (
                                    <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 text-[10px] font-medium">
                                      {tb.mathSubSubject}
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                                  {getTextbookRoleStages(tb.role)
                                    .map((k) => `${STAGE_META[k].label} ${Math.round(st[k].pct)}%`)
                                    .join(' · ')}
                                  {showPrediction && (
                                    <span className="ml-2 font-sans font-medium text-slate-700">
                                      · {pred.label}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 text-xs">
                              <span className="text-[11px] text-slate-500">목표일</span>
                              <input
                                type="date"
                                value={tb.targetDate || ''}
                                onChange={(e) => onUpdateTextbook(tb.id, { targetDate: e.target.value })}
                                className="px-2 py-1 rounded-lg border border-slate-200 font-mono text-xs"
                              />
                              {tb.targetDate && (
                                <button
                                  type="button"
                                  onClick={() => onUpdateTextbook(tb.id, { targetDate: '' })}
                                  className="p-1 text-slate-400 hover:text-rose-600"
                                  title="목표일 해제"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              );
            })()}

          {selectedItem.type === 'textbook' &&
            (() => {
              const tb = state.textbooks.find((t) => t.id === selectedItem.id);
              if (!tb) return null;
              const pred = predictTextbookProgress(tb, today);
              const roleInfo = TEXTBOOK_ROLES[tb.role === 'sub' ? 'sub' : 'main'];
              return (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900">{tb.title}</h3>
                      <span className={`px-1.5 py-0.5 rounded border text-[10px] font-medium ${roleInfo.badgeClass}`}>
                        {roleInfo.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenTextbook(tb.id)}
                        className="px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 text-xs font-medium"
                      >
                        교재 상세 열기
                      </button>
                      <button type="button" onClick={() => setSelectedItem(null)} className="p-1 text-slate-400">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                    <span>
                      풀기 진도: <strong className="font-mono text-slate-900">{Math.round(pred.currentPct)}%</strong>
                    </span>
                    <span>
                      예측 상태: <strong className="text-slate-900">{pred.label}</strong>
                    </span>
                    {pred.predictedDate && (
                      <span>
                        예상 완료일: <strong className="font-mono">{pred.predictedDate}</strong>
                      </span>
                    )}
                    {pred.status === 'delayed' && (
                      <span className="text-rose-600 font-medium">
                        목표 달성 권장 속도: 일 {pred.requiredDailyVelocity.toFixed(1)}
                        {tb.unitType}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <span className="text-xs text-slate-500">목표 완료일 변경:</span>
                    <input
                      type="date"
                      value={tb.targetDate || ''}
                      onChange={(e) => onUpdateTextbook(tb.id, { targetDate: e.target.value })}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 font-mono text-xs"
                    />
                  </div>
                </div>
              );
            })()}

          {selectedItem.type === 'event' &&
            (() => {
              const ev = state.calendarEvents.find((e) => e.id === selectedItem.id);
              if (!ev) return null;
              return (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900">시험 · 일정 편집</h3>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteEvent(ev.id);
                          setSelectedItem(null);
                        }}
                        className="px-2.5 py-1 rounded-lg border border-rose-200 text-rose-600 text-xs hover:bg-rose-50"
                      >
                        삭제
                      </button>
                      <button type="button" onClick={() => setSelectedItem(null)} className="p-1 text-slate-400">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
                    <input
                      type="text"
                      value={ev.title}
                      onChange={(e) => onUpdateEvent(ev.id, { title: e.target.value })}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200"
                    />
                    <input
                      type="date"
                      value={ev.date}
                      onChange={(e) => onUpdateEvent(ev.id, { date: e.target.value })}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono"
                    />
                    <select
                      value={ev.type}
                      onChange={(e) => onUpdateEvent(ev.id, { type: e.target.value })}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                    >
                      {EVENT_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      placeholder="메모"
                      value={ev.memo || ''}
                      onChange={(e) => onUpdateEvent(ev.id, { memo: e.target.value })}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200"
                    />
                  </div>
                </div>
              );
            })()}
        </section>
      )}

      {showAddEvent && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!eventForm.title.trim()) return;
              onAddEvent({
                date: eventForm.date || today,
                title: eventForm.title.trim(),
                type: eventForm.type,
                memo: eventForm.memo.trim(),
              });
              setShowAddEvent(false);
            }}
            className="max-w-sm w-full bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-xl"
          >
            <h3 className="text-sm font-semibold text-slate-900">시험 · 일정 추가</h3>
            <input
              type="text"
              placeholder="일정 제목 (예: 6월 모의평가)"
              value={eventForm.title}
              onChange={(e) => setEventForm((f) => ({ ...f, title: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              autoFocus
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={eventForm.date}
                onChange={(e) => setEventForm((f) => ({ ...f, date: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono"
              />
              <select
                value={eventForm.type}
                onChange={(e) => setEventForm((f) => ({ ...f, type: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
              >
                {EVENT_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <input
              type="text"
              placeholder="메모 (선택)"
              value={eventForm.memo}
              onChange={(e) => setEventForm((f) => ({ ...f, memo: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddEvent(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs"
              >
                취소
              </button>
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium"
              >
                추가
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 12. MENU 3: DASHBOARD VIEW (STEP 5-1 ~ 5-2E, PURE SVG)
// ============================================================================
function DashboardView({ state }) {
  const today = getKstToday();
  const [period, setPeriod] = useState('7d');
  const [customStart, setCustomStart] = useState(addDaysKst(today, -6));
  const [customEnd, setCustomEnd] = useState(today);
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [hoveredType, setHoveredType] = useState(null);
  const [drillCourseId, setDrillCourseId] = useState(null);
  const [drillTbId, setDrillTbId] = useState(null);

  const { startDate, endDate, dateList } = useMemo(() => {
    let s = today;
    let e = today;
    if (period === '7d') s = addDaysKst(today, -6);
    else if (period === '30d') s = addDaysKst(today, -29);
    else if (period === 'month') s = `${today.slice(0, 7)}-01`;
    else if (period === 'custom') {
      s = customStart <= customEnd ? customStart : customEnd;
      e = customStart <= customEnd ? customEnd : customStart;
    }
    const list = [];
    const span = Math.min(60, Math.max(0, diffDaysKst(s, e)));
    for (let i = 0; i <= span; i++) list.push(addDaysKst(s, i));
    return { startDate: s, endDate: e, dateList: list };
  }, [period, today, customStart, customEnd]);

  const periodSessionsAll = useMemo(
    () => state.studySessions.filter((s) => s.date >= startDate && s.date <= endDate),
    [state.studySessions, startDate, endDate]
  );

  const filteredSessions = useMemo(
    () =>
      subjectFilter === 'all'
        ? periodSessionsAll
        : periodSessionsAll.filter((s) => s.subjectId === subjectFilter),
    [periodSessionsAll, subjectFilter]
  );

  const filteredTasks = useMemo(
    () =>
      state.studyTasks.filter(
        (t) =>
          t.date >= startDate &&
          t.date <= endDate &&
          (subjectFilter === 'all' || t.subjectId === subjectFilter)
      ),
    [state.studyTasks, startDate, endDate, subjectFilter]
  );

  const totalSec = filteredSessions.reduce((acc, s) => acc + s.durationSec, 0);
  const avgSec = dateList.length > 0 ? Math.round(totalSec / dateList.length) : 0;
  const completedTasks = filteredTasks.filter((t) => t.completed).length;
  const taskRate = safePct(completedTasks, filteredTasks.length);

  const dailyBars = useMemo(() => {
    const map = {};
    for (const d of dateList) map[d] = 0;
    for (const s of filteredSessions) {
      if (map[s.date] !== undefined) map[s.date] += s.durationSec;
    }
    const arr = dateList.map((d) => ({ date: d, sec: map[d] || 0 }));
    const maxSec = Math.max(3600, ...arr.map((x) => x.sec));
    return { arr, maxSec };
  }, [dateList, filteredSessions]);

  const plannedVsActual = useMemo(() => {
    return state.subjects.map((sub) => {
      const plannedMin = state.studyTasks
        .filter((t) => t.date >= startDate && t.date <= endDate && t.subjectId === sub.id)
        .reduce((a, t) => a + t.plannedMinutes, 0);
      const actualMin = Math.round(
        periodSessionsAll
          .filter((s) => s.subjectId === sub.id)
          .reduce((a, s) => a + s.durationSec, 0) / 60
      );
      return { sub, plannedMin, actualMin };
    });
  }, [state.subjects, state.studyTasks, periodSessionsAll, startDate, endDate]);

  const subjectProp = useMemo(() => {
    const totalAll = periodSessionsAll.reduce((a, s) => a + s.durationSec, 0);
    const rows = state.subjects
      .map((sub) => {
        const list = periodSessionsAll.filter((s) => s.subjectId === sub.id);
        const sec = list.reduce((a, s) => a + s.durationSec, 0);
        return { sub, sec, pct: safePct(sec, totalAll), count: list.length };
      })
      .sort((a, b) => b.sec - a.sec);
    return { totalAll, rows };
  }, [state.subjects, periodSessionsAll]);

  const typeProp = useMemo(() => {
    const map = {};
    for (const s of filteredSessions) {
      const key = s.studyType ? s.studyType : '유형 미지정 (자유 학습)';
      map[key] = (map[key] || 0) + s.durationSec;
    }
    const palette = ['#2563EB', '#059669', '#7C3AED', '#D97706', '#E11D48', '#0891B2', '#64748B'];
    return Object.entries(map)
      .map(([label, sec], idx) => ({
        label,
        sec,
        pct: safePct(sec, totalSec),
        color: label.startsWith('유형 미지정') ? '#94A3B8' : palette[idx % palette.length],
      }))
      .sort((a, b) => b.sec - a.sec);
  }, [filteredSessions, totalSec]);

  const prevBoundary = addDaysKst(startDate, -1);
  const tbChanges = useMemo(() => {
    return state.textbooks
      .filter((tb) => subjectFilter === 'all' || tb.subjectId === subjectFilter)
      .map((tb) => {
        const before = evaluateTextbookProgress(tb, prevBoundary);
        const after = evaluateTextbookProgress(tb, endDate);
        return {
          tb,
          beforePct: before.pct,
          afterPct: after.pct,
          deltaPct: Math.max(0, after.pct - before.pct),
          reviewCount: after.reviewCount,
        };
      });
  }, [state.textbooks, subjectFilter, prevBoundary, endDate]);

  const courseChanges = useMemo(() => {
    return state.courses
      .filter((c) => subjectFilter === 'all' || c.subjectId === subjectFilter)
      .map((c) => {
        const linked = state.textbooks.filter((tb) => tb.courseId === c.id);
        if (linked.length === 0) return null;
        const beforePct =
          linked.reduce((a, tb) => a + evaluateTextbookProgress(tb, prevBoundary).pct, 0) / linked.length;
        const afterPct =
          linked.reduce((a, tb) => a + evaluateTextbookProgress(tb, endDate).pct, 0) / linked.length;
        return { course: c, beforePct, afterPct, deltaPct: Math.max(0, afterPct - beforePct) };
      })
      .filter(Boolean);
  }, [state.courses, state.textbooks, subjectFilter, prevBoundary, endDate]);

  const renderTrendSvg = (points) => {
    if (points.length < 2) return null;
    const w = 260;
    const h = 54;
    const path = points
      .map((p, idx) => {
        const x = (idx / (points.length - 1)) * (w - 12) + 6;
        const y = h - 6 - (Math.min(100, Math.max(0, p)) / 100) * (h - 12);
        return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
    return (
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-14">
        <path d={path} fill="none" stroke="#2563EB" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  };

  const courseTrendPoints = useMemo(() => {
    const sampleDates =
      dateList.length > 10
        ? dateList.filter((_, i) => i % Math.ceil(dateList.length / 10) === 0 || i === dateList.length - 1)
        : dateList;
    const targetTbs = drillCourseId
      ? state.textbooks.filter((tb) => tb.courseId === drillCourseId)
      : state.textbooks.filter((tb) => subjectFilter === 'all' || tb.subjectId === subjectFilter);
    if (targetTbs.length === 0) return [];
    return sampleDates.map(
      (d) => targetTbs.reduce((a, tb) => a + evaluateTextbookProgress(tb, d).pct, 0) / targetTbs.length
    );
  }, [dateList, state.textbooks, drillCourseId, subjectFilter]);

  const tbTrendPoints = useMemo(() => {
    const sampleDates =
      dateList.length > 10
        ? dateList.filter((_, i) => i % Math.ceil(dateList.length / 10) === 0 || i === dateList.length - 1)
        : dateList;
    const targetTbs = drillTbId
      ? state.textbooks.filter((tb) => tb.id === drillTbId)
      : state.textbooks.filter((tb) => subjectFilter === 'all' || tb.subjectId === subjectFilter);
    if (targetTbs.length === 0) return [];
    return sampleDates.map(
      (d) => targetTbs.reduce((a, tb) => a + evaluateTextbookProgress(tb, d).pct, 0) / targetTbs.length
    );
  }, [dateList, state.textbooks, drillTbId, subjectFilter]);

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold text-slate-900">학습 대시보드</h1>

      <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { k: 'today', l: '오늘' },
            { k: '7d', l: '최근 7일' },
            { k: '30d', l: '최근 30일' },
            { k: 'month', l: '이번 달' },
            { k: 'custom', l: '사용자 지정' },
          ].map((p) => (
            <button
              key={p.k}
              type="button"
              onClick={() => setPeriod(p.k)}
              className={`px-3 py-1 rounded-lg text-xs font-medium border ${
                period === p.k
                  ? 'border-blue-500 bg-blue-50 text-blue-700'
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              {p.l}
            </button>
          ))}
          {period === 'custom' && (
            <div className="flex items-center gap-1.5 text-xs ml-1">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="px-2 py-1 rounded-lg border border-slate-200 font-mono"
              />
              <span>~</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="px-2 py-1 rounded-lg border border-slate-200 font-mono"
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSubjectFilter('all')}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium border ${
              subjectFilter === 'all'
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-200 bg-white text-slate-600'
            }`}
          >
            전체
          </button>
          {state.subjects.map((sub) => (
            <button
              key={sub.id}
              type="button"
              onClick={() => setSubjectFilter(subjectFilter === sub.id ? 'all' : sub.id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border ${
                subjectFilter === sub.id
                  ? 'border-blue-500 bg-blue-50 text-blue-700'
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: sub.color }} />
              {sub.name}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] text-slate-500">기간 총 공부 시간</div>
          <div className="text-lg font-bold text-slate-900 mt-1">{formatDurationShort(totalSec)}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] text-slate-500">일 평균 공부 시간</div>
          <div className="text-lg font-bold text-slate-900 mt-1">{formatDurationShort(avgSec)}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] text-slate-500">할 일 완료율</div>
          <div className="text-lg font-bold text-slate-900 mt-1 font-mono">
            {filteredTasks.length > 0 ? `${Math.round(taskRate)}%` : '0%'}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] text-slate-500">집중 세션 수</div>
          <div className="text-lg font-bold text-slate-900 mt-1 font-mono">{filteredSessions.length}회</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
          <h2 className="text-xs font-semibold text-slate-900">일별 공부 시간</h2>
          {totalSec === 0 ? (
            <div className="h-40 flex items-center justify-center text-xs text-slate-400">
              선택한 기간에 공부 기록이 없습니다.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <svg viewBox="0 0 420 150" className="w-full h-40">
                {dailyBars.arr.map((item, idx) => {
                  const barW = Math.max(6, Math.min(28, 360 / Math.max(1, dailyBars.arr.length) - 4));
                  const step = 400 / Math.max(1, dailyBars.arr.length);
                  const x = 10 + idx * step + (step - barW) / 2;
                  const h = (item.sec / dailyBars.maxSec) * 110;
                  const y = 125 - h;
                  return (
                    <g key={item.date}>
                      <rect x={x} y={y} width={barW} height={Math.max(2, h)} rx="3" fill="#2563EB" opacity="0.85">
                        <title>{`${item.date}: ${formatDurationShort(item.sec)}`}</title>
                      </rect>
                      {(dailyBars.arr.length <= 10 || idx % Math.ceil(dailyBars.arr.length / 7) === 0) && (
                        <text x={x + barW / 2} y="142" textAnchor="middle" fontSize="9" fill="#64748B">
                          {item.date.slice(5)}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
          <h2 className="text-xs font-semibold text-slate-900">과목별 계획 vs 실제 공부 시간</h2>
          <div className="space-y-2.5">
            {plannedVsActual.map(({ sub, plannedMin, actualMin }) => {
              const maxM = Math.max(60, plannedMin, actualMin);
              return (
                <div key={sub.id} className="space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="font-medium text-slate-700">{sub.name}</span>
                    <span className="font-mono text-[11px] text-slate-500">
                      계획 {formatMinShort(plannedMin)} / 실제 {formatMinShort(actualMin)}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full bg-slate-300 rounded-full" style={{ width: `${safePct(plannedMin, maxM)}%` }} />
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${safePct(actualMin, maxM)}%`, backgroundColor: sub.color }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
          <h2 className="text-xs font-semibold text-slate-900">과목별 공부 시간 & 비중</h2>
          {subjectProp.totalAll === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">기록된 공부 시간이 없습니다.</div>
          ) : (
            <>
              <div className="h-3 w-full rounded-full overflow-hidden flex bg-slate-100">
                {subjectProp.rows.map((r) => (
                  <div
                    key={r.sub.id}
                    style={{ width: `${r.pct}%`, backgroundColor: r.sub.color }}
                    title={`${r.sub.name}: ${formatDurationShort(r.sec)} (${Math.round(r.pct)}%)`}
                  />
                ))}
              </div>
              <div className="space-y-1.5">
                {subjectProp.rows.map((r) => (
                  <button
                    key={r.sub.id}
                    type="button"
                    onClick={() => setSubjectFilter(subjectFilter === r.sub.id ? 'all' : r.sub.id)}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs hover:bg-slate-50 ${
                      subjectFilter === r.sub.id ? 'bg-blue-50/70' : ''
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 font-medium text-slate-800">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: r.sub.color }} />
                      {r.sub.name}
                    </span>
                    <span className="font-mono text-[11px] text-slate-600">
                      {formatDurationShort(r.sec)} · {Math.round(r.pct)}% ({r.count}회)
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
          <h2 className="text-xs font-semibold text-slate-900">학습 유형별 시간 비중</h2>
          {totalSec === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">기록된 공부 시간이 없습니다.</div>
          ) : (
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="relative w-36 h-36 shrink-0">
                <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                  {(() => {
                    let offset = 0;
                    const r = 44;
                    const circ = 2 * Math.PI * r;
                    return typeProp.map((item) => {
                      const dash = (item.pct / 100) * circ;
                      const el = (
                        <circle
                          key={item.label}
                          cx="60"
                          cy="60"
                          r={r}
                          fill="none"
                          stroke={item.color}
                          strokeWidth={hoveredType === item.label ? '18' : '15'}
                          strokeDasharray={`${dash} ${circ - dash}`}
                          strokeDashoffset={-offset}
                          onMouseEnter={() => setHoveredType(item.label)}
                          onMouseLeave={() => setHoveredType(null)}
                          className="transition-all cursor-pointer"
                        />
                      );
                      offset += dash;
                      return el;
                    });
                  })()}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-2">
                  <span className="text-[10px] text-slate-400 truncate max-w-[84px]">
                    {hoveredType || '총 시간'}
                  </span>
                  <span className="text-xs font-bold text-slate-900">
                    {hoveredType
                      ? formatDurationShort(typeProp.find((t) => t.label === hoveredType)?.sec || 0)
                      : formatDurationShort(totalSec)}
                  </span>
                </div>
              </div>
              <div className="flex-1 w-full space-y-1.5">
                {typeProp.map((item) => (
                  <div
                    key={item.label}
                    onMouseEnter={() => setHoveredType(item.label)}
                    onMouseLeave={() => setHoveredType(null)}
                    className="flex items-center justify-between text-xs px-2 py-1 rounded-lg hover:bg-slate-50"
                  >
                    <span className="inline-flex items-center gap-1.5 text-slate-700 truncate">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                      <span className="truncate">{item.label}</span>
                    </span>
                    <span className="font-mono text-[11px] text-slate-600 shrink-0 ml-2">
                      {Math.round(item.pct)}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-slate-900">강좌별 진도 변화</h2>
            {drillCourseId && (
              <button
                type="button"
                onClick={() => setDrillCourseId(null)}
                className="text-[11px] text-blue-600 hover:underline"
              >
                전체 보기
              </button>
            )}
          </div>
          {courseChanges.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400">교재가 연결된 강좌가 없습니다.</div>
          ) : (
            <>
              {renderTrendSvg(courseTrendPoints)}
              <div className="space-y-2">
                {courseChanges.map(({ course, beforePct, deltaPct, afterPct }) => (
                  <button
                    key={course.id}
                    type="button"
                    onClick={() => setDrillCourseId(drillCourseId === course.id ? null : course.id)}
                    className={`w-full text-left p-2 rounded-lg border transition-colors ${
                      drillCourseId === course.id ? 'border-blue-400 bg-blue-50/40' : 'border-slate-100 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-medium text-slate-800 truncate">{course.title}</span>
                      <span className="font-mono text-[11px] text-slate-600">
                        {Math.round(afterPct)}%{' '}
                        {deltaPct > 0 && <span className="text-blue-600">(+{Math.round(deltaPct)}%)</span>}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden flex">
                      <div className="bg-slate-400 h-full" style={{ width: `${beforePct}%` }} />
                      <div className="bg-blue-600 h-full" style={{ width: `${deltaPct}%` }} />
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-slate-900">교재별 진도 변화 (풀기 기준)</h2>
            {drillTbId && (
              <button
                type="button"
                onClick={() => setDrillTbId(null)}
                className="text-[11px] text-blue-600 hover:underline"
              >
                전체 보기
              </button>
            )}
          </div>
          {tbChanges.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400">등록된 교재가 없습니다.</div>
          ) : (
            <>
              {renderTrendSvg(tbTrendPoints)}
              <div className="space-y-2">
                {tbChanges.map(({ tb, beforePct, deltaPct, afterPct, reviewCount }) => (
                  <button
                    key={tb.id}
                    type="button"
                    onClick={() => setDrillTbId(drillTbId === tb.id ? null : tb.id)}
                    className={`w-full text-left p-2 rounded-lg border transition-colors ${
                      drillTbId === tb.id ? 'border-blue-400 bg-blue-50/40' : 'border-slate-100 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex justify-between items-center text-xs mb-1 gap-2">
                      <span className="font-medium text-slate-800 truncate">{tb.title}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {reviewCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-medium">
                            복습 {reviewCount}회
                          </span>
                        )}
                        <span className="font-mono text-[11px] text-slate-600">
                          {Math.round(afterPct)}%
                          {deltaPct > 0 && <span className="text-blue-600"> (+{Math.round(deltaPct)}%)</span>}
                        </span>
                      </div>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden flex">
                      <div className="bg-slate-400 h-full" style={{ width: `${beforePct}%` }} />
                      <div className="bg-blue-600 h-full" style={{ width: `${deltaPct}%` }} />
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

// ============================================================================
// 13. MENU 4: TODAY'S TASKS VIEW
// ============================================================================
function TodayTasksView({
  state,
  activeTimer,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  onStartTaskTimer,
  onToggleTimerPause,
}) {
  const [selectedDate, setSelectedDate] = useState(getKstToday());
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState(state.subjects[0]?.id || 'sub_math');
  const [studyType, setStudyType] = useState('문제풀이');
  const [plannedMinutes, setPlannedMinutes] = useState('60');

  const dayTasks = useMemo(
    () => state.studyTasks.filter((t) => t.date === selectedDate),
    [state.studyTasks, selectedDate]
  );

  const taskSessionSecMap = useMemo(() => {
    const map = {};
    for (const s of state.studySessions) {
      if (s.taskId) map[s.taskId] = (map[s.taskId] || 0) + s.durationSec;
    }
    return map;
  }, [state.studySessions]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddTask({
      date: selectedDate,
      subjectId,
      title: title.trim(),
      studyType,
      plannedMinutes: Math.max(5, Number(plannedMinutes) || 30),
    });
    setTitle('');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-bold text-slate-900">오늘의 할 일</h1>
        <input
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white font-mono text-xs"
        />
      </div>

      <form onSubmit={handleSubmit} className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs">
          <select
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}
            className="sm:col-span-2 px-2.5 py-2 rounded-xl border border-slate-200 bg-white"
          >
            {state.subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <select
            value={studyType}
            onChange={(e) => setStudyType(e.target.value)}
            className="sm:col-span-2 px-2.5 py-2 rounded-xl border border-slate-200 bg-white"
          >
            {STUDY_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="할 일 내용 입력"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="sm:col-span-5 px-3 py-2 rounded-xl border border-slate-200"
          />
          <input
            type="number"
            min="5"
            step="5"
            value={plannedMinutes}
            onChange={(e) => setPlannedMinutes(e.target.value)}
            className="sm:col-span-1 px-2 py-2 rounded-xl border border-slate-200 font-mono text-center"
            title="예상 분"
          />
          <button
            type="submit"
            className="sm:col-span-2 px-3 py-2 rounded-xl bg-blue-600 text-white font-medium hover:bg-blue-700"
          >
            추가
          </button>
        </div>
      </form>

      <div className="rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100">
        {dayTasks.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">
            {selectedDate}에 등록된 할 일이 없습니다.
          </div>
        ) : (
          dayTasks.map((task) => {
            const sub = state.subjects.find((s) => s.id === task.subjectId);
            const isCurrentTimer = activeTimer && activeTimer.taskId === task.id;
            const loggedSec = taskSessionSecMap[task.id] || 0;
            return (
              <div key={task.id} className="p-3.5 flex flex-wrap items-center justify-between gap-2 hover:bg-slate-50/70">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <input
                    type="checkbox"
                    checked={task.completed}
                    onChange={() => onToggleTask(task.id)}
                    className="rounded border-slate-300"
                  />
                  {sub && (
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: sub.color }} />
                  )}
                  <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[10.5px] text-slate-600 shrink-0">
                    {task.studyType}
                  </span>
                  <span
                    className={`text-xs font-medium truncate ${
                      task.completed ? 'line-through text-slate-400' : 'text-slate-900'
                    }`}
                  >
                    {task.title}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0 text-xs">
                  <span className="font-mono text-[11px] text-slate-500">
                    예상 {task.plannedMinutes}분
                    {loggedSec > 0 && ` · 실제 ${formatDurationShort(loggedSec)}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (isCurrentTimer) onToggleTimerPause();
                      else onStartTaskTimer(task);
                    }}
                    className={`p-1.5 rounded-lg border transition-colors ${
                      isCurrentTimer && activeTimer.isRunning
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-blue-50 hover:text-blue-600'
                    }`}
                    title={isCurrentTimer && activeTimer.isRunning ? '일시정지' : '타이머 시작'}
                  >
                    {isCurrentTimer && activeTimer.isRunning ? (
                      <Pause className="w-3.5 h-3.5" />
                    ) : (
                      <Play className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteTask(task.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 14. MENU 5: STUDY TIME VIEW (REAL-TIME TIMER / MANUAL ENTRY 2-TAB)
// ============================================================================
function StudyTimeView({
  state,
  activeTimer,
  elapsedSec,
  onStartTimer,
  onTogglePause,
  onSaveFinish,
  onDiscard,
  onAddManualSession,
}) {
  const today = getKstToday();
  const [tab, setTab] = useState('timer');

  const [tSubjectId, setTSubjectId] = useState(state.subjects[0]?.id || 'sub_math');
  const [tTaskId, setTTaskId] = useState('');
  const [tStudyType, setTStudyType] = useState('');
  const [tTitle, setTTitle] = useState('');

  const [mDate, setMDate] = useState(today);
  const [mSubjectId, setMSubjectId] = useState(state.subjects[0]?.id || 'sub_math');
  const [mTaskId, setMTaskId] = useState('');
  const [mStudyType, setMStudyType] = useState('문제풀이');
  const [mTitle, setMTitle] = useState('');
  const [mMemo, setMMemo] = useState('');
  const [mHours, setMHours] = useState('1');
  const [mMins, setMMins] = useState('0');
  const [savedBanner, setSavedBanner] = useState('');

  const todayTasks = useMemo(
    () => state.studyTasks.filter((t) => t.date === today),
    [state.studyTasks, today]
  );

  const handleManualSubmit = (e) => {
    e.preventDefault();
    const sec = (Math.max(0, Number(mHours) || 0) * 60 + Math.max(0, Number(mMins) || 0)) * 60;
    if (sec <= 0) return;
    onAddManualSession({
      date: mDate || today,
      subjectId: mSubjectId,
      taskId: mTaskId,
      studyType: mStudyType,
      title: mTitle.trim() || '직접 입력 학습',
      durationSec: sec,
      source: 'manual',
      memo: mMemo.trim(),
    });
    setMTitle('');
    setMMemo('');
    setSavedBanner(`${formatDurationShort(sec)} 학습 기록이 저장되었습니다.`);
    setTimeout(() => setSavedBanner(''), 3000);
  };

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold text-slate-900">공부 시간</h1>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex items-center gap-1.5 border-b border-slate-200 pb-3">
          <button
            type="button"
            onClick={() => setTab('timer')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold ${
              tab === 'timer'
                ? 'bg-blue-50 text-blue-700 border border-blue-500'
                : 'bg-slate-50 text-slate-600 border border-slate-200'
            }`}
          >
            실시간 타이머
          </button>
          <button
            type="button"
            onClick={() => setTab('manual')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold ${
              tab === 'manual'
                ? 'bg-blue-50 text-blue-700 border border-blue-500'
                : 'bg-slate-50 text-slate-600 border border-slate-200'
            }`}
          >
            직접 입력
          </button>
        </div>

        {tab === 'timer' ? (
          <div className="space-y-4">
            <div className="text-center py-6 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="font-mono text-4xl sm:text-5xl font-bold text-slate-900 tabular-nums">
                {formatHMS(activeTimer ? elapsedSec : 0)}
              </div>
              {activeTimer ? (
                <div className="space-y-3">
                  <div className="text-xs text-slate-600 font-medium">{activeTimer.title || '집중 학습'}</div>
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={onTogglePause}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50"
                    >
                      {activeTimer.isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                      {activeTimer.isRunning ? '일시정지' : '재개'}
                    </button>
                    <button
                      type="button"
                      onClick={onSaveFinish}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
                    >
                      <Square className="w-3.5 h-3.5" />
                      저장 후 종료
                    </button>
                    <button
                      type="button"
                      onClick={onDiscard}
                      className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-500 hover:text-rose-600"
                    >
                      취소
                    </button>
                  </div>
                </div>
              ) : (
                <div className="max-w-lg mx-auto px-4 space-y-2.5 text-left">
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <select
                      value={tSubjectId}
                      onChange={(e) => setTSubjectId(e.target.value)}
                      className="px-3 py-2 rounded-xl border border-slate-200 bg-white"
                    >
                      {state.subjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={tStudyType}
                      onChange={(e) => setTStudyType(e.target.value)}
                      className="px-3 py-2 rounded-xl border border-slate-200 bg-white"
                    >
                      <option value="">유형 미지정 (자유 학습)</option>
                      {STUDY_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  {todayTasks.length > 0 && (
                    <select
                      value={tTaskId}
                      onChange={(e) => {
                        const id = e.target.value;
                        setTTaskId(id);
                        const found = todayTasks.find((t) => t.id === id);
                        if (found) {
                          setTSubjectId(found.subjectId);
                          setTStudyType(found.studyType);
                          setTTitle(found.title);
                        }
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                    >
                      <option value="">오늘의 할 일 연결 (선택)</option>
                      {todayTasks.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title}
                        </option>
                      ))}
                    </select>
                  )}
                  <input
                    type="text"
                    placeholder="학습 세션 제목 (예: 미적분Ⅰ 기출 풀이)"
                    value={tTitle}
                    onChange={(e) => setTTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onStartTimer({
                        subjectId: tSubjectId,
                        taskId: tTaskId,
                        studyType: tStudyType,
                        title: tTitle.trim() || '집중 학습',
                      })
                    }
                    className="w-full py-2.5 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 inline-flex items-center justify-center gap-1.5"
                  >
                    <Play className="w-4 h-4" />
                    <span>타이머 시작</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleManualSubmit} className="space-y-3 text-xs">
            {savedBanner && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-emerald-700 font-medium">
                {savedBanner}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="date"
                value={mDate}
                onChange={(e) => setMDate(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 font-mono"
              />
              <select
                value={mSubjectId}
                onChange={(e) => setMSubjectId(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white"
              >
                {state.subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <select
                value={mStudyType}
                onChange={(e) => setMStudyType(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white"
              >
                <option value="">유형 미지정 (자유 학습)</option>
                {STUDY_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            {todayTasks.length > 0 && (
              <select
                value={mTaskId}
                onChange={(e) => {
                  const id = e.target.value;
                  setMTaskId(id);
                  const found = todayTasks.find((t) => t.id === id);
                  if (found) {
                    setMSubjectId(found.subjectId);
                    setMStudyType(found.studyType);
                    setMTitle(found.title);
                  }
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
              >
                <option value="">오늘의 할 일 연결 (선택)</option>
                {todayTasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            )}

            <input
              type="text"
              placeholder="학습 내용 / 세션 제목"
              value={mTitle}
              onChange={(e) => setMTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200"
            />

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min="0"
                  max="23"
                  value={mHours}
                  onChange={(e) => setMHours(e.target.value)}
                  className="w-16 px-2.5 py-2 rounded-xl border border-slate-200 font-mono text-center"
                />
                <span className="text-slate-500">시간</span>
              </div>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min="0"
                  max="59"
                  value={mMins}
                  onChange={(e) => setMMins(e.target.value)}
                  className="w-16 px-2.5 py-2 rounded-xl border border-slate-200 font-mono text-center"
                />
                <span className="text-slate-500">분</span>
              </div>
              <div className="flex flex-wrap gap-1 ml-auto">
                {[
                  { label: '+30분', h: 0, m: 30 },
                  { label: '+1시간', h: 1, m: 0 },
                  { label: '+1시간 30분', h: 1, m: 30 },
                  { label: '+2시간', h: 2, m: 0 },
                ].map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      setMHours(String(p.h));
                      setMMins(String(p.m));
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-medium text-slate-700"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <input
              type="text"
              placeholder="메모 (선택)"
              value={mMemo}
              onChange={(e) => setMMemo(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200"
            />

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700"
            >
              학습 시간 저장
            </button>
          </form>
        )}
      </section>
    </div>
  );
}

// ============================================================================
// 15. MENU 6: STUDY LOGS VIEW (INLINE EDIT + 6-SECOND UNDO TOAST)
// ============================================================================
function StudyLogsView({ state, onUpdateSession, onDeleteSession, onRestoreSession }) {
  const today = getKstToday();
  const [period, setPeriod] = useState('7d');
  const [specificDate, setSpecificDate] = useState(today);
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');

  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [undoItem, setUndoItem] = useState(null);
  const undoTimerRef = useRef(null);

  const filtered = useMemo(() => {
    return state.studySessions
      .filter((s) => {
        if (subjectFilter !== 'all' && s.subjectId !== subjectFilter) return false;
        if (sourceFilter !== 'all' && s.source !== sourceFilter) return false;
        if (period === 'today') return s.date === today;
        if (period === '7d') return s.date >= addDaysKst(today, -6) && s.date <= today;
        if (period === '30d') return s.date >= addDaysKst(today, -29) && s.date <= today;
        if (period === 'month') return s.date.slice(0, 7) === today.slice(0, 7);
        if (period === 'date') return s.date === specificDate;
        return true;
      })
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  }, [state.studySessions, period, specificDate, subjectFilter, sourceFilter, today]);

  const totalSec = filtered.reduce((a, s) => a + s.durationSec, 0);

  const handleDelete = (session) => {
    onDeleteSession(session.id);
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    setUndoItem(session);
    undoTimerRef.current = setTimeout(() => setUndoItem(null), 6000);
  };

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold text-slate-900">학습 기록</h1>

      <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { k: 'today', l: '오늘' },
            { k: '7d', l: '7일' },
            { k: '30d', l: '30일' },
            { k: 'month', l: '이번 달' },
            { k: 'all', l: '전체' },
            { k: 'date', l: '특정 날짜' },
          ].map((p) => (
            <button
              key={p.k}
              type="button"
              onClick={() => setPeriod(p.k)}
              className={`px-2.5 py-1 rounded-lg border font-medium ${
                period === p.k
                  ? 'border-blue-500 bg-blue-50 text-blue-700'
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              {p.l}
            </button>
          ))}
          {period === 'date' && (
            <input
              type="date"
              value={specificDate}
              onChange={(e) => setSpecificDate(e.target.value)}
              className="px-2 py-1 rounded-lg border border-slate-200 font-mono"
            />
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white"
          >
            <option value="all">전체 과목</option>
            {state.subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white"
          >
            <option value="all">전체 방식</option>
            <option value="timer">타이머</option>
            <option value="manual">직접 입력</option>
          </select>
          <span className="ml-auto font-semibold text-slate-700">
            총 {formatDurationShort(totalSec)} ({filtered.length}건)
          </span>
        </div>
      </div>

      {totalSec > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
          <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-slate-100">
            {state.subjects.map((sub) => {
              const sec = filtered.filter((s) => s.subjectId === sub.id).reduce((a, s) => a + s.durationSec, 0);
              const pct = safePct(sec, totalSec);
              if (pct <= 0) return null;
              return (
                <div
                  key={sub.id}
                  style={{ width: `${pct}%`, backgroundColor: sub.color }}
                  title={`${sub.name}: ${formatDurationShort(sec)}`}
                />
              );
            })}
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">조건에 맞는 학습 기록이 없습니다.</div>
        ) : (
          filtered.map((s) => {
            const sub = state.subjects.find((x) => x.id === s.subjectId);
            const isEditing = editingId === s.id;
            if (isEditing) {
              return (
                <div key={s.id} className="p-3 bg-slate-50 space-y-2 text-xs">
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    <input
                      type="date"
                      value={editForm.date}
                      onChange={(e) => setEditForm((f) => ({ ...f, date: e.target.value }))}
                      className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white font-mono"
                    />
                    <select
                      value={editForm.subjectId}
                      onChange={(e) => setEditForm((f) => ({ ...f, subjectId: e.target.value }))}
                      className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white"
                    >
                      {state.subjects.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={editForm.studyType}
                      onChange={(e) => setEditForm((f) => ({ ...f, studyType: e.target.value }))}
                      className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white"
                    >
                      <option value="">유형 미지정</option>
                      {STUDY_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min="1"
                      value={editForm.minutes}
                      onChange={(e) => setEditForm((f) => ({ ...f, minutes: e.target.value }))}
                      className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white font-mono"
                      placeholder="분"
                    />
                    <input
                      type="text"
                      value={editForm.title}
                      onChange={(e) => setEditForm((f) => ({ ...f, title: e.target.value }))}
                      className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="메모"
                      value={editForm.memo}
                      onChange={(e) => setEditForm((f) => ({ ...f, memo: e.target.value }))}
                      className="flex-1 px-2 py-1.5 rounded-lg border border-slate-200 bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateSession(s.id, {
                          date: editForm.date,
                          subjectId: editForm.subjectId,
                          studyType: editForm.studyType,
                          title: editForm.title.trim() || '학습 세션',
                          durationSec: Math.max(60, (Number(editForm.minutes) || 1) * 60),
                          memo: editForm.memo,
                        });
                        setEditingId(null);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-medium"
                    >
                      저장
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                    >
                      취소
                    </button>
                  </div>
                </div>
              );
            }

            return (
              <div key={s.id} className="p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono text-[11px] text-slate-400">{s.date}</span>
                  {sub && (
                    <span
                      className="px-2 py-0.5 rounded-full text-[10.5px] font-medium text-white shrink-0"
                      style={{ backgroundColor: sub.color }}
                    >
                      {sub.name}
                    </span>
                  )}
                  <span className="font-medium text-slate-900 truncate">{s.title}</span>
                  <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[10px] text-slate-500">
                    {s.source === 'manual' ? '직접 입력' : '타이머'}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono font-semibold text-slate-800">
                    {formatDurationShort(s.durationSec)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(s.id);
                      setEditForm({
                        date: s.date,
                        subjectId: s.subjectId,
                        studyType: s.studyType || '',
                        title: s.title,
                        minutes: String(Math.max(1, Math.round(s.durationSec / 60))),
                        memo: s.memo || '',
                      });
                    }}
                    className="px-2 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600"
                  >
                    수정
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(s)}
                    className="px-2 py-1 rounded-lg border border-slate-200 hover:bg-rose-50 text-rose-600"
                  >
                    삭제
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {undoItem && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-lg flex items-center gap-3 text-xs">
          <span>기록이 삭제되었습니다.</span>
          <button
            type="button"
            onClick={() => {
              onRestoreSession(undoItem);
              setUndoItem(null);
            }}
            className="text-blue-300 font-semibold hover:underline"
          >
            실행 취소
          </button>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 16. MENU 7: TEXTBOOKS VIEW
// ============================================================================
function TextbooksView({ state, coverMap, onOpenTextbook }) {
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');

  const list = useMemo(() => {
    return state.textbooks.filter((tb) => {
      if (subjectFilter !== 'all' && tb.subjectId !== subjectFilter) return false;
      if (roleFilter !== 'all' && (tb.role === 'sub' ? 'sub' : 'main') !== roleFilter) return false;
      return true;
    });
  }, [state.textbooks, subjectFilter, roleFilter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-bold text-slate-900">교재 관리</h1>
        <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg">
          {[
            { k: 'all', l: '전체' },
            { k: 'main', l: '본교재' },
            { k: 'sub', l: '부교재' },
          ].map((opt) => (
            <button
              key={opt.k}
              type="button"
              onClick={() => setRoleFilter(opt.k)}
              className={`px-3 py-1 rounded-md text-xs font-medium ${
                roleFilter === opt.k ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
              }`}
            >
              {opt.l}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setSubjectFilter('all')}
          className={`px-3 py-1 rounded-lg text-xs font-medium border ${
            subjectFilter === 'all'
              ? 'border-slate-900 bg-slate-900 text-white'
              : 'border-slate-200 bg-white text-slate-600'
          }`}
        >
          전체 ({state.textbooks.length})
        </button>
        {state.subjects.map((sub) => (
          <button
            key={sub.id}
            type="button"
            onClick={() => setSubjectFilter(sub.id)}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium border ${
              subjectFilter === sub.id
                ? 'border-blue-500 bg-blue-50 text-blue-700'
                : 'border-slate-200 bg-white text-slate-600'
            }`}
          >
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: sub.color }} />
            {sub.name}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-400">
          조건에 맞는 교재가 없습니다. 강좌 관리에서 교재를 추가해 보세요.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {list.map((tb) => (
            <TextbookCard
              key={tb.id}
              tb={tb}
              subject={state.subjects.find((s) => s.id === tb.subjectId)}
              coverUrl={tb.coverImageId ? coverMap[tb.coverImageId] : ''}
              onClick={() => onOpenTextbook(tb.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 17. MENU 8: CALENDAR VIEW
// ============================================================================
function CalendarView({ state, onAddEvent, onUpdateEvent, onDeleteEvent }) {
  const today = getKstToday();
  const [yearMonth, setYearMonth] = useState(today.slice(0, 7));
  const [selectedDate, setSelectedDate] = useState(today);
  const [evTitle, setEvTitle] = useState('');
  const [evType, setEvType] = useState('exam');

  const [y, m] = yearMonth.split('-').map(Number);
  const firstDay = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();

  const shiftMonth = (delta) => {
    const dt = new Date(Date.UTC(y, m - 1 + delta, 1));
    setYearMonth(dt.toISOString().slice(0, 7));
  };

  const cells = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(`${yearMonth}-${String(d).padStart(2, '0')}`);
  }

  const dayEvents = state.calendarEvents.filter((e) => e.date === selectedDate);
  const daySec = state.studySessions
    .filter((s) => s.date === selectedDate)
    .reduce((a, s) => a + s.durationSec, 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold text-slate-900">플래너 · 캘린더</h1>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => shiftMonth(-1)} className="p-1.5 rounded-lg border border-slate-200 bg-white">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="font-mono text-sm font-semibold text-slate-800">{yearMonth}</span>
          <button type="button" onClick={() => shiftMonth(1)} className="p-1.5 rounded-lg border border-slate-200 bg-white">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="grid grid-cols-7 text-center text-[11px] font-medium text-slate-400 pb-2">
          {['일', '월', '화', '수', '목', '금', '토'].map((d) => (
            <div key={d}>{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((dateStr, idx) => {
            if (!dateStr) return <div key={`empty_${idx}`} className="h-16" />;
            const sec = state.studySessions
              .filter((s) => s.date === dateStr)
              .reduce((a, s) => a + s.durationSec, 0);
            const evs = state.calendarEvents.filter((e) => e.date === dateStr);
            const isSelected = dateStr === selectedDate;
            const isToday = dateStr === today;
            return (
              <button
                key={dateStr}
                type="button"
                onClick={() => setSelectedDate(dateStr)}
                className={`h-16 p-1.5 rounded-xl border text-left flex flex-col justify-between transition-colors ${
                  isSelected
                    ? 'border-blue-500 bg-blue-50/50'
                    : 'border-slate-100 hover:bg-slate-50'
                }`}
              >
                <span className={`font-mono text-[11px] ${isToday ? 'font-bold text-blue-600' : 'text-slate-700'}`}>
                  {Number(dateStr.slice(8))}
                </span>
                <div className="space-y-0.5 overflow-hidden">
                  {sec > 0 && (
                    <div className="text-[9.5px] font-mono text-blue-600 truncate">
                      {formatDurationShort(sec)}
                    </div>
                  )}
                  {evs.slice(0, 1).map((ev) => (
                    <div key={ev.id} className="text-[9.5px] bg-rose-50 text-rose-700 rounded px-1 truncate">
                      {ev.title}
                    </div>
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-900 font-mono">{selectedDate}</span>
          <span className="text-slate-500">당일 공부 시간: {formatDurationShort(daySec)}</span>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!evTitle.trim()) return;
            onAddEvent({ date: selectedDate, title: evTitle.trim(), type: evType, memo: '' });
            setEvTitle('');
          }}
          className="flex flex-wrap gap-2 text-xs"
        >
          <select
            value={evType}
            onChange={(e) => setEvType(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
          >
            {EVENT_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="시험 / 주요 일정 추가"
            value={evTitle}
            onChange={(e) => setEvTitle(e.target.value)}
            className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200"
          />
          <button
            type="submit"
            className="px-3.5 py-1.5 rounded-lg bg-blue-600 text-white font-medium"
          >
            추가
          </button>
        </form>

        {dayEvents.length > 0 && (
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
            {dayEvents.map((ev) => (
              <div key={ev.id} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                <input
                  type="text"
                  value={ev.title}
                  onChange={(e) => onUpdateEvent(ev.id, { title: e.target.value })}
                  className="flex-1 font-medium text-slate-800 bg-transparent focus:outline-none focus:border-b focus:border-blue-500"
                />
                <button
                  type="button"
                  onClick={() => onDeleteEvent(ev.id)}
                  className="text-rose-600 hover:underline text-[11px] shrink-0"
                >
                  삭제
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

// ============================================================================
// 18. MENU 9: SETTINGS VIEW
// ============================================================================
function SettingsView({ state, lastSavedAt, onLoadSample, onImportJson, onResetAll }) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [msg, setMsg] = useState('');

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `apex28_backup_${getKstToday()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold text-slate-900">설정</h1>
      {msg && (
        <div className="rounded-xl bg-blue-50 border border-blue-200 px-4 py-2.5 text-xs text-blue-700 font-medium">
          {msg}
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span className="font-semibold text-slate-900">영구 로컬 저장 활성 ({PERMANENT_STATE_KEY})</span>
          </div>
          <span className="text-[11px] font-mono text-slate-500">
            {lastSavedAt ? `마지막 저장 KST ${lastSavedAt}` : '변경 즉시 자동 저장'}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <div className="font-semibold text-slate-900">테스트용 샘플 데이터 불러오기</div>
            <div className="text-slate-500 mt-0.5">최근 14일치 학습 기록, 교재, 시험 일정을 추가해 대시보드와 로드맵을 테스트합니다.</div>
          </div>
          <button
            type="button"
            onClick={() => {
              onLoadSample();
              setMsg('테스트용 샘플 데이터를 추가했습니다.');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 text-white hover:bg-blue-700 font-medium"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>샘플 데이터 불러오기</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <div className="font-semibold text-slate-900">데이터 백업 및 복원 (JSON)</div>
            <div className="text-slate-500 mt-0.5">현재 학습 데이터를 기기 파일로 저장하거나 복원합니다.</div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 font-medium"
            >
              <Download className="w-3.5 h-3.5" />
              <span>내보내기</span>
            </button>
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 font-medium cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>가져오기</span>
              <input
                type="file"
                accept="application/json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    try {
                      const parsed = JSON.parse(reader.result);
                      onImportJson(parsed);
                      setMsg('백업 데이터를 성공적으로 복원했습니다.');
                    } catch {
                      setMsg('올바른 JSON 파일이 아닙니다.');
                    }
                  };
                  reader.readAsText(file);
                }}
              />
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-semibold text-rose-600">전체 데이터 초기화</div>
            <div className="text-slate-500 mt-0.5">기본 5과목 커리큘럼만 남기고 모든 기록을 초기화합니다.</div>
          </div>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 font-medium"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>전체 초기화</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-rose-600 font-medium">정말 초기화할까요?</span>
              <button
                type="button"
                onClick={() => {
                  onResetAll();
                  setConfirmReset(false);
                  setMsg('모든 데이터를 초기화했습니다.');
                }}
                className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-medium"
              >
                확인
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-200"
              >
                취소
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

// ============================================================================
// 19. MAIN APP COMPONENT
// ============================================================================
const NAV_ITEMS = [
  { id: 'courses', label: '강좌 관리', icon: BookOpen },
  { id: 'roadmap', label: '연간 로드맵', icon: Map },
  { id: 'dashboard', label: '학습 대시보드', icon: BarChart3 },
  { id: 'tasks', label: '오늘의 할 일', icon: CheckSquare },
  { id: 'time', label: '공부 시간', icon: Clock },
  { id: 'logs', label: '학습 기록', icon: History },
  { id: 'textbooks', label: '교재 관리', icon: Library },
  { id: 'calendar', label: '플래너 · 캘린더', icon: Calendar },
  { id: 'settings', label: '설정', icon: Settings },
];

function Apex28Inner() {
  const [state, setState] = useState(loadInitialState);
  const [coverMap, setCoverMap] = useState({});
  const [activeTab, setActiveTab] = useState('courses');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState('');

  // Course Management selection state
  const [selectedSubjectId, setSelectedSubjectId] = useState('sub_math');
  const [selectedInstructorId, setSelectedInstructorId] = useState('inst_ldj');
  const [selectedCourseId, setSelectedCourseId] = useState('c_math_s1');
  const [selectedMathSubSubject, setSelectedMathSubSubject] = useState('대수');
  const [detailTextbookId, setDetailTextbookId] = useState(null);

  // Global Single Timer Engine
  const [activeTimer, setActiveTimer] = useState(() => {
    try {
      const raw = localStorage.getItem(TIMER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [pendingTimerReq, setPendingTimerReq] = useState(null);

  // Synchronous permanent localStorage updater (never overwrites on mount)
  const updateAppState = useCallback((updater) => {
    setState((prev) => {
      const nextRaw = typeof updater === 'function' ? updater(prev) : updater;
      const next = { ...nextRaw, updatedAt: Date.now() };
      persistLocalStateSync(next);
      return next;
    });
    setLastSavedAt(getKstTimeNow());
  }, []);

  // Persist active timer
  useEffect(() => {
    try {
      if (activeTimer) localStorage.setItem(TIMER_KEY, JSON.stringify(activeTimer));
      else localStorage.removeItem(TIMER_KEY);
    } catch {}
  }, [activeTimer]);

  // Load covers from IndexedDB
  useEffect(() => {
    idbGetAllCovers().then((map) => setCoverMap(map));
  }, []);

  // Tick timer display
  useEffect(() => {
    if (!activeTimer || !activeTimer.isRunning) return;
    const id = setInterval(() => setNowMs(Date.now()), 500);
    return () => clearInterval(id);
  }, [activeTimer]);

  const elapsedSec = useMemo(() => {
    if (!activeTimer) return 0;
    const runningExtra = activeTimer.isRunning
      ? Math.max(0, Math.floor((nowMs - activeTimer.startedAtMs) / 1000))
      : 0;
    return (activeTimer.accumulatedSec || 0) + runningExtra;
  }, [activeTimer, nowMs]);

  const startNewTimerImmediate = useCallback((req) => {
    const now = Date.now();
    setNowMs(now);
    setActiveTimer({
      subjectId: req.subjectId || 'sub_math',
      taskId: req.taskId || '',
      studyType: req.studyType || '',
      title: req.title || '집중 학습',
      accumulatedSec: 0,
      startedAtMs: now,
      isRunning: true,
    });
  }, []);

  const requestStartTimer = useCallback(
    (req) => {
      if (activeTimer) {
        setPendingTimerReq(req);
      } else {
        startNewTimerImmediate(req);
      }
    },
    [activeTimer, startNewTimerImmediate]
  );

  const toggleTimerPause = useCallback(() => {
    setActiveTimer((prev) => {
      if (!prev) return null;
      const now = Date.now();
      setNowMs(now);
      if (prev.isRunning) {
        const extra = Math.max(0, Math.floor((now - prev.startedAtMs) / 1000));
        return { ...prev, accumulatedSec: (prev.accumulatedSec || 0) + extra, isRunning: false };
      }
      return { ...prev, startedAtMs: now, isRunning: true };
    });
  }, []);

  const saveAndFinishTimer = useCallback(() => {
    if (!activeTimer) return;
    const finalSec = Math.max(1, elapsedSec);
    const session = {
      id: uid('sess'),
      date: getKstToday(),
      subjectId: activeTimer.subjectId,
      taskId: activeTimer.taskId || '',
      title: activeTimer.title || '집중 학습',
      studyType: activeTimer.studyType || '',
      durationSec: finalSec,
      source: 'timer',
      memo: '',
    };
    updateAppState((prev) => ({ ...prev, studySessions: [session, ...prev.studySessions] }));
    setActiveTimer(null);
  }, [activeTimer, elapsedSec, updateAppState]);

  // Textbook & Cover CRUD
  const handleAddTextbook = async (tbInput, coverDataUrl) => {
    let coverImageId = '';
    if (coverDataUrl) {
      coverImageId = uid('img');
      await idbSaveCover(coverImageId, coverDataUrl);
      setCoverMap((prev) => ({ ...prev, [coverImageId]: coverDataUrl }));
    }
    const newTb = syncTextbookSolveFields({
      id: uid('tb'),
      subjectId: tbInput.subjectId,
      courseId: tbInput.courseId,
      mathSubSubject: tbInput.mathSubSubject || '',
      role: tbInput.role === 'sub' ? 'sub' : 'main',
      title: tbInput.title,
      coverImageId,
      unitType: tbInput.unitType || '쪽',
      totalAmount: tbInput.totalAmount || 100,
      targetDate: tbInput.targetDate || '',
      memo: '',
      stages: createEmptyStages(),
    });
    updateAppState((prev) => ({ ...prev, textbooks: [...prev.textbooks, newTb] }));
  };

  const handleUpdateTextbook = (tbId, patch) => {
    updateAppState((prev) => ({
      ...prev,
      textbooks: prev.textbooks.map((tb) =>
        tb.id === tbId ? syncTextbookSolveFields({ ...tb, ...patch }) : tb
      ),
    }));
  };

  const handleDeleteTextbook = async (tbId) => {
    const target = state.textbooks.find((t) => t.id === tbId);
    if (target?.coverImageId) {
      await idbDeleteCover(target.coverImageId);
    }
    updateAppState((prev) => ({ ...prev, textbooks: prev.textbooks.filter((t) => t.id !== tbId) }));
    setDetailTextbookId(null);
  };

  const handleSaveCover = async (tbId, dataUrl) => {
    const imgId = uid('img');
    await idbSaveCover(imgId, dataUrl);
    setCoverMap((prev) => ({ ...prev, [imgId]: dataUrl }));
    handleUpdateTextbook(tbId, { coverImageId: imgId });
  };

  const handleRemoveCover = async (tbId) => {
    const tb = state.textbooks.find((t) => t.id === tbId);
    if (tb?.coverImageId) {
      await idbDeleteCover(tb.coverImageId);
      setCoverMap((prev) => {
        const next = { ...prev };
        delete next[tb.coverImageId];
        return next;
      });
    }
    handleUpdateTextbook(tbId, { coverImageId: '' });
  };

  const detailTextbook = detailTextbookId
    ? state.textbooks.find((tb) => tb.id === detailTextbookId) || null
    : null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col md:flex-row">
      <header className="md:hidden bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between sticky top-0 z-30">
        <div className="font-bold text-sm tracking-tight text-slate-900">Apex28</div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          className="p-1.5 rounded-lg border border-slate-200 text-slate-700"
        >
          <Menu className="w-4 h-4" />
        </button>
      </header>

      <aside
        className={`${
          mobileMenuOpen ? 'block' : 'hidden'
        } md:block w-full md:w-56 bg-white border-b md:border-b-0 md:border-r border-slate-200 shrink-0 md:min-h-screen`}
      >
        <div className="hidden md:flex items-center gap-2 px-5 py-4 border-b border-slate-100">
          <div className="w-7 h-7 rounded-lg bg-slate-900 text-white flex items-center justify-center text-xs font-bold">
            A
          </div>
          <div>
            <div className="text-sm font-bold text-slate-900 leading-none">Apex28</div>
            <div className="text-[10px] text-slate-400 mt-0.5">개인 학습 운영체제</div>
          </div>
        </div>
        <nav className="p-2.5 space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id && !detailTextbook;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setDetailTextbookId(null);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <FloatingMiniTimerBar
          activeTimer={activeTimer}
          elapsedSec={elapsedSec}
          subjects={state.subjects}
          onTogglePause={toggleTimerPause}
          onSaveFinish={saveAndFinishTimer}
          onDiscard={() => setActiveTimer(null)}
          onGoToTimer={() => {
            setDetailTextbookId(null);
            setActiveTab('time');
          }}
        />

        <main className="flex-1 p-4 sm:p-6 max-w-6xl w-full mx-auto">
          {detailTextbook ? (
            <TextbookDetailView
              textbook={detailTextbook}
              subject={state.subjects.find((s) => s.id === detailTextbook.subjectId)}
              course={state.courses.find((c) => c.id === detailTextbook.courseId)}
              coverUrl={detailTextbook.coverImageId ? coverMap[detailTextbook.coverImageId] : ''}
              onBack={() => setDetailTextbookId(null)}
              onUpdateTextbook={handleUpdateTextbook}
              onDeleteTextbook={handleDeleteTextbook}
              onSaveCover={handleSaveCover}
              onRemoveCover={handleRemoveCover}
              onSendToTodayTask={(taskInput) => {
                updateAppState((prev) => ({
                  ...prev,
                  studyTasks: [
                    {
                      id: uid('task'),
                      date: getKstToday(),
                      subjectId: taskInput.subjectId,
                      courseId: taskInput.courseId || '',
                      textbookId: taskInput.textbookId || '',
                      title: taskInput.title,
                      studyType: taskInput.studyType || '문제풀이',
                      plannedMinutes: 40,
                      completed: false,
                      completedAt: '',
                    },
                    ...prev.studyTasks,
                  ],
                }));
              }}
            />
          ) : activeTab === 'courses' ? (
            <CourseManagementView
              state={state}
              coverMap={coverMap}
              selectedSubjectId={selectedSubjectId}
              setSelectedSubjectId={setSelectedSubjectId}
              selectedInstructorId={selectedInstructorId}
              setSelectedInstructorId={setSelectedInstructorId}
              selectedCourseId={selectedCourseId}
              setSelectedCourseId={setSelectedCourseId}
              selectedMathSubSubject={selectedMathSubSubject}
              setSelectedMathSubSubject={setSelectedMathSubSubject}
              onAddInstructor={(subId, name) => {
                const newInst = { id: uid('inst'), subjectId: subId, name, curriculumMode: 'sequence' };
                updateAppState((prev) => ({ ...prev, instructors: [...prev.instructors, newInst] }));
                setSelectedInstructorId(newInst.id);
              }}
              onAddCourse={(crs) => {
                const newCrs = {
                  id: uid('crs'),
                  subjectId: crs.subjectId,
                  instructorId: crs.instructorId,
                  title: crs.title,
                  seasonLabel: crs.seasonLabel || '',
                  periodLabel: crs.periodLabel || '',
                  weekLabel: '',
                  weeks: 0,
                  startMonth: 1,
                  endMonth: 12,
                  row: 'main',
                  order: state.courses.length + 1,
                };
                updateAppState((prev) => ({ ...prev, courses: [...prev.courses, newCrs] }));
                setSelectedCourseId(newCrs.id);
              }}
              onAddTextbook={handleAddTextbook}
              onOpenTextbook={(id) => setDetailTextbookId(id)}
            />
          ) : activeTab === 'roadmap' ? (
            <YearlyRoadmapView
              state={state}
              coverMap={coverMap}
              onUpdateTextbook={handleUpdateTextbook}
              onAddEvent={(ev) =>
                updateAppState((prev) => ({
                  ...prev,
                  calendarEvents: [...prev.calendarEvents, { id: uid('ev'), ...ev }],
                }))
              }
              onUpdateEvent={(id, patch) =>
                updateAppState((prev) => ({
                  ...prev,
                  calendarEvents: prev.calendarEvents.map((e) => (e.id === id ? { ...e, ...patch } : e)),
                }))
              }
              onDeleteEvent={(id) =>
                updateAppState((prev) => ({
                  ...prev,
                  calendarEvents: prev.calendarEvents.filter((e) => e.id !== id),
                }))
              }
              onOpenCourseInManager={(crs) => {
                setSelectedSubjectId(crs.subjectId);
                setSelectedInstructorId(crs.instructorId);
                setSelectedCourseId(crs.id);
                setDetailTextbookId(null);
                setActiveTab('courses');
              }}
              onOpenTextbook={(id) => setDetailTextbookId(id)}
            />
          ) : activeTab === 'dashboard' ? (
            <DashboardView state={state} />
          ) : activeTab === 'tasks' ? (
            <TodayTasksView
              state={state}
              activeTimer={activeTimer}
              onAddTask={(t) =>
                updateAppState((prev) => ({
                  ...prev,
                  studyTasks: [
                    { id: uid('task'), completed: false, completedAt: '', courseId: '', textbookId: '', ...t },
                    ...prev.studyTasks,
                  ],
                }))
              }
              onToggleTask={(id) => {
                const today = getKstToday();
                updateAppState((prev) => ({
                  ...prev,
                  studyTasks: prev.studyTasks.map((t) =>
                    t.id === id
                      ? { ...t, completed: !t.completed, completedAt: !t.completed ? today : '' }
                      : t
                  ),
                }));
              }}
              onDeleteTask={(id) =>
                updateAppState((prev) => ({ ...prev, studyTasks: prev.studyTasks.filter((t) => t.id !== id) }))
              }
              onStartTaskTimer={(task) =>
                requestStartTimer({
                  subjectId: task.subjectId,
                  taskId: task.id,
                  studyType: task.studyType,
                  title: task.title,
                })
              }
              onToggleTimerPause={toggleTimerPause}
            />
          ) : activeTab === 'time' ? (
            <StudyTimeView
              state={state}
              activeTimer={activeTimer}
              elapsedSec={elapsedSec}
              onStartTimer={requestStartTimer}
              onTogglePause={toggleTimerPause}
              onSaveFinish={saveAndFinishTimer}
              onDiscard={() => setActiveTimer(null)}
              onAddManualSession={(sess) =>
                updateAppState((prev) => ({
                  ...prev,
                  studySessions: [{ id: uid('sess'), ...sess }, ...prev.studySessions],
                }))
              }
            />
          ) : activeTab === 'logs' ? (
            <StudyLogsView
              state={state}
              onUpdateSession={(id, patch) =>
                updateAppState((prev) => ({
                  ...prev,
                  studySessions: prev.studySessions.map((s) => (s.id === id ? { ...s, ...patch } : s)),
                }))
              }
              onDeleteSession={(id) =>
                updateAppState((prev) => ({
                  ...prev,
                  studySessions: prev.studySessions.filter((s) => s.id !== id),
                }))
              }
              onRestoreSession={(sess) =>
                updateAppState((prev) => ({ ...prev, studySessions: [sess, ...prev.studySessions] }))
              }
            />
          ) : activeTab === 'textbooks' ? (
            <TextbooksView
              state={state}
              coverMap={coverMap}
              onOpenTextbook={(id) => setDetailTextbookId(id)}
            />
          ) : activeTab === 'calendar' ? (
            <CalendarView
              state={state}
              onAddEvent={(ev) =>
                updateAppState((prev) => ({
                  ...prev,
                  calendarEvents: [...prev.calendarEvents, { id: uid('ev'), ...ev }],
                }))
              }
              onUpdateEvent={(id, patch) =>
                updateAppState((prev) => ({
                  ...prev,
                  calendarEvents: prev.calendarEvents.map((e) => (e.id === id ? { ...e, ...patch } : e)),
                }))
              }
              onDeleteEvent={(id) =>
                updateAppState((prev) => ({
                  ...prev,
                  calendarEvents: prev.calendarEvents.filter((e) => e.id !== id),
                }))
              }
            />
          ) : (
            <SettingsView
              state={state}
              lastSavedAt={lastSavedAt}
              onLoadSample={() => updateAppState((prev) => buildSampleData(prev))}
              onImportJson={(parsed) => updateAppState(normalizeState(parsed))}
              onResetAll={() => {
                updateAppState(createDefaultState());
                setActiveTimer(null);
              }}
            />
          )}
        </main>
      </div>

      <TimerSwitchModal
        pendingRequest={pendingTimerReq}
        activeTimer={activeTimer}
        elapsedSec={elapsedSec}
        onSaveAndSwitch={() => {
          const nextReq = pendingTimerReq;
          saveAndFinishTimer();
          setPendingTimerReq(null);
          if (nextReq) startNewTimerImmediate(nextReq);
        }}
        onKeepCurrent={() => setPendingTimerReq(null)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <Apex28Inner />
    </ErrorBoundary>
  );
}