import React, { useState, useMemo } from 'react';
import { Plus, Search, Upload } from 'lucide-react';
import {
  MATH_SUB_SUBJECTS,
  UNIT_TYPES,
  resizeImageToDataUrl,
} from '../utils/helpers';
import { evaluateTextbookProgress } from '../utils/progressEngine';
import { TextbookCard } from '../components/SharedUI';

export default function TextbooksView({
  state,
  coverMap,
  onOpenTextbook,
  onAddTextbook,
}) {
  const [query, setQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [mathSubFilter, setMathSubFilter] = useState('all');

  const [showAddModal, setShowAddModal] = useState(false);
  const [tbForm, setTbForm] = useState({
    subjectId: state.subjects[0]?.id || 'sub_math',
    courseId: '',
    role: 'main',
    mathSubSubject: '대수',
    title: '',
    unitType: '쪽',
    totalAmount: '150',
    targetDate: '',
  });
  const [coverPreview, setCoverPreview] = useState('');

  const modalCourses = useMemo(
    () =>
      state.courses
        .filter((c) => c.subjectId === tbForm.subjectId)
        .sort((a, b) => (a.order || 0) - (b.order || 0)),
    [state.courses, tbForm.subjectId]
  );

  const filteredTextbooks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.textbooks.filter((tb) => {
      if (subjectFilter !== 'all' && tb.subjectId !== subjectFilter) return false;
      if (roleFilter !== 'all' && (tb.role === 'sub' ? 'sub' : 'main') !== roleFilter) return false;
      if (subjectFilter === 'sub_math' && mathSubFilter !== 'all') {
        const subKey = MATH_SUB_SUBJECTS.includes(tb.mathSubSubject) ? tb.mathSubSubject : '대수';
        if (subKey !== mathSubFilter) return false;
      }
      if (q) {
        const sub = state.subjects.find((s) => s.id === tb.subjectId);
        const crs = state.courses.find((c) => c.id === tb.courseId);
        const hay = `${tb.title} ${tb.memo || ''} ${sub?.name || ''} ${crs?.title || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [state.textbooks, state.subjects, state.courses, query, subjectFilter, roleFilter, mathSubFilter]);

  const summary = useMemo(() => {
    const total = filteredTextbooks.length;
    if (total === 0) return { total: 0, avgPct: 0, completed: 0 };
    let pctSum = 0;
    let completed = 0;
    for (const tb of filteredTextbooks) {
      const ev = evaluateTextbookProgress(tb);
      pctSum += ev.pct;
      if (ev.pct >= 100) completed += 1;
    }
    return { total, avgPct: Math.round(pctSum / total), completed };
  }, [filteredTextbooks]);

  const openAddModal = () => {
    const initialSub = subjectFilter !== 'all' ? subjectFilter : state.subjects[0]?.id || 'sub_math';
    const firstCourse = state.courses
      .filter((c) => c.subjectId === initialSub)
      .sort((a, b) => (a.order || 0) - (b.order || 0))[0];
    setTbForm({
      subjectId: initialSub,
      courseId: firstCourse?.id || '',
      role: roleFilter === 'sub' ? 'sub' : 'main',
      mathSubSubject: mathSubFilter !== 'all' ? mathSubFilter : '대수',
      title: '',
      unitType: '쪽',
      totalAmount: '150',
      targetDate: '',
    });
    setCoverPreview('');
    setShowAddModal(true);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-baseline gap-2.5">
          <h1 className="text-lg font-bold text-slate-900">교재 관리</h1>
          <span className="text-xs text-slate-500 font-mono">
            총 {summary.total}권 · 평균 {summary.avgPct}% · 완료 {summary.completed}권
          </span>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>교재 추가</span>
        </button>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-3 space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="교재명, 강좌명, 메모 검색"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs"
            />
          </div>

          <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg text-[11px]">
            {[
              { k: 'all', l: '전체' },
              { k: 'main', l: '본교재' },
              { k: 'sub', l: '부교재' },
            ].map((opt) => (
              <button
                key={opt.k}
                type="button"
                onClick={() => setRoleFilter(opt.k)}
                className={`px-2.5 py-1 rounded-md font-medium ${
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
            onClick={() => {
              setSubjectFilter('all');
              setMathSubFilter('all');
            }}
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
              onClick={() => {
                const next = subjectFilter === sub.id ? 'all' : sub.id;
                setSubjectFilter(next);
                if (next !== 'sub_math') setMathSubFilter('all');
              }}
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

        {subjectFilter === 'sub_math' && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setMathSubFilter('all')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border ${
                mathSubFilter === 'all'
                  ? 'border-blue-500 bg-blue-50 text-blue-700'
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              수학 전체
            </button>
            {MATH_SUB_SUBJECTS.map((mSub) => (
              <button
                key={mSub}
                type="button"
                onClick={() => setMathSubFilter(mSub)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border ${
                  mathSubFilter === mSub
                    ? 'border-blue-500 bg-blue-50 text-blue-700'
                    : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                {mSub}
              </button>
            ))}
          </div>
        )}
      </section>

      {filteredTextbooks.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center space-y-2">
          <div className="text-xs text-slate-400">등록된 교재가 없습니다.</div>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 text-xs font-medium hover:bg-blue-100"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>첫 교재 등록하기</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {filteredTextbooks.map((tb) => (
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

      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!tbForm.title.trim()) return;
              onAddTextbook(
                {
                  subjectId: tbForm.subjectId,
                  courseId: tbForm.courseId,
                  mathSubSubject: tbForm.subjectId === 'sub_math' ? tbForm.mathSubSubject : '',
                  role: tbForm.role,
                  title: tbForm.title.trim(),
                  unitType: tbForm.unitType,
                  totalAmount: Math.max(1, Number(tbForm.totalAmount) || 100),
                  targetDate: tbForm.targetDate,
                },
                coverPreview
              );
              setShowAddModal(false);
            }}
            className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-xl max-h-[90vh] overflow-y-auto"
          >
            <h3 className="text-sm font-semibold text-slate-900">새 교재 추가</h3>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">과목</label>
                <select
                  value={tbForm.subjectId}
                  onChange={(e) => {
                    const nextSub = e.target.value;
                    const firstCrs = state.courses
                      .filter((c) => c.subjectId === nextSub)
                      .sort((a, b) => (a.order || 0) - (b.order || 0))[0];
                    setTbForm((f) => ({
                      ...f,
                      subjectId: nextSub,
                      courseId: firstCrs?.id || '',
                    }));
                  }}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white"
                >
                  {state.subjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">연결 강좌 (선택)</label>
                <select
                  value={tbForm.courseId}
                  onChange={(e) => setTbForm((f) => ({ ...f, courseId: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white"
                >
                  <option value="">연결 없음</option>
                  {modalCourses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTbForm((f) => ({ ...f, role: 'main' }))}
                className={`p-2 rounded-xl border text-left ${
                  tbForm.role === 'main'
                    ? 'border-indigo-500 bg-indigo-50 text-indigo-800'
                    : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                <div className="text-xs font-semibold">본교재</div>
                <div className="text-[10.5px] opacity-80">예습 · 풀기 · 복습</div>
              </button>
              <button
                type="button"
                onClick={() => setTbForm((f) => ({ ...f, role: 'sub' }))}
                className={`p-2 rounded-xl border text-left ${
                  tbForm.role === 'sub'
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                    : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                <div className="text-xs font-semibold">부교재</div>
                <div className="text-[10.5px] opacity-80">풀기 · 복습</div>
              </button>
            </div>

            {tbForm.subjectId === 'sub_math' && (
              <div className="grid grid-cols-3 gap-1.5">
                {MATH_SUB_SUBJECTS.map((mSub) => (
                  <button
                    key={mSub}
                    type="button"
                    onClick={() => setTbForm((f) => ({ ...f, mathSubSubject: mSub }))}
                    className={`py-1.5 rounded-lg border text-xs font-medium ${
                      tbForm.mathSubSubject === mSub
                        ? 'border-blue-500 bg-blue-50 text-blue-700'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    {mSub}
                  </button>
                ))}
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

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">단위</label>
                <select
                  value={tbForm.unitType}
                  onChange={(e) => setTbForm((f) => ({ ...f, unitType: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white"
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
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 font-mono"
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

            <div className="flex items-center gap-3">
              {coverPreview && (
                <img src={coverPreview} alt="preview" className="w-12 h-16 object-cover rounded-lg border border-slate-200" />
              )}
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs text-slate-700 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>표지 사진 선택</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const dataUrl = await resizeImageToDataUrl(file);
                      setCoverPreview(dataUrl);
                    } catch {}
                  }}
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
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