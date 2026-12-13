import React, { useState, useMemo } from 'react';
import {
  getKstToday,
  addDaysKst,
  diffDaysKst,
  safePct,
  formatDurationShort,
  formatMinShort,
} from '../utils/helpers';
import { evaluateTextbookProgress } from '../utils/progressEngine';

export default function DashboardView({ state }) {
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