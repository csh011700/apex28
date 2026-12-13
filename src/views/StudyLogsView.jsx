import React, { useState, useMemo } from 'react';
import { Search, Trash2, Edit3, X, Check } from 'lucide-react';
import {
  STUDY_TYPES,
  formatDurationShort,
} from '../utils/helpers';

export default function StudyLogsView({
  state,
  onUpdateSession,
  onDeleteSession,
}) {
  const [query, setQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');

  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({
    date: '',
    subjectId: '',
    studyType: '',
    title: '',
    minutes: '30',
    memo: '',
  });

  const filteredSessions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.studySessions
      .filter((s) => {
        if (subjectFilter !== 'all' && s.subjectId !== subjectFilter) return false;
        if (typeFilter === '__none__' && s.studyType) return false;
        if (typeFilter !== 'all' && typeFilter !== '__none__' && s.studyType !== typeFilter) return false;
        if (sourceFilter !== 'all' && s.source !== sourceFilter) return false;
        if (q) {
          const hay = `${s.title} ${s.memo || ''} ${s.date}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (b.date !== a.date ? (b.date > a.date ? 1 : -1) : b.id > a.id ? 1 : -1));
  }, [state.studySessions, query, subjectFilter, typeFilter, sourceFilter]);

  const groupedByDate = useMemo(() => {
    const groups = [];
    const map = {};
    for (const s of filteredSessions) {
      if (!map[s.date]) {
        map[s.date] = { date: s.date, totalSec: 0, items: [] };
        groups.push(map[s.date]);
      }
      map[s.date].totalSec += s.durationSec;
      map[s.date].items.push(s);
    }
    return groups;
  }, [filteredSessions]);

  const totalSec = filteredSessions.reduce((a, s) => a + s.durationSec, 0);
  const avgSec = filteredSessions.length > 0 ? Math.round(totalSec / filteredSessions.length) : 0;

  const startEdit = (sess) => {
    setEditingId(sess.id);
    setEditForm({
      date: sess.date,
      subjectId: sess.subjectId,
      studyType: sess.studyType || '',
      title: sess.title,
      minutes: String(Math.max(1, Math.round(sess.durationSec / 60))),
      memo: sess.memo || '',
    });
  };

  const saveEdit = () => {
    if (!editingId) return;
    const mins = Math.max(1, parseInt(editForm.minutes, 10) || 1);
    onUpdateSession(editingId, {
      date: editForm.date,
      subjectId: editForm.subjectId,
      studyType: editForm.studyType,
      title: editForm.title.trim() || '학습 세션',
      durationSec: mins * 60,
      memo: editForm.memo.trim(),
    });
    setEditingId(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-bold text-slate-900">학습 기록</h1>
        <div className="flex items-center gap-3 text-xs text-slate-600">
          <span>
            총 <strong className="text-slate-900">{formatDurationShort(totalSec)}</strong>
          </span>
          <span>
            세션 <strong className="font-mono text-slate-900">{filteredSessions.length}건</strong>
          </span>
          <span>
            평균 <strong className="text-slate-900">{formatDurationShort(avgSec)}</strong>
          </span>
        </div>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-3 space-y-2.5">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
          <div className="relative sm:col-span-2">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="제목, 메모, 날짜 검색"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
          >
            <option value="all">모든 학습 유형</option>
            {STUDY_TYPES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
            <option value="__none__">유형 미지정</option>
          </select>

          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
          >
            <option value="all">모든 입력 방식</option>
            <option value="timer">타이머 측정</option>
            <option value="manual">수동 입력</option>
          </select>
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
            전체 과목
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
      </section>

      {groupedByDate.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-400">
          조건에 맞는 학습 기록이 없습니다.
        </div>
      ) : (
        <div className="space-y-3">
          {groupedByDate.map((grp) => (
            <section key={grp.date} className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between text-xs">
                <span className="font-mono font-semibold text-slate-800">{grp.date}</span>
                <span className="font-mono font-semibold text-blue-600">
                  합계 {formatDurationShort(grp.totalSec)} ({grp.items.length}건)
                </span>
              </div>

              <div className="divide-y divide-slate-100">
                {grp.items.map((sess) => {
                  const sub = state.subjects.find((s) => s.id === sess.subjectId);
                  const isEditing = editingId === sess.id;

                  if (isEditing) {
                    return (
                      <div key={sess.id} className="p-3.5 bg-blue-50/40 space-y-2 text-xs">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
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
                            {state.subjects.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name}
                              </option>
                            ))}
                          </select>
                          <select
                            value={editForm.studyType}
                            onChange={(e) => setEditForm((f) => ({ ...f, studyType: e.target.value }))}
                            className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white"
                          >
                            <option value="">유형 미지정</option>
                            {STUDY_TYPES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              min="1"
                              value={editForm.minutes}
                              onChange={(e) => setEditForm((f) => ({ ...f, minutes: e.target.value }))}
                              className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-white font-mono"
                            />
                            <span className="text-slate-500">분</span>
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={editForm.title}
                            onChange={(e) => setEditForm((f) => ({ ...f, title: e.target.value }))}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                            placeholder="제목"
                          />
                          <input
                            type="text"
                            value={editForm.memo}
                            onChange={(e) => setEditForm((f) => ({ ...f, memo: e.target.value }))}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                            placeholder="메모"
                          />
                        </div>
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-slate-600"
                          >
                            <X className="w-3.5 h-3.5" />
                            취소
                          </button>
                          <button
                            type="button"
                            onClick={saveEdit}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-blue-600 text-white font-medium"
                          >
                            <Check className="w-3.5 h-3.5" />
                            저장
                          </button>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div key={sess.id} className="px-4 py-3 flex items-center justify-between gap-3 text-xs hover:bg-slate-50/70">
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
                          onClick={() => startEdit(sess)}
                          className="p-1 text-slate-400 hover:text-blue-600"
                          title="수정"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSession(sess.id)}
                          className="p-1 text-slate-400 hover:text-rose-600"
                          title="삭제"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}