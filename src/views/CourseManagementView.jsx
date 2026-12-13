import React, { useState, useMemo } from 'react';
import { Plus, Upload } from 'lucide-react';
import {
  MATH_SUB_SUBJECTS,
  UNIT_TYPES,
  resizeImageToDataUrl,
} from '../utils/helpers';
import { TextbookCard } from '../components/SharedUI';

export default function CourseManagementView({
  state,
  coverMap,
  selectedSubjectId,
  setSelectedSubjectId,
  selectedInstructorId,
  setSelectedInstructorId,
  selectedCourseId,
  setSelectedCourseId,
  selectedMathSubSubject,
  setSelectedMathSubSubject,
  onAddInstructor,
  onAddCourse,
  onAddTextbook,
  onOpenTextbook,
}) {
  const [roleFilter, setRoleFilter] = useState('all');
  const [showAddInst, setShowAddInst] = useState(false);
  const [newInstName, setNewInstName] = useState('');

  const [showAddCourse, setShowAddCourse] = useState(false);
  const [courseForm, setCourseForm] = useState({ title: '', seasonLabel: '', periodLabel: '' });

  const [showAddTb, setShowAddTb] = useState(false);
  const [tbForm, setTbForm] = useState({
    title: '',
    role: 'main',
    unitType: '쪽',
    totalAmount: '150',
    targetDate: '',
    mathSubSubject: '대수',
  });
  const [tbCoverPreview, setTbCoverPreview] = useState('');

  const isMathSubject = selectedSubjectId === 'sub_math';

  const subjectInstructors = useMemo(
    () => state.instructors.filter((i) => i.subjectId === selectedSubjectId),
    [state.instructors, selectedSubjectId]
  );

  const currentInstructor =
    subjectInstructors.find((i) => i.id === selectedInstructorId) || subjectInstructors[0] || null;

  const instructorCourses = useMemo(() => {
    if (!currentInstructor) return [];
    return state.courses
      .filter((c) => c.instructorId === currentInstructor.id)
      .sort((a, b) => (a.order || 0) - (b.order || 0));
  }, [state.courses, currentInstructor]);

  const currentCourse =
    instructorCourses.find((c) => c.id === selectedCourseId) || instructorCourses[0] || null;

  const allCourseTextbooks = useMemo(() => {
    if (!currentCourse) return [];
    return state.textbooks.filter((tb) => tb.courseId === currentCourse.id);
  }, [state.textbooks, currentCourse]);

  const mathSubCounts = useMemo(() => {
    const counts = { 대수: 0, '미적분Ⅰ': 0, 확통: 0 };
    if (!isMathSubject) return counts;
    for (const tb of allCourseTextbooks) {
      const k = MATH_SUB_SUBJECTS.includes(tb.mathSubSubject) ? tb.mathSubSubject : '대수';
      counts[k] = (counts[k] || 0) + 1;
    }
    return counts;
  }, [isMathSubject, allCourseTextbooks]);

  const courseTextbooks = useMemo(() => {
    let list = allCourseTextbooks;
    if (isMathSubject) {
      list = list.filter(
        (tb) =>
          (MATH_SUB_SUBJECTS.includes(tb.mathSubSubject) ? tb.mathSubSubject : '대수') ===
          selectedMathSubSubject
      );
    }
    if (roleFilter !== 'all') {
      list = list.filter((tb) => (tb.role === 'sub' ? 'sub' : 'main') === roleFilter);
    }
    return list;
  }, [allCourseTextbooks, isMathSubject, selectedMathSubSubject, roleFilter]);

  const handleSelectSubject = (subId) => {
    setSelectedSubjectId(subId);
    const firstInst = state.instructors.find((i) => i.subjectId === subId);
    if (firstInst) {
      setSelectedInstructorId(firstInst.id);
      const firstCrs = state.courses
        .filter((c) => c.instructorId === firstInst.id)
        .sort((a, b) => (a.order || 0) - (b.order || 0))[0];
      if (firstCrs) setSelectedCourseId(firstCrs.id);
    }
  };

  const handleSelectInstructor = (instId) => {
    setSelectedInstructorId(instId);
    const firstCrs = state.courses
      .filter((c) => c.instructorId === instId)
      .sort((a, b) => (a.order || 0) - (b.order || 0))[0];
    if (firstCrs) setSelectedCourseId(firstCrs.id);
  };

  const courseBtnClass = (active) =>
    `w-full px-3 py-2 rounded-lg border text-xs font-medium text-center transition-colors truncate ${
      active
        ? 'bg-blue-50 border-blue-500 text-blue-700'
        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
    }`;

  const renderCurriculumDiagram = () => {
    if (!currentInstructor) {
      return <div className="text-xs text-slate-400 py-2">등록된 강사가 없습니다.</div>;
    }
    const mode = currentInstructor.curriculumMode;

    if (mode === 'math_ldj_seasons') {
      return (
        <div className="overflow-x-auto pb-1">
          <div className="flex items-center gap-2 min-w-[480px]">
            {instructorCourses.map((crs, idx) => (
              <React.Fragment key={crs.id}>
                <div className="flex-1 min-w-[130px]">
                  <button
                    type="button"
                    onClick={() => setSelectedCourseId(crs.id)}
                    className={courseBtnClass(currentCourse?.id === crs.id)}
                  >
                    {crs.title}
                  </button>
                </div>
                {idx < instructorCourses.length - 1 && (
                  <div className="w-4 h-px bg-slate-300 shrink-0" />
                )}
              </React.Fragment>
            ))}
          </div>
        </div>
      );
    }

    if (mode === 'kor_kdw_5col') {
      const mainRow = instructorCourses.filter((c) => c.row !== 'parallel');
      const parallelRow = instructorCourses.filter((c) => c.row === 'parallel');
      return (
        <div className="overflow-x-auto pb-1">
          <div className="min-w-[600px] space-y-2">
            <div className="grid grid-cols-5 gap-2 items-center">
              {mainRow.map((crs, idx) => (
                <div key={crs.id} className="relative flex items-center">
                  <button
                    type="button"
                    onClick={() => setSelectedCourseId(crs.id)}
                    className={courseBtnClass(currentCourse?.id === crs.id)}
                    title={crs.title}
                  >
                    {crs.title}
                  </button>
                  {idx < mainRow.length - 1 && (
                    <span className="w-2 h-px bg-slate-300 absolute -right-2 top-1/2" />
                  )}
                </div>
              ))}
            </div>
            {parallelRow.length > 0 && (
              <div className="grid grid-cols-5 gap-2">
                {parallelRow.map((crs) => (
                  <div key={crs.id} className="col-start-2 col-span-4">
                    <button
                      type="button"
                      onClick={() => setSelectedCourseId(crs.id)}
                      className={courseBtnClass(currentCourse?.id === crs.id)}
                    >
                      {crs.title}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      );
    }

    if (mode === 'season_grid') {
      return (
        <div className="overflow-x-auto pb-1">
          <div className="flex items-stretch gap-2 min-w-[540px]">
            {instructorCourses.map((crs, idx) => (
              <React.Fragment key={crs.id}>
                <div className="flex-1 min-w-[110px] flex flex-col gap-1">
                  <div className="text-[10.5px] text-slate-500 text-center font-medium truncate">
                    {crs.seasonLabel || `단계 ${idx + 1}`}
                    {crs.periodLabel ? ` · ${crs.periodLabel}` : ''}
                    {crs.weekLabel ? ` (${crs.weekLabel})` : ''}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedCourseId(crs.id)}
                    className={courseBtnClass(currentCourse?.id === crs.id)}
                    title={crs.title}
                  >
                    {crs.title}
                  </button>
                </div>
                {idx < instructorCourses.length - 1 && (
                  <div className="w-3 h-px bg-slate-300 self-end mb-4 shrink-0" />
                )}
              </React.Fragment>
            ))}
          </div>
        </div>
      );
    }

    return (
      <div className="overflow-x-auto pb-1">
        <div className="flex items-center gap-2 min-w-[460px]">
          {instructorCourses.map((crs, idx) => (
            <React.Fragment key={crs.id}>
              <div className="flex-1 min-w-[115px]">
                <button
                  type="button"
                  onClick={() => setSelectedCourseId(crs.id)}
                  className={courseBtnClass(currentCourse?.id === crs.id)}
                >
                  {crs.title}
                </button>
              </div>
              {idx < instructorCourses.length - 1 && (
                <div className="w-4 h-px bg-slate-300 shrink-0" />
              )}
            </React.Fragment>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-lg font-bold text-slate-900">강좌 관리</h1>
        <button
          type="button"
          onClick={() => {
            setCourseForm({ title: '', seasonLabel: '', periodLabel: '' });
            setShowAddCourse(true);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>강좌 추가</span>
        </button>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {state.subjects.map((sub) => {
          const active = sub.id === selectedSubjectId;
          return (
            <button
              key={sub.id}
              type="button"
              onClick={() => handleSelectSubject(sub.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-medium shrink-0 transition-colors ${
                active
                  ? 'border-slate-300 bg-white text-slate-900 shadow-xs'
                  : 'border-transparent bg-transparent text-slate-600 hover:bg-white/70'
              }`}
            >
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: sub.color }} />
              <span>{sub.name}</span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {subjectInstructors.length === 1 ? (
            <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-xs font-semibold text-slate-800">
              {subjectInstructors[0].name}
            </span>
          ) : (
            subjectInstructors.map((inst) => (
              <button
                key={inst.id}
                type="button"
                onClick={() => handleSelectInstructor(inst.id)}
                className={`px-3 py-1 rounded-lg text-xs font-medium border transition-colors ${
                  currentInstructor?.id === inst.id
                    ? 'border-blue-500 bg-blue-50 text-blue-700'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {inst.name}
              </button>
            ))
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            setNewInstName('');
            setShowAddInst(true);
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs text-slate-600 hover:bg-slate-50 shrink-0"
        >
          <Plus className="w-3 h-3" />
          <span>강사 추가</span>
        </button>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-4">
        {renderCurriculumDiagram()}
      </section>

      {isMathSubject && currentCourse && (
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {MATH_SUB_SUBJECTS.map((subName) => {
            const active = selectedMathSubSubject === subName;
            return (
              <button
                key={subName}
                type="button"
                onClick={() => setSelectedMathSubSubject(subName)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border text-xs font-medium shrink-0 transition-colors ${
                  active
                    ? 'border-blue-500 bg-blue-50 text-blue-700'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span>{subName}</span>
                <span className="font-mono text-[10.5px] opacity-75">({mathSubCounts[subName] || 0})</span>
              </button>
            );
          })}
        </div>
      )}

      {currentCourse && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                {currentCourse.title}
                {isMathSubject && (
                  <span className="ml-1.5 text-blue-600 font-medium">· {selectedMathSubSubject}</span>
                )}
              </h2>
              <span className="text-xs text-slate-400">교재 {courseTextbooks.length}권</span>
            </div>

            <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg">
              {[
                { key: 'all', label: '전체' },
                { key: 'main', label: '본교재' },
                { key: 'sub', label: '부교재' },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setRoleFilter(opt.key)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                    roleFilter === opt.key
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {courseTextbooks.map((tb) => (
              <TextbookCard
                key={tb.id}
                tb={tb}
                subject={state.subjects.find((s) => s.id === tb.subjectId)}
                coverUrl={tb.coverImageId ? coverMap[tb.coverImageId] : ''}
                onClick={() => onOpenTextbook(tb.id)}
              />
            ))}

            <button
              type="button"
              onClick={() => {
                setTbForm({
                  title: '',
                  role: roleFilter === 'sub' ? 'sub' : 'main',
                  unitType: '쪽',
                  totalAmount: '150',
                  targetDate: '',
                  mathSubSubject: isMathSubject ? selectedMathSubSubject : '',
                });
                setTbCoverPreview('');
                setShowAddTb(true);
              }}
              className="rounded-xl border border-dashed border-slate-300 bg-white hover:border-blue-400 hover:bg-blue-50/30 transition-colors flex flex-col items-center justify-center gap-2 min-h-[220px] text-slate-500"
            >
              <Plus className="w-6 h-6" />
              <span className="text-xs font-medium">교재 추가</span>
            </button>
          </div>
        </section>
      )}

      {showAddInst && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newInstName.trim()) return;
              onAddInstructor(selectedSubjectId, newInstName.trim());
              setShowAddInst(false);
            }}
            className="max-w-sm w-full bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-xl"
          >
            <h3 className="text-sm font-semibold text-slate-900">강사 추가</h3>
            <input
              type="text"
              placeholder="강사 이름"
              value={newInstName}
              onChange={(e) => setNewInstName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              autoFocus
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddInst(false)}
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

      {showAddCourse && currentInstructor && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!courseForm.title.trim()) return;
              onAddCourse({
                subjectId: selectedSubjectId,
                instructorId: currentInstructor.id,
                title: courseForm.title.trim(),
                seasonLabel: courseForm.seasonLabel.trim(),
                periodLabel: courseForm.periodLabel.trim(),
              });
              setShowAddCourse(false);
            }}
            className="max-w-sm w-full bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-xl"
          >
            <h3 className="text-sm font-semibold text-slate-900">강좌 추가 ({currentInstructor.name})</h3>
            <input
              type="text"
              placeholder="강좌명"
              value={courseForm.title}
              onChange={(e) => setCourseForm((f) => ({ ...f, title: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              autoFocus
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="시즌 (선택)"
                value={courseForm.seasonLabel}
                onChange={(e) => setCourseForm((f) => ({ ...f, seasonLabel: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
              <input
                type="text"
                placeholder="기간 (예: 3~4월)"
                value={courseForm.periodLabel}
                onChange={(e) => setCourseForm((f) => ({ ...f, periodLabel: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddCourse(false)}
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

      {showAddTb && currentCourse && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!tbForm.title.trim()) return;
              onAddTextbook(
                {
                  subjectId: selectedSubjectId,
                  courseId: currentCourse.id,
                  mathSubSubject: isMathSubject ? tbForm.mathSubSubject || selectedMathSubSubject : '',
                  role: tbForm.role,
                  title: tbForm.title.trim(),
                  unitType: tbForm.unitType,
                  totalAmount: Math.max(1, Number(tbForm.totalAmount) || 100),
                  targetDate: tbForm.targetDate,
                },
                tbCoverPreview
              );
              setShowAddTb(false);
            }}
            className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-xl max-h-[90vh] overflow-y-auto"
          >
            <h3 className="text-sm font-semibold text-slate-900">교재 추가 ({currentCourse.title})</h3>

            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-slate-500">교재 구분</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTbForm((f) => ({ ...f, role: 'main' }))}
                  className={`p-2.5 rounded-xl border text-left transition-colors ${
                    tbForm.role === 'main'
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-800'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-semibold">본교재</div>
                  <div className="text-[10.5px] opacity-80">예습 · 풀기 · 복습</div>
                </button>
                <button
                  type="button"
                  onClick={() => setTbForm((f) => ({ ...f, role: 'sub' }))}
                  className={`p-2.5 rounded-xl border text-left transition-colors ${
                    tbForm.role === 'sub'
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-semibold">부교재</div>
                  <div className="text-[10.5px] opacity-80">풀기 · 복습</div>
                </button>
              </div>
            </div>

            {isMathSubject && (
              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-slate-500">수학 세부 과목</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {MATH_SUB_SUBJECTS.map((subName) => (
                    <button
                      key={subName}
                      type="button"
                      onClick={() => setTbForm((f) => ({ ...f, mathSubSubject: subName }))}
                      className={`py-1.5 rounded-lg border text-xs font-medium ${
                        tbForm.mathSubSubject === subName
                          ? 'border-blue-500 bg-blue-50 text-blue-700'
                          : 'border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      {subName}
                    </button>
                  ))}
                </div>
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

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">단위</label>
                <select
                  value={tbForm.unitType}
                  onChange={(e) => setTbForm((f) => ({ ...f, unitType: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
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
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono"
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

            <div>
              <label className="block text-[11px] text-slate-500 mb-1">표지 사진 (IndexedDB 저장)</label>
              <div className="flex items-center gap-3">
                {tbCoverPreview && (
                  <img src={tbCoverPreview} alt="preview" className="w-12 h-16 object-cover rounded-lg border border-slate-200" />
                )}
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs text-slate-700 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>이미지 선택</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        const dataUrl = await resizeImageToDataUrl(file);
                        setTbCoverPreview(dataUrl);
                      } catch {}
                    }}
                  />
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddTb(false)}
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