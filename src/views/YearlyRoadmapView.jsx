import React, { useState, useMemo, useCallback } from 'react';
import { BookOpen, Plus, X, Target } from 'lucide-react';
import {
  EVENT_TYPES,
  TEXTBOOK_ROLES,
  STAGE_META,
  getKstToday,
} from '../utils/helpers';
import {
  predictTextbookProgress,
  predictCourseProgress,
  evaluateTextbookAllStages,
  getTextbookRoleStages,
} from '../utils/progressEngine';

export default function YearlyRoadmapView({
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