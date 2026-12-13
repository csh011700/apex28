import {
    PERMANENT_STATE_KEY,
    LEGACY_STATE_KEYS,
    MATH_SUB_SUBJECTS,
    UNIT_TYPES,
    STUDY_TYPES,
    EVENT_TYPES,
    uid,
    getKstToday,
    addDaysKst,
  } from './helpers';
  
  export function createEmptyStages() {
    return {
      preview: { checklist: [], rangeLogs: [] },
      solve: { checklist: [], rangeLogs: [] },
      review: { checklist: [], rangeLogs: [] },
    };
  }
  
  export function createDefaultState() {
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
      // 수학 · 이동준
      { id: 'c_math_s1', subjectId: 'sub_math', instructorId: 'inst_ldj', title: '시즌 1 (15주)', seasonLabel: '시즌 1', periodLabel: '15주', weeks: 15, startMonth: 12, endMonth: 3, row: 'main', order: 1 },
      { id: 'c_math_s2', subjectId: 'sub_math', instructorId: 'inst_ldj', title: '시즌 2 (7주)', seasonLabel: '시즌 2', periodLabel: '7주', weeks: 7, startMonth: 4, endMonth: 5, row: 'main', order: 2 },
      { id: 'c_math_s3', subjectId: 'sub_math', instructorId: 'inst_ldj', title: '시즌 3 (18주)', seasonLabel: '시즌 3', periodLabel: '18주', weeks: 18, startMonth: 6, endMonth: 11, row: 'main', order: 3 },
  
      // 국어 · 김동욱
      { id: 'c_kor_1', subjectId: 'sub_kor', instructorId: 'inst_kdw', title: '수능 국어는 김동욱입니다', seasonLabel: '', periodLabel: '12~2월', startMonth: 12, endMonth: 2, row: 'main', order: 1 },
      { id: 'c_kor_2', subjectId: 'sub_kor', instructorId: 'inst_kdw', title: '일', seasonLabel: '', periodLabel: '3~4월', startMonth: 3, endMonth: 4, row: 'main', order: 2 },
      { id: 'c_kor_3', subjectId: 'sub_kor', instructorId: 'inst_kdw', title: '취', seasonLabel: '', periodLabel: '5~6월', startMonth: 5, endMonth: 6, row: 'main', order: 3 },
      { id: 'c_kor_4', subjectId: 'sub_kor', instructorId: 'inst_kdw', title: '월', seasonLabel: '', periodLabel: '7~8월', startMonth: 7, endMonth: 8, row: 'main', order: 4 },
      { id: 'c_kor_5', subjectId: 'sub_kor', instructorId: 'inst_kdw', title: '장', seasonLabel: '', periodLabel: '9~11월', startMonth: 9, endMonth: 11, row: 'main', order: 5 },
      { id: 'c_kor_pencil', subjectId: 'sub_kor', instructorId: 'inst_kdw', title: '연필통', seasonLabel: '', periodLabel: '3~11월', startMonth: 3, endMonth: 11, row: 'parallel', colStart: 2, colSpan: 4, order: 6 },
  
      // 영어 · 김동하
      { id: 'c_eng_1', subjectId: 'sub_eng', instructorId: 'inst_kdh', title: '겨울방학', seasonLabel: '시즌 I', periodLabel: '12~2월', weekLabel: '1~9주차', startMonth: 12, endMonth: 2, row: 'main', order: 1 },
      { id: 'c_eng_2', subjectId: 'sub_eng', instructorId: 'inst_kdh', title: '학평·중간고사 대비', seasonLabel: '시즌 II', periodLabel: '3~4월', weekLabel: '10~15주차', startMonth: 3, endMonth: 4, row: 'main', order: 2 },
      { id: 'c_eng_3', subjectId: 'sub_eng', instructorId: 'inst_kdh', title: '6월 평가원 대비', seasonLabel: '시즌 III', periodLabel: '5~6월', weekLabel: '16~21주차', startMonth: 5, endMonth: 6, row: 'main', order: 3 },
      { id: 'c_eng_4', subjectId: 'sub_eng', instructorId: 'inst_kdh', title: '여름방학·8월 평가원 대비', seasonLabel: '시즌 IV', periodLabel: '7~8월', weekLabel: '22~30주차', startMonth: 7, endMonth: 8, row: 'main', order: 4 },
      { id: 'c_eng_5', subjectId: 'sub_eng', instructorId: 'inst_kdh', title: 'FINAL 모의고사', seasonLabel: '시즌 FINAL', periodLabel: '9~11월', weekLabel: '31~40주차', startMonth: 9, endMonth: 11, row: 'main', order: 5 },
  
      // 통합과학 · 윤도영
      { id: 'c_sci_1', subjectId: 'sub_sci', instructorId: 'inst_ydy', title: '1단계 개념반', seasonLabel: '1단계', periodLabel: '12월 하순~3월 중순', weekLabel: '12주', startMonth: 12, endMonth: 3, row: 'main', order: 1 },
      { id: 'c_sci_2', subjectId: 'sub_sci', instructorId: 'inst_ydy', title: '2단계 실전반', seasonLabel: '2단계', periodLabel: '3월 하순~6월 중순', weekLabel: '10주', startMonth: 3, endMonth: 6, row: 'main', order: 2 },
      { id: 'c_sci_3', subjectId: 'sub_sci', instructorId: 'inst_ydy', title: '3단계 FINAL', seasonLabel: '3단계', periodLabel: '7월 중순~11월 중순', weekLabel: '18주', startMonth: 7, endMonth: 11, row: 'main', order: 3 },
  
      // 통합사회 · 이승헌 × 김미향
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
  
  export function normalizeChecklist(list) {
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
  
  export function normalizeRangeLogs(logs) {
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
  
  export function syncTextbookSolveFields(tb) {
    const solve = tb.stages?.solve || { checklist: [], rangeLogs: [] };
    return {
      ...tb,
      checklist: solve.checklist,
      rangeLogs: solve.rangeLogs,
    };
  }
  
  export function normalizeState(raw) {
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
  
  export function persistLocalStateSync(nextState) {
    try {
      const payload = { ...nextState, updatedAt: nextState.updatedAt || Date.now() };
      localStorage.setItem(PERMANENT_STATE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors gracefully
    }
  }
  
  export function loadInitialState() {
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
  
  export function buildSampleData(prev) {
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