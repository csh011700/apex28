import React, { useState, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  BookOpen,
  Clock,
  CheckCircle2,
} from 'lucide-react';
import {
  EVENT_TYPES,
  getKstToday,
  diffDaysKst,
  formatDurationShort,
} from '../utils/helpers';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

export default function CalendarView({
  state,
  onAddEvent,
  onDeleteEvent,
  onOpenTextbook,
}) {
  const today = getKstToday();
  const [initY, initM] = today.split('-').map(Number);

  const [viewYear, setViewYear] = useState(initY);
  const [viewMonth, setViewMonth] = useState(initM);
  const [selectedDate, setSelectedDate] = useState(today);

  const [showAddEvent, setShowAddEvent] = useState(false);
  const [eventForm, setEventForm] = useState({ date: today, title: '', type: 'exam', memo: '' });

  const moveMonth = (delta) => {
    let m = viewMonth + delta;
    let y = viewYear;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    setViewYear(y);
    setViewMonth(m);
  };

  const calendarCells = useMemo(() => {
    const firstDow = new Date(Date.UTC(viewYear, viewMonth - 1, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonth, 0)).getUTCDate();
    const cells = [];
    for (let i = 0; i < firstDow; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(`${viewYear}-${String(viewMonth).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
    }
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [viewYear, viewMonth]);

  const eventsByDate = useMemo(() => {
    const map = {};
    for (const ev of state.calendarEvents) {
      if (!map[ev.date]) map[ev.date] = [];
      map[ev.date].push(ev);
    }
    return map;
  }, [state.calendarEvents]);

  const deadlinesByDate = useMemo(() => {
    const map = {};
    for (const tb of state.textbooks) {
      if (!tb.targetDate) continue;
      if (!map[tb.targetDate]) map[tb.targetDate] = [];
      map[tb.targetDate].push(tb);
    }
    return map;
  }, [state.textbooks]);

  const studySecByDate = useMemo(() => {
    const map = {};
    for (const s of state.studySessions) {
      map[s.date] = (map[s.date] || 0) + s.durationSec;
    }
    return map;
  }, [state.studySessions]);

  const tasksByDate = useMemo(() => {
    const map = {};
    for (const t of state.studyTasks) {
      if (!map[t.date]) map[t.date] = [];
      map[t.date].push(t);
    }
    return map;
  }, [state.studyTasks]);

  const upcomingEvents = useMemo(() => {
    return state.calendarEvents
      .filter((ev) => ev.date >= today)
      .sort((a, b) => (a.date > b.date ? 1 : -1))
      .slice(0, 6);
  }, [state.calendarEvents, today]);

  const selEvents = eventsByDate[selectedDate] || [];
  const selDeadlines = deadlinesByDate[selectedDate] || [];
  const selTasks = tasksByDate[selectedDate] || [];
  const selSessions = state.studySessions.filter((s) => s.date === selectedDate);
  const selStudySec = studySecByDate[selectedDate] || 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-bold text-slate-900">캘린더</h1>
        <button
          type="button"
          onClick={() => {
            setEventForm({ date: selectedDate, title: '', type: 'exam', memo: '' });
            setShowAddEvent(true);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>일정 추가</span>
        </button>
      </div>

      {upcomingEvents.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {upcomingEvents.map((ev) => {
            const dDay = diffDaysKst(today, ev.date);
            return (
              <button
                key={ev.id}
                type="button"
                onClick={() => {
                  const [y, m] = ev.date.split('-').map(Number);
                  setViewYear(y);
                  setViewMonth(m);
                  setSelectedDate(ev.date);
                }}
                className="shrink-0 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:border-blue-400 flex items-center gap-2 text-xs"
              >
                <span className="font-mono font-bold text-rose-600">
                  {dDay === 0 ? 'D-Day' : `D-${dDay}`}
                </span>
                <span className="font-medium text-slate-800">{ev.title}</span>
                <span className="font-mono text-[10.5px] text-slate-400">{ev.date.slice(5)}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-8 rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => moveMonth(-1)}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-sm font-bold text-slate-900 font-mono min-w-[96px] text-center">
                {viewYear}년 {viewMonth}월
              </span>
              <button
                type="button"
                onClick={() => moveMonth(1)}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setViewYear(initY);
                setViewMonth(initM);
                setSelectedDate(today);
              }}
              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-700"
            >
              오늘로 이동
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-500">
            {WEEKDAYS.map((w, idx) => (
              <div
                key={w}
                className={`py-1 ${idx === 0 ? 'text-rose-500' : idx === 6 ? 'text-blue-500' : ''}`}
              >
                {w}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map((dateStr, idx) => {
              if (!dateStr) {
                return <div key={`empty_${idx}`} className="min-h-[72px] rounded-xl bg-slate-50/50" />;
              }
              const dayNum = parseInt(dateStr.slice(8), 10);
              const isToday = dateStr === today;
              const isSelected = dateStr === selectedDate;
              const evs = eventsByDate[dateStr] || [];
              const dls = deadlinesByDate[dateStr] || [];
              const sec = studySecByDate[dateStr] || 0;

              return (
                <button
                  key={dateStr}
                  type="button"
                  onClick={() => setSelectedDate(dateStr)}
                  className={`min-h-[72px] p-1.5 rounded-xl border text-left flex flex-col justify-between transition-colors ${
                    isSelected
                      ? 'border-blue-500 bg-blue-50/40'
                      : 'border-slate-100 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`text-[11px] font-mono font-semibold w-5 h-5 rounded-full flex items-center justify-center ${
                        isToday ? 'bg-blue-600 text-white' : 'text-slate-700'
                      }`}
                    >
                      {dayNum}
                    </span>
                    {sec > 0 && (
                      <span className="text-[9.5px] font-mono text-emerald-700 font-medium">
                        {Math.round(sec / 60)}m
                      </span>
                    )}
                  </div>

                  <div className="space-y-0.5 w-full mt-1">
                    {evs.slice(0, 2).map((ev) => (
                      <div
                        key={ev.id}
                        className="px-1 py-0.5 rounded bg-rose-50 text-rose-700 text-[9.5px] font-medium truncate"
                      >
                        {ev.title}
                      </div>
                    ))}
                    {dls.slice(0, 1).map((tb) => (
                      <div
                        key={tb.id}
                        className="px-1 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[9.5px] font-medium truncate"
                      >
                        마감: {tb.title}
                      </div>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-4 rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <div>
              <div className="text-sm font-bold font-mono text-slate-900">{selectedDate}</div>
              <div className="text-[11px] text-slate-500 mt-0.5 inline-flex items-center gap-1">
                <Clock className="w-3 h-3" />
                공부 시간 {formatDurationShort(selStudySec)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setEventForm({ date: selectedDate, title: '', type: 'exam', memo: '' });
                setShowAddEvent(true);
              }}
              className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 text-[11px] font-medium hover:bg-blue-100"
            >
              + 일정
            </button>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-slate-700">시험 · 일정 ({selEvents.length})</h3>
            {selEvents.length === 0 ? (
              <div className="text-xs text-slate-400">등록된 일정이 없습니다.</div>
            ) : (
              <div className="space-y-1.5">
                {selEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="p-2.5 rounded-xl bg-rose-50/60 border border-rose-100 flex items-start justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-rose-900">{ev.title}</div>
                      {ev.memo && <div className="text-[11px] text-rose-700/80 mt-0.5">{ev.memo}</div>}
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteEvent(ev.id)}
                      className="p-1 text-rose-400 hover:text-rose-700 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {selDeadlines.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-slate-700">교재 목표 완료일 ({selDeadlines.length})</h3>
              <div className="space-y-1.5">
                {selDeadlines.map((tb) => (
                  <button
                    key={tb.id}
                    type="button"
                    onClick={() => onOpenTextbook(tb.id)}
                    className="w-full text-left p-2.5 rounded-xl bg-indigo-50/60 border border-indigo-100 hover:border-indigo-300 flex items-center gap-2 text-xs"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                    <span className="font-medium text-indigo-900 truncate">{tb.title}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-slate-700">할 일 ({selTasks.length})</h3>
            {selTasks.length === 0 ? (
              <div className="text-xs text-slate-400">해당 날짜에 할 일이 없습니다.</div>
            ) : (
              <div className="space-y-1">
                {selTasks.map((t) => (
                  <div key={t.id} className="flex items-center gap-1.5 text-xs">
                    <CheckCircle2
                      className={`w-3.5 h-3.5 shrink-0 ${
                        t.completed ? 'text-emerald-600' : 'text-slate-300'
                      }`}
                    />
                    <span className={t.completed ? 'line-through text-slate-400 truncate' : 'text-slate-700 truncate'}>
                      {t.title}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {selSessions.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-slate-100">
              <h3 className="text-xs font-semibold text-slate-700">공부 세션 ({selSessions.length})</h3>
              {selSessions.map((s) => (
                <div key={s.id} className="flex items-center justify-between text-xs text-slate-600">
                  <span className="truncate pr-2">{s.title}</span>
                  <span className="font-mono shrink-0">{formatDurationShort(s.durationSec)}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {showAddEvent && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!eventForm.title.trim()) return;
              onAddEvent({
                date: eventForm.date || selectedDate,
                title: eventForm.title.trim(),
                type: eventForm.type,
                memo: eventForm.memo.trim(),
              });
              setShowAddEvent(false);
            }}
            className="max-w-sm w-full bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-xl"
          >
            <h3 className="text-sm font-semibold text-slate-900">일정 추가</h3>
            <input
              type="text"
              placeholder="일정 제목"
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