import React, { useState, useEffect, useCallback } from 'react';
import {
  GraduationCap,
  Map,
  LayoutDashboard,
  CheckSquare,
  Timer,
  History,
  BookOpen,
  Calendar,
  Settings,
  Menu,
  X,
} from 'lucide-react';
import {
  TIMER_KEY,
  uid,
  getKstToday,
  getKstTimeNow,
  idbGetAllCovers,
  idbSaveCover,
  idbDeleteCover,
} from './utils/helpers';
import {
  createEmptyStages,
  createDefaultState,
  syncTextbookSolveFields,
  normalizeState,
  persistLocalStateSync,
  loadInitialState,
  buildSampleData,
} from './utils/storage';
import {
  ErrorBoundary,
  FloatingMiniTimerBar,
  TimerSwitchModal,
} from './components/SharedUI';

import CourseManagementView from './views/CourseManagementView';
import TextbookDetailView from './views/TextbookDetailView';
import YearlyRoadmapView from './views/YearlyRoadmapView';
import DashboardView from './views/DashboardView';
import TodayTasksView from './views/TodayTasksView';
import StudyTimerView from './views/StudyTimerView';
import StudyLogsView from './views/StudyLogsView';
import TextbooksView from './views/TextbooksView';
import CalendarView from './views/CalendarView';
import SettingsView from './views/SettingsView';

const NAV_ITEMS = [
  { key: 'courses', label: '강좌 관리', icon: GraduationCap },
  { key: 'roadmap', label: '연간 로드맵', icon: Map },
  { key: 'dashboard', label: '대시보드', icon: LayoutDashboard },
  { key: 'today', label: '오늘의 할 일', icon: CheckSquare },
  { key: 'timer', label: '공부 시간', icon: Timer },
  { key: 'logs', label: '학습 기록', icon: History },
  { key: 'textbooks', label: '교재 관리', icon: BookOpen },
  { key: 'calendar', label: '캘린더', icon: Calendar },
  { key: 'settings', label: '설정', icon: Settings },
];

function computeTimerElapsed(timer) {
  if (!timer) return 0;
  const base = Number(timer.accumulatedSec) || 0;
  if (!timer.isRunning) return base;
  const delta = Math.max(0, Math.floor((Date.now() - (Number(timer.lastResumedMs) || Date.now())) / 1000));
  return base + delta;
}

function loadSavedTimer() {
  try {
    const raw = localStorage.getItem(TIMER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.subjectId) {
      return parsed;
    }
  } catch {}
  return null;
}

function Apex28App() {
  const [state, setState] = useState(() => loadInitialState());
  const [coverMap, setCoverMap] = useState({});

  const [activeTab, setActiveTab] = useState('courses');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // 강좌 관리 선택 상태
  const [selectedSubjectId, setSelectedSubjectId] = useState(
    () => state.subjects[0]?.id || 'sub_math'
  );
  const [selectedInstructorId, setSelectedInstructorId] = useState(
    () => state.instructors[0]?.id || 'inst_ldj'
  );
  const [selectedCourseId, setSelectedCourseId] = useState(
    () => state.courses[0]?.id || 'c_math_s1'
  );
  const [selectedMathSubSubject, setSelectedMathSubSubject] = useState('대수');

  // 교재 상세 화면 상태
  const [selectedTextbookId, setSelectedTextbookId] = useState(null);

  // 실시간 타이머 상태
  const [activeTimer, setActiveTimer] = useState(() => loadSavedTimer());
  const [elapsedSec, setElapsedSec] = useState(() => computeTimerElapsed(loadSavedTimer()));
  const [pendingTimerRequest, setPendingTimerRequest] = useState(null);

  const commitState = useCallback((updater) => {
    setState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      const stamped = { ...next, updatedAt: Date.now() };
      persistLocalStateSync(stamped);
      return stamped;
    });
  }, []);

  // IndexedDB 표지 이미지 초기 로드
  useEffect(() => {
    let alive = true;
    idbGetAllCovers().then((map) => {
      if (alive) setCoverMap(map || {});
    });
    return () => {
      alive = false;
    };
  }, []);

  // 타이머 localStorage 동기화
  useEffect(() => {
    try {
      if (activeTimer) {
        localStorage.setItem(TIMER_KEY, JSON.stringify(activeTimer));
      } else {
        localStorage.removeItem(TIMER_KEY);
      }
    } catch {}
  }, [activeTimer]);

  // 타이머 1초 틱
  useEffect(() => {
    setElapsedSec(computeTimerElapsed(activeTimer));
    if (!activeTimer || !activeTimer.isRunning) return undefined;
    const id = setInterval(() => {
      setElapsedSec(computeTimerElapsed(activeTimer));
    }, 500);
    return () => clearInterval(id);
  }, [activeTimer]);

  // 탭 이동 시 교재 상세 닫기
  const handleSelectNav = (tabKey) => {
    setSelectedTextbookId(null);
    setActiveTab(tabKey);
    setMobileMenuOpen(false);
  };

  // --- 타이머 핸들러 ---
  const startTimerNow = useCallback((req) => {
    const next = {
      subjectId: req.subjectId || 'sub_math',
      taskId: req.taskId || '',
      title: req.title || '집중 학습',
      studyType: req.studyType || '',
      startedAt: getKstTimeNow(),
      isRunning: true,
      accumulatedSec: 0,
      lastResumedMs: Date.now(),
    };
    setActiveTimer(next);
    setElapsedSec(0);
  }, []);

  const handleRequestStartTimer = useCallback(
    (req) => {
      if (!activeTimer) {
        startTimerNow(req);
        return;
      }
      if (req.taskId && activeTimer.taskId === req.taskId) {
        setSelectedTextbookId(null);
        setActiveTab('timer');
        return;
      }
      setPendingTimerRequest(req);
    },
    [activeTimer, startTimerNow]
  );

  const handleTogglePauseTimer = useCallback(() => {
    setActiveTimer((prev) => {
      if (!prev) return null;
      if (prev.isRunning) {
        return {
          ...prev,
          isRunning: false,
          accumulatedSec: computeTimerElapsed(prev),
          lastResumedMs: null,
        };
      }
      return {
        ...prev,
        isRunning: true,
        lastResumedMs: Date.now(),
      };
    });
  }, []);

  const handleSaveFinishTimer = useCallback(
    (memoInput = '') => {
      if (!activeTimer) return;
      const memo = typeof memoInput === 'string' ? memoInput : '';
      const durationSec = Math.max(1, computeTimerElapsed(activeTimer));
      const newSession = {
        id: uid('sess'),
        date: getKstToday(),
        subjectId: activeTimer.subjectId,
        taskId: activeTimer.taskId || '',
        title: activeTimer.title || '집중 학습',
        studyType: activeTimer.studyType || '',
        durationSec,
        source: 'timer',
        startedAt: activeTimer.startedAt || '',
        endedAt: getKstTimeNow(),
        memo,
      };
      commitState((prev) => ({
        ...prev,
        studySessions: [newSession, ...prev.studySessions],
      }));
      setActiveTimer(null);
      setElapsedSec(0);
    },
    [activeTimer, commitState]
  );

  const handleDiscardTimer = useCallback(() => {
    setActiveTimer(null);
    setElapsedSec(0);
  }, []);

  const handleSaveAndSwitchTimer = useCallback(() => {
    if (!pendingTimerRequest) return;
    handleSaveFinishTimer('');
    startTimerNow(pendingTimerRequest);
    setPendingTimerRequest(null);
  }, [pendingTimerRequest, handleSaveFinishTimer, startTimerNow]);

  // --- 강사 / 강좌 핸들러 ---
  const handleAddInstructor = (subjectId, name) => {
    const newInst = {
      id: uid('inst'),
      subjectId,
      name,
      curriculumMode: 'sequence',
    };
    commitState((prev) => ({
      ...prev,
      instructors: [...prev.instructors, newInst],
    }));
    setSelectedInstructorId(newInst.id);
    setSelectedCourseId('');
  };

  const handleAddCourse = ({ subjectId, instructorId, title, seasonLabel, periodLabel }) => {
    const existingCount = state.courses.filter((c) => c.instructorId === instructorId).length;
    const newCourse = {
      id: uid('crs'),
      subjectId,
      instructorId,
      title,
      seasonLabel: seasonLabel || '',
      periodLabel: periodLabel || '',
      weekLabel: '',
      weeks: 0,
      startMonth: 1,
      endMonth: 12,
      row: 'main',
      colStart: 0,
      colSpan: 0,
      order: existingCount + 1,
    };
    commitState((prev) => ({
      ...prev,
      courses: [...prev.courses, newCourse],
    }));
    setSelectedCourseId(newCourse.id);
  };

  const handleOpenCourseInManager = (crs) => {
    setSelectedSubjectId(crs.subjectId);
    setSelectedInstructorId(crs.instructorId);
    setSelectedCourseId(crs.id);
    setSelectedTextbookId(null);
    setActiveTab('courses');
  };

  // --- 교재 / 표지 핸들러 ---
  const handleAddTextbook = async (payload, coverDataUrl) => {
    let coverImageId = '';
    if (coverDataUrl) {
      coverImageId = uid('cov');
      await idbSaveCover(coverImageId, coverDataUrl);
      setCoverMap((prev) => ({ ...prev, [coverImageId]: coverDataUrl }));
    }
    const newTb = syncTextbookSolveFields({
      id: uid('tb'),
      subjectId: payload.subjectId,
      courseId: payload.courseId || '',
      mathSubSubject: payload.subjectId === 'sub_math' ? payload.mathSubSubject || '대수' : '',
      role: payload.role === 'sub' ? 'sub' : 'main',
      title: payload.title,
      coverImageId,
      unitType: payload.unitType || '쪽',
      totalAmount: Math.max(1, Number(payload.totalAmount) || 100),
      targetDate: payload.targetDate || '',
      memo: '',
      stages: createEmptyStages(),
    });
    commitState((prev) => ({
      ...prev,
      textbooks: [...prev.textbooks, newTb],
    }));
  };

  const handleUpdateTextbook = (tbId, patch) => {
    commitState((prev) => ({
      ...prev,
      textbooks: prev.textbooks.map((tb) =>
        tb.id === tbId ? syncTextbookSolveFields({ ...tb, ...patch }) : tb
      ),
    }));
  };

  const handleDeleteTextbook = async (tbId) => {
    const target = state.textbooks.find((tb) => tb.id === tbId);
    if (target?.coverImageId) {
      await idbDeleteCover(target.coverImageId);
      setCoverMap((prev) => {
        const next = { ...prev };
        delete next[target.coverImageId];
        return next;
      });
    }
    commitState((prev) => ({
      ...prev,
      textbooks: prev.textbooks.filter((tb) => tb.id !== tbId),
    }));
    setSelectedTextbookId(null);
  };

  const handleSaveCover = async (tbId, dataUrl) => {
    const target = state.textbooks.find((tb) => tb.id === tbId);
    if (target?.coverImageId) {
      await idbDeleteCover(target.coverImageId);
    }
    const newCoverId = uid('cov');
    await idbSaveCover(newCoverId, dataUrl);
    setCoverMap((prev) => {
      const next = { ...prev, [newCoverId]: dataUrl };
      if (target?.coverImageId) delete next[target.coverImageId];
      return next;
    });
    handleUpdateTextbook(tbId, { coverImageId: newCoverId });
  };

  const handleRemoveCover = async (tbId) => {
    const target = state.textbooks.find((tb) => tb.id === tbId);
    if (target?.coverImageId) {
      await idbDeleteCover(target.coverImageId);
      setCoverMap((prev) => {
        const next = { ...prev };
        delete next[target.coverImageId];
        return next;
      });
    }
    handleUpdateTextbook(tbId, { coverImageId: '' });
  };

  // --- 할 일 핸들러 ---
  const handleAddTask = (payload) => {
    const newTask = {
      id: uid('task'),
      date: payload.date || getKstToday(),
      subjectId: payload.subjectId || state.subjects[0]?.id || 'sub_math',
      title: payload.title,
      studyType: payload.studyType || '문제풀이',
      plannedMinutes: Math.max(0, Number(payload.plannedMinutes) || 30),
      completed: false,
      completedAt: '',
      courseId: payload.courseId || '',
      textbookId: payload.textbookId || '',
    };
    commitState((prev) => ({
      ...prev,
      studyTasks: [newTask, ...prev.studyTasks],
    }));
  };

  const handleSendToTodayTask = ({ subjectId, courseId, textbookId, studyType, title }) => {
    handleAddTask({
      date: getKstToday(),
      subjectId,
      courseId,
      textbookId,
      studyType,
      title,
      plannedMinutes: 45,
    });
  };

  const handleToggleTask = (taskId) => {
    const today = getKstToday();
    commitState((prev) => ({
      ...prev,
      studyTasks: prev.studyTasks.map((t) =>
        t.id === taskId
          ? { ...t, completed: !t.completed, completedAt: !t.completed ? today : '' }
          : t
      ),
    }));
  };

  const handleDeleteTask = (taskId) => {
    commitState((prev) => ({
      ...prev,
      studyTasks: prev.studyTasks.filter((t) => t.id !== taskId),
    }));
  };

  // --- 학습 세션 핸들러 ---
  const handleAddManualSession = (payload) => {
    const newSess = {
      id: uid('sess'),
      date: payload.date || getKstToday(),
      subjectId: payload.subjectId || state.subjects[0]?.id || 'sub_math',
      taskId: '',
      title: payload.title || '수동 학습 기록',
      studyType: payload.studyType || '',
      durationSec: Math.max(60, Math.floor(Number(payload.durationSec) || 0)),
      source: 'manual',
      startedAt: '',
      endedAt: '',
      memo: payload.memo || '',
    };
    commitState((prev) => ({
      ...prev,
      studySessions: [newSess, ...prev.studySessions],
    }));
  };

  const handleUpdateSession = (sessId, patch) => {
    commitState((prev) => ({
      ...prev,
      studySessions: prev.studySessions.map((s) => (s.id === sessId ? { ...s, ...patch } : s)),
    }));
  };

  const handleDeleteSession = (sessId) => {
    commitState((prev) => ({
      ...prev,
      studySessions: prev.studySessions.filter((s) => s.id !== sessId),
    }));
  };

  // --- 캘린더 일정 핸들러 ---
  const handleAddEvent = (payload) => {
    const newEv = {
      id: uid('ev'),
      date: payload.date || getKstToday(),
      title: payload.title,
      type: payload.type || 'exam',
      memo: payload.memo || '',
    };
    commitState((prev) => ({
      ...prev,
      calendarEvents: [...prev.calendarEvents, newEv],
    }));
  };

  const handleUpdateEvent = (evId, patch) => {
    commitState((prev) => ({
      ...prev,
      calendarEvents: prev.calendarEvents.map((ev) => (ev.id === evId ? { ...ev, ...patch } : ev)),
    }));
  };

  const handleDeleteEvent = (evId) => {
    commitState((prev) => ({
      ...prev,
      calendarEvents: prev.calendarEvents.filter((ev) => ev.id !== evId),
    }));
  };

  // --- 과목 / 설정 핸들러 ---
  const handleAddSubject = (name, color) => {
    const newSub = { id: uid('sub'), name, color: color || '#0891B2' };
    const defaultInst = {
      id: uid('inst'),
      subjectId: newSub.id,
      name: `${name} 기본`,
      curriculumMode: 'sequence',
    };
    commitState((prev) => ({
      ...prev,
      subjects: [...prev.subjects, newSub],
      instructors: [...prev.instructors, defaultInst],
    }));
  };

  const handleUpdateSubject = (subId, patch) => {
    commitState((prev) => ({
      ...prev,
      subjects: prev.subjects.map((s) => (s.id === subId ? { ...s, ...patch } : s)),
    }));
  };

  const handleDeleteSubject = (subId) => {
    commitState((prev) => {
      if (prev.subjects.length <= 1) return prev;
      const remaining = prev.subjects.filter((s) => s.id !== subId);
      const fallbackId = remaining[0].id;
      return {
        ...prev,
        subjects: remaining,
        instructors: prev.instructors.filter((i) => i.subjectId !== subId),
        courses: prev.courses.filter((c) => c.subjectId !== subId),
        textbooks: prev.textbooks.map((tb) =>
          tb.subjectId === subId ? { ...tb, subjectId: fallbackId, courseId: '' } : tb
        ),
      };
    });
  };

  const handleLoadSampleData = () => {
    commitState((prev) => buildSampleData(prev));
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `apex28_backup_${getKstToday()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (parsed) => {
    const normalized = normalizeState(parsed);
    commitState(normalized);
  };

  const handleResetAll = async () => {
    const coverIds = Object.keys(coverMap);
    for (const cid of coverIds) {
      await idbDeleteCover(cid);
    }
    setCoverMap({});
    setActiveTimer(null);
    setElapsedSec(0);
    setSelectedTextbookId(null);
    const fresh = createDefaultState();
    commitState(fresh);
    setSelectedSubjectId(fresh.subjects[0].id);
    setSelectedInstructorId(fresh.instructors[0].id);
    setSelectedCourseId(fresh.courses[0].id);
  };

  const activeTextbook = selectedTextbookId
    ? state.textbooks.find((tb) => tb.id === selectedTextbookId) || null
    : null;

  const renderMainContent = () => {
    if (activeTextbook) {
      return (
        <TextbookDetailView
          textbook={activeTextbook}
          subject={state.subjects.find((s) => s.id === activeTextbook.subjectId)}
          course={state.courses.find((c) => c.id === activeTextbook.courseId)}
          coverUrl={activeTextbook.coverImageId ? coverMap[activeTextbook.coverImageId] : ''}
          onBack={() => setSelectedTextbookId(null)}
          onUpdateTextbook={handleUpdateTextbook}
          onDeleteTextbook={handleDeleteTextbook}
          onSaveCover={handleSaveCover}
          onRemoveCover={handleRemoveCover}
          onSendToTodayTask={handleSendToTodayTask}
        />
      );
    }

    switch (activeTab) {
      case 'courses':
        return (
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
            onAddInstructor={handleAddInstructor}
            onAddCourse={handleAddCourse}
            onAddTextbook={handleAddTextbook}
            onOpenTextbook={(id) => setSelectedTextbookId(id)}
          />
        );
      case 'roadmap':
        return (
          <YearlyRoadmapView
            state={state}
            coverMap={coverMap}
            onUpdateTextbook={handleUpdateTextbook}
            onAddEvent={handleAddEvent}
            onUpdateEvent={handleUpdateEvent}
            onDeleteEvent={handleDeleteEvent}
            onOpenCourseInManager={handleOpenCourseInManager}
            onOpenTextbook={(id) => setSelectedTextbookId(id)}
          />
        );
      case 'dashboard':
        return <DashboardView state={state} />;
      case 'today':
        return (
          <TodayTasksView
            state={state}
            activeTimer={activeTimer}
            onAddTask={handleAddTask}
            onToggleTask={handleToggleTask}
            onDeleteTask={handleDeleteTask}
            onRequestStartTimer={handleRequestStartTimer}
          />
        );
      case 'timer':
        return (
          <StudyTimerView
            state={state}
            activeTimer={activeTimer}
            elapsedSec={elapsedSec}
            onRequestStartTimer={handleRequestStartTimer}
            onTogglePauseTimer={handleTogglePauseTimer}
            onSaveFinishTimer={handleSaveFinishTimer}
            onDiscardTimer={handleDiscardTimer}
            onAddManualSession={handleAddManualSession}
            onDeleteSession={handleDeleteSession}
          />
        );
      case 'logs':
        return (
          <StudyLogsView
            state={state}
            onUpdateSession={handleUpdateSession}
            onDeleteSession={handleDeleteSession}
          />
        );
      case 'textbooks':
        return (
          <TextbooksView
            state={state}
            coverMap={coverMap}
            onOpenTextbook={(id) => setSelectedTextbookId(id)}
            onAddTextbook={handleAddTextbook}
          />
        );
      case 'calendar':
        return (
          <CalendarView
            state={state}
            onAddEvent={handleAddEvent}
            onDeleteEvent={handleDeleteEvent}
            onOpenTextbook={(id) => setSelectedTextbookId(id)}
          />
        );
      case 'settings':
        return (
          <SettingsView
            state={state}
            coverMap={coverMap}
            onAddSubject={handleAddSubject}
            onUpdateSubject={handleUpdateSubject}
            onDeleteSubject={handleDeleteSubject}
            onLoadSampleData={handleLoadSampleData}
            onExportJson={handleExportJson}
            onImportJson={handleImportJson}
            onResetAll={handleResetAll}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col md:flex-row">
      {/* 데스크톱 사이드바 */}
      <aside className="hidden md:flex md:w-56 md:flex-col md:fixed md:inset-y-0 bg-white border-r border-slate-200 z-20">
        <div className="px-5 py-4 border-b border-slate-100">
          <div className="text-base font-extrabold tracking-tight text-slate-900">APEX 28</div>
          <div className="text-[11px] text-slate-400 mt-0.5">수능 학습 플래너</div>
        </div>
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
            const active = !activeTextbook && activeTab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleSelectNav(key)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium transition-colors ${
                  active
                    ? 'bg-blue-50 text-blue-700 font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* 모바일 상단 바 */}
      <header className="md:hidden sticky top-0 z-30 bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between">
        <div className="font-extrabold text-sm tracking-tight text-slate-900">APEX 28</div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          className="p-1.5 rounded-lg border border-slate-200 text-slate-600"
        >
          {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>
      </header>

      {/* 모바일 드로어 메뉴 */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-40 bg-slate-900/40" onClick={() => setMobileMenuOpen(false)}>
          <nav
            className="w-60 h-full bg-white p-3 space-y-1 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-3 py-2 mb-2 border-b border-slate-100 font-extrabold text-sm text-slate-900">
              APEX 28
            </div>
            {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
              const active = !activeTextbook && activeTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleSelectNav(key)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium ${
                    active ? 'bg-blue-50 text-blue-700 font-semibold' : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      )}

      {/* 메인 콘텐츠 영역 */}
      <div className="flex-1 md:pl-56 flex flex-col min-w-0">
        {activeTab !== 'timer' && (
          <FloatingMiniTimerBar
            activeTimer={activeTimer}
            elapsedSec={elapsedSec}
            subjects={state.subjects}
            onTogglePause={handleTogglePauseTimer}
            onSaveFinish={() => handleSaveFinishTimer('')}
            onDiscard={handleDiscardTimer}
            onGoToTimer={() => handleSelectNav('timer')}
          />
        )}

        <main className="flex-1 p-4 sm:p-6 max-w-6xl w-full mx-auto">{renderMainContent()}</main>
      </div>

      <TimerSwitchModal
        pendingRequest={pendingTimerRequest}
        activeTimer={activeTimer}
        elapsedSec={elapsedSec}
        onSaveAndSwitch={handleSaveAndSwitchTimer}
        onKeepCurrent={() => setPendingTimerRequest(null)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <Apex28App />
    </ErrorBoundary>
  );
}