import React, { useState, useMemo } from 'react';
import {
  Plus,
  Play,
  Trash2,
  CheckCircle2,
  Circle,
  ChevronLeft,
  ChevronRight,
  Clock,
  BookOpen,
} from 'lucide-react';
import {
  STUDY_TYPES,
  getKstToday,
  addDaysKst,
  safePct,
  formatDurationShort,
  formatMinShort,
} from '../utils/helpers';

export default function TodayTasksView({
  state,
  activeTimer,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  onRequestStartTimer,
}) {
  const today = getKstToday();
  const [selectedDate, setSelectedDate] = useState(today);
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [form, setForm] = useState({
    subjectId: state.subjects[0]?.id || 'sub_math',
    studyType: '문제풀이',
    title: '',
    plannedMinutes: '60',
    textbookId: '',
  });

  const subjectTextbooks = useMemo(
    () => state.textbooks.filter((tb) => tb.subjectId === form.subjectId),
    [state.textbooks, form.subjectId]
  );

  const dayTasksAll = useMemo(
    () => state.studyTasks.filter((t) => t.date === selectedDate),
    [state.studyTasks, selectedDate]
  );

  const filteredTasks = useMemo(() => {
    return dayTasksAll.filter((t) => {
      if (subjectFilter !== 'all' && t.subjectId !== subjectFilter) return false;
      if (statusFilter === 'todo' && t.completed) return false;
      if (statusFilter === 'done' && !t.completed) return false;
      return true;
    });
  }, [dayTasksAll, subjectFilter, statusFilter]);

  const daySessions = useMemo(
    () => state.studySessions.filter((s) => s.date === selectedDate),
    [state.studySessions, selectedDate]
  );

  const taskActualSecMap = useMemo(() => {
    const map = {};
    for (const s of state.studySessions) {
      if (s.taskId) {
        map[s.taskId] = (map[s.taskId] || 0) + s.durationSec;
      }
    }
    return map;
  }, [state.studySessions]);

  const completedCount = dayTasksAll.filter((t) => t.completed).length;
  const completionPct = Math.round(safePct(completedCount, dayTasksAll.length));
  const totalPlannedMin = dayTasksAll.reduce((a, t) => a + (t.plannedMinutes || 0), 0);
  const totalActualSec = daySessions.reduce((a, s) => a + (s.durationSec || 0), 0);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const tb = state.textbooks.find((x) => x.id === form.textbookId);
    onAddTask({
      date: selectedDate,
      subjectId: form.subjectId,
      studyType: form.studyType,
      title: form.title.trim(),
      plannedMinutes: Math.max(5, parseInt(form.plannedMinutes, 10) || 30),
      courseId: tb?.courseId || '',
      textbookId: tb?.id || '',
    });
    setForm((f) => ({ ...f, title: '' }));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-bold text-slate-900">오늘의 할 일</h1>

        <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-2 py-1">
          <button
            type="button"
            onClick={() => setSelectedDate((d) => addDaysKst(d, -1))}
            className="p-1 rounded-lg hover:bg-slate-100 text-slate-600"
            title="이전 날짜"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
            className="text-xs font-mono font-semibold text-slate-800 bg-transparent focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setSelectedDate((d) => addDaysKst(d, 1))}
            className="p-1 rounded-lg hover:bg-slate-100 text-slate-600"
            title="다음 날짜"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          {selectedDate !== today && (
            <button
              type="button"
              onClick={() => setSelectedDate(today)}
              className="ml-1 px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 text-[11px] font-medium hover:bg-blue-100"
            >
              오늘
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <div className="text-[11px] text-slate-500">할 일 완료</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-base font-bold font-mono text-slate-900">
              {completedCount} / {dayTasksAll.length}
            </span>
            <span className="text-xs font-mono text-blue-600">({completionPct}%)</span>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <div className="text-[11px] text-slate-500">계획 공부 시간</div>
          <div className="mt-1 text-base font-bold text-slate-900">{formatMinShort(totalPlannedMin)}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <div className="text-[11px] text-slate-500">실제 공부 시간</div>
          <div className="mt-1 text-base font-bold text-emerald-700">{formatDurationShort(totalActualSec)}</div>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3"
      >
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <select
            value={form.subjectId}
            onChange={(e) => setForm((f) => ({ ...f, subjectId: e.target.value, textbookId: '' }))}
            className="px-2.5 py-2 rounded-xl border border-slate-200 bg-white"
          >
            {state.subjects.map((sub) => (
              <option key={sub.id} value={sub.id}>
                {sub.name}
              </option>
            ))}
          </select>

          <select
            value={form.studyType}
            onChange={(e) => setForm((f) => ({ ...f, studyType: e.target.value }))}
            className="px-2.5 py-2 rounded-xl border border-slate-200 bg-white"
          >
            {STUDY_TYPES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            value={form.textbookId}
            onChange={(e) => setForm((f) => ({ ...f, textbookId: e.target.value }))}
            className="px-2.5 py-2 rounded-xl border border-slate-200 bg-white"
          >
            <option value="">교재 연결 (선택)</option>
            {subjectTextbooks.map((tb) => (
              <option key={tb.id} value={tb.id}>
                {tb.title}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5">
            <input
              type="number"
              min="5"
              step="5"
              value={form.plannedMinutes}
              onChange={(e) => setForm((f) => ({ ...f, plannedMinutes: e.target.value }))}
              className="w-full px-2.5 py-2 rounded-xl border border-slate-200 font-mono"
            />
            <span className="text-slate-500 shrink-0">분</span>
          </div>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            placeholder="할 일 내용을 입력하세요 (예: 미적분Ⅰ 기출 25문항 풀이)"
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>추가</span>
          </button>
        </div>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-2">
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

        <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg text-[11px]">
          {[
            { k: 'all', l: '전체' },
            { k: 'todo', l: '미완료' },
            { k: 'done', l: '완료' },
          ].map((opt) => (
            <button
              key={opt.k}
              type="button"
              onClick={() => setStatusFilter(opt.k)}
              className={`px-2.5 py-1 rounded-md font-medium ${
                statusFilter === opt.k ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
              }`}
            >
              {opt.l}
            </button>
          ))}
        </div>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100">
        {filteredTasks.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">
            {selectedDate}에 등록된 할 일이 없습니다. 위에서 할 일을 추가해 보세요.
          </div>
        ) : (
          filteredTasks.map((task) => {
            const sub = state.subjects.find((s) => s.id === task.subjectId);
            const tb = task.textbookId ? state.textbooks.find((x) => x.id === task.textbookId) : null;
            const loggedSec = taskActualSecMap[task.id] || 0;
            const isTimerActive = activeTimer && activeTimer.taskId === task.id;

            return (
              <div
                key={task.id}
                className="p-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 hover:bg-slate-50/70"
              >
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => onToggleTask(task.id)}
                    className="mt-0.5 shrink-0 text-slate-400 hover:text-blue-600"
                  >
                    {task.completed ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    ) : (
                      <Circle className="w-5 h-5" />
                    )}
                  </button>

                  <div className="min-w-0 space-y-1">
                    <div
                      className={`text-xs font-semibold break-words ${
                        task.completed ? 'line-through text-slate-400' : 'text-slate-900'
                      }`}
                    >
                      {task.title}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                      {sub && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: sub.color }} />
                          {sub.name}
                        </span>
                      )}
                      {task.studyType && (
                        <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-medium">
                          {task.studyType}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-0.5 font-mono">
                        <Clock className="w-3 h-3" />
                        계획 {formatMinShort(task.plannedMinutes)}
                      </span>
                      {loggedSec > 0 && (
                        <span className="font-mono text-emerald-700 font-medium">
                          · 실제 {formatDurationShort(loggedSec)}
                        </span>
                      )}
                      {tb && (
                        <span className="inline-flex items-center gap-0.5 text-slate-500">
                          <BookOpen className="w-3 h-3" />
                          {tb.title}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                  <button
                    type="button"
                    onClick={() =>
                      onRequestStartTimer({
                        subjectId: task.subjectId,
                        taskId: task.id,
                        title: task.title,
                        studyType: task.studyType || '',
                      })
                    }
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      isTimerActive
                        ? 'bg-emerald-600 text-white'
                        : 'bg-blue-50 text-blue-700 hover:bg-blue-100'
                    }`}
                  >
                    <Play className="w-3 h-3" />
                    <span>{isTimerActive ? '측정 중' : '타이머'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteTask(task.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                    title="삭제"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </section>
    </div>
  );
}