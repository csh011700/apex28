import React from 'react';
import { BookOpen, Play, Pause, Square, AlertTriangle } from 'lucide-react';
import {
  PERMANENT_STATE_KEY,
  TIMER_KEY,
  TEXTBOOK_ROLES,
  STAGE_META,
  formatHMS,
} from '../utils/helpers';
import {
  evaluateTextbookAllStages,
  getTextbookRoleStages,
} from '../utils/progressEngine';

export class ErrorBoundary extends React.Component {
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

export function FloatingMiniTimerBar({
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

export function TimerSwitchModal({ pendingRequest, activeTimer, elapsedSec, onSaveAndSwitch, onKeepCurrent }) {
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

export function TextbookCard({ tb, subject, coverUrl, onClick }) {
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