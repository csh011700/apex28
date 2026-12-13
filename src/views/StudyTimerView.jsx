import React, { useState, useMemo } from 'react';
import { Play, Pause, Square, RotateCcw, Plus, Clock, Trash2 } from 'lucide-react';
import {
  STUDY_TYPES,
  getKstToday,
  formatHMS,
  formatDurationShort,
} from '../utils/helpers';

export default function StudyTimerView({
  state,
  activeTimer,
  elapsedSec,
  onRequestStartTimer,
  onTogglePauseTimer,
  onSaveFinishTimer,
  onDiscardTimer,
  onAddManualSession,
  onDeleteSession,
}) {
  const today = getKstToday();

  const [timerSetup, setTimerSetup] = useState({
    subjectId: state.subjects[0]?.id || 'sub_math',
    studyType: '',
    title: '',
  });
  const [finishMemo, setFinishMemo] = useState('');

  const [manualForm, setManualForm] = useState({
    date: today,
    subjectId: state.subjects[0]?.id || 'sub_math',
    studyType: '',
    title: '',
    hours: '1',
    minutes: '0',
    memo: '',
  });

  const todayTodoTasks = useMemo(
    () => state.studyTasks.filter((t) => t.date === today && !t.completed),
    [state.studyTasks, today]
  );

  const todaySessions = useMemo(
    () =>
      state.studySessions
        .filter((s) => s.date === today)
        .sort((a, b) => (b.id > a.id ? 1 : -1)),
    [state.studySessions, today]
  );

  const todayTotalSec = todaySessions.reduce((a, s) => a + s.durationSec, 0);

  const handleStartFresh = (e) => {
    e.preventDefault();
    const sub = state.subjects.find((s) => s.id === timerSetup.subjectId);
    onRequestStartTimer({
      subjectId: timerSetup.subjectId,
      taskId: '',
      studyType: timerSetup.studyType,
      title: timerSetup.title.trim() || `${sub?.name || '과목'} 집중 학습`,
    });
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    const h = Math.max(0, parseInt(manualForm.hours, 10) || 0);
    const m = Math.max(0, parseInt(manualForm.minutes, 10) || 0);
    const durationSec = h * 3600 + m * 60;
    if (durationSec <= 0) return;

    const sub = state.subjects.find((s) => s.id === manualForm.subjectId);
    onAddManualSession({
      date: manualForm.date || today,
      subjectId: manualForm.subjectId,
      studyType: manualForm.studyType,
      title: manualForm.title.trim() || `${sub?.name || '과목'} 수동 기록`,
      durationSec,
      memo: manualForm.memo.trim(),
    });
    setManualForm((f) => ({ ...f, title: '', memo: '' }));
  };

  const activeSubject = activeTimer
    ? state.subjects.find((s) => s.id === activeTimer.subjectId)
    : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-bold text-slate-900">공부 시간</h1>
        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs">
          <Clock className="w-3.5 h-3.5 text-blue-600" />
          <span className="text-slate-500">오늘 누적</span>
          <span className="font-bold text-slate-900">{formatDurationShort(todayTotalSec + (activeTimer ? elapsedSec : 0))}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
          {activeTimer ? (
            <div className="space-y-5 text-center py-2">
              <div className="flex flex-wrap items-center justify-center gap-2">
                {activeSubject && (
                  <span
                    className="px-2.5 py-0.5 rounded-full text-xs font-semibold text-white"
                    style={{ backgroundColor: activeSubject.color }}
                  >
                    {activeSubject.name}
                  </span>
                )}
                {activeTimer.studyType && (
                  <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 text-xs font-medium">
                    {activeTimer.studyType}
                  </span>
                )}
                <span className="text-xs font-semibold text-slate-700">{activeTimer.title}</span>
              </div>

              <div className="font-mono text-5xl sm:text-6xl font-bold tracking-tight text-slate-900 tabular-nums py-2">
                {formatHMS(elapsedSec)}
              </div>

              <div className="max-w-sm mx-auto">
                <input
                  type="text"
                  placeholder="종료 시 함께 남길 메모 (선택)"
                  value={finishMemo}
                  onChange={(e) => setFinishMemo(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-center"
                />
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={onTogglePauseTimer}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800"
                >
                  {activeTimer.isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  <span>{activeTimer.isRunning ? '일시정지' : '계속 측정'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSaveFinishTimer(finishMemo.trim());
                    setFinishMemo('');
                  }}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white"
                >
                  <Square className="w-3.5 h-3.5" />
                  <span>기록 저장 후 종료</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDiscardTimer();
                    setFinishMemo('');
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>폐기</span>
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleStartFresh} className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">집중 스톱워치 시작</h2>
                <span className="font-mono text-xs text-slate-400">00:00:00</span>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-medium text-slate-500">과목 선택</label>
                <div className="flex flex-wrap gap-1.5">
                  {state.subjects.map((sub) => {
                    const active = timerSetup.subjectId === sub.id;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => setTimerSetup((f) => ({ ...f, subjectId: sub.id }))}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors ${
                          active
                            ? 'border-blue-500 bg-blue-50 text-blue-700'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: sub.color }} />
                        {sub.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-medium text-slate-500">학습 유형 (선택)</label>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setTimerSetup((f) => ({ ...f, studyType: '' }))}
                    className={`px-2.5 py-1 rounded-lg border text-xs font-medium ${
                      timerSetup.studyType === ''
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    미지정
                  </button>
                  {STUDY_TYPES.map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setTimerSetup((f) => ({ ...f, studyType: st }))}
                      className={`px-2.5 py-1 rounded-lg border text-xs font-medium ${
                        timerSetup.studyType === st
                          ? 'border-blue-500 bg-blue-50 text-blue-700'
                          : 'border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="학습 제목 (비워두면 과목명으로 자동 지정)"
                  value={timerSetup.title}
                  onChange={(e) => setTimerSetup((f) => ({ ...f, title: e.target.value }))}
                  className="flex-1 px-3 py-2.5 rounded-xl border border-slate-200 text-xs"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shrink-0"
                >
                  <Play className="w-4 h-4" />
                  <span>시작</span>
                </button>
              </div>

              {todayTodoTasks.length > 0 && (
                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <div className="text-[11px] font-medium text-slate-500">오늘 미완료 할 일에서 바로 시작</div>
                  <div className="flex flex-wrap gap-1.5">
                    {todayTodoTasks.slice(0, 6).map((task) => {
                      const sub = state.subjects.find((s) => s.id === task.subjectId);
                      return (
                        <button
                          key={task.id}
                          type="button"
                          onClick={() =>
                            onRequestStartTimer({
                              subjectId: task.subjectId,
                              taskId: task.id,
                              title: task.title,
                              studyType: task.studyType || '',
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:border-blue-400 hover:bg-blue-50 text-xs text-slate-700 max-w-full"
                        >
                          {sub && (
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: sub.color }}
                            />
                          )}
                          <span className="truncate max-w-[200px]">{task.title}</span>
                          <Play className="w-3 h-3 text-blue-600 shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </form>
          )}
        </section>

        <section className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5">
          <form onSubmit={handleManualSubmit} className="space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">수동 공부 시간 추가</h2>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">날짜</label>
                <input
                  type="date"
                  value={manualForm.date}
                  onChange={(e) => setManualForm((f) => ({ ...f, date: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">과목</label>
                <select
                  value={manualForm.subjectId}
                  onChange={(e) => setManualForm((f) => ({ ...f, subjectId: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white"
                >
                  {state.subjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">시간</label>
                <input
                  type="number"
                  min="0"
                  max="23"
                  value={manualForm.hours}
                  onChange={(e) => setManualForm((f) => ({ ...f, hours: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">분</label>
                <input
                  type="number"
                  min="0"
                  max="59"
                  value={manualForm.minutes}
                  onChange={(e) => setManualForm((f) => ({ ...f, minutes: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">유형</label>
                <select
                  value={manualForm.studyType}
                  onChange={(e) => setManualForm((f) => ({ ...f, studyType: e.target.value }))}
                  className="w-full px-2 py-2 rounded-xl border border-slate-200 bg-white"
                >
                  <option value="">미지정</option>
                  {STUDY_TYPES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <input
              type="text"
              placeholder="학습 내용 (예: 학원 현강 수업)"
              value={manualForm.title}
              onChange={(e) => setManualForm((f) => ({ ...f, title: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <input
              type="text"
              placeholder="메모 (선택)"
              value={manualForm.memo}
              onChange={(e) => setManualForm((f) => ({ ...f, memo: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>시간 기록 저장</span>
            </button>
          </form>
        </section>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-xs font-semibold text-slate-900">오늘의 학습 세션 ({todaySessions.length}건)</h2>
          <span className="text-xs font-mono font-semibold text-blue-600">{formatDurationShort(todayTotalSec)}</span>
        </div>

        {todaySessions.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-400">오늘 저장된 학습 기록이 아직 없습니다.</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {todaySessions.map((sess) => {
              const sub = state.subjects.find((s) => s.id === sess.subjectId);
              return (
                <div key={sess.id} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {sub && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 text-[11px] font-medium text-slate-700">
                          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: sub.color }} />
                          {sub.name}
                        </span>
                      )}
                      {sess.studyType && (
                        <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 text-[10.5px] font-medium">
                          {sess.studyType}
                        </span>
                      )}
                      <span className="font-semibold text-slate-900 truncate">{sess.title}</span>
                      <span className="text-[10.5px] text-slate-400">
                        {sess.source === 'manual' ? '수동' : '타이머'}
                      </span>
                    </div>
                    {sess.memo && <div className="text-[11px] text-slate-500">{sess.memo}</div>}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono font-semibold text-slate-800">
                      {formatDurationShort(sess.durationSec)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteSession(sess.id)}
                      className="p-1 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}