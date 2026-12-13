import React, { useState } from 'react';
import { BookOpen, Trash2, X, ArrowLeft, Copy } from 'lucide-react';
import {
  MATH_SUB_SUBJECTS,
  UNIT_TYPES,
  STAGE_META,
  uid,
  getKstToday,
  resizeImageToDataUrl,
} from '../utils/helpers';
import {
  getTextbookRoleStages,
  evaluateTextbookAllStages,
} from '../utils/progressEngine';
import { createEmptyStages } from '../utils/storage';

export default function TextbookDetailView({
  textbook,
  subject,
  course,
  coverUrl,
  onBack,
  onUpdateTextbook,
  onDeleteTextbook,
  onSaveCover,
  onRemoveCover,
  onSendToTodayTask,
}) {
  const [activeStage, setActiveStage] = useState('solve');
  const [newItemTitle, setNewItemTitle] = useState('');
  const [bulkPrefix, setBulkPrefix] = useState('');
  const [bulkStart, setBulkStart] = useState('1');
  const [bulkEnd, setBulkEnd] = useState('20');
  const [bulkAllStages, setBulkAllStages] = useState(true);

  const [rangeStart, setRangeStart] = useState('');
  const [rangeEnd, setRangeEnd] = useState('');
  const [rangeDate, setRangeDate] = useState(getKstToday());
  const [rangeMemo, setRangeMemo] = useState('');
  const [toastMsg, setToastMsg] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const roleStages = getTextbookRoleStages(textbook.role);
  const currentStageKey = roleStages.includes(activeStage) ? activeStage : 'solve';
  const stageStats = evaluateTextbookAllStages(textbook);
  const curStageData = textbook.stages?.[currentStageKey] || { checklist: [], rangeLogs: [] };
  const curEval = stageStats[currentStageKey];

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 2500);
  };

  const updateStageData = (stageKey, updater) => {
    const prevStages = textbook.stages || createEmptyStages();
    const nextStage = updater(prevStages[stageKey] || { checklist: [], rangeLogs: [] });
    const nextStages = { ...prevStages, [stageKey]: nextStage };
    onUpdateTextbook(textbook.id, { stages: nextStages });
  };

  const handleAddChecklistItem = (e) => {
    e.preventDefault();
    if (!newItemTitle.trim()) return;
    const title = newItemTitle.trim();
    updateStageData(currentStageKey, (st) => ({
      ...st,
      checklist: [...st.checklist, { id: uid('chk'), title, completed: false, completedAt: '' }],
    }));
    setNewItemTitle('');
  };

  const handleBulkGenerate = (e) => {
    e.preventDefault();
    const s = Math.max(1, parseInt(bulkStart, 10) || 1);
    const en = Math.min(s + 199, Math.max(s, parseInt(bulkEnd, 10) || s));
    const unitLabel = bulkPrefix.trim() || textbook.unitType || '강';
    const makeItems = () =>
      Array.from({ length: en - s + 1 }, (_, i) => ({
        id: uid('chk'),
        title: `${s + i}${unitLabel}`,
        completed: false,
        completedAt: '',
      }));

    if (bulkAllStages) {
      const prevStages = textbook.stages || createEmptyStages();
      const nextStages = { ...prevStages };
      for (const sk of roleStages) {
        const existing = nextStages[sk] || { checklist: [], rangeLogs: [] };
        nextStages[sk] = { ...existing, checklist: [...existing.checklist, ...makeItems()] };
      }
      onUpdateTextbook(textbook.id, { stages: nextStages });
      showToast(`모든 단계(${roleStages.map((k) => STAGE_META[k].label).join('·')})에 ${en - s + 1}개 항목을 생성했습니다.`);
    } else {
      updateStageData(currentStageKey, (st) => ({
        ...st,
        checklist: [...st.checklist, ...makeItems()],
      }));
      showToast(`${STAGE_META[currentStageKey].label} 단계에 ${en - s + 1}개 항목을 생성했습니다.`);
    }
  };

  const handleCopySolveChecklist = () => {
    const solveItems = textbook.stages?.solve?.checklist || [];
    if (solveItems.length === 0) return;
    const copied = solveItems.map((it) => ({
      id: uid('chk'),
      title: it.title,
      completed: false,
      completedAt: '',
    }));
    updateStageData(currentStageKey, (st) => ({ ...st, checklist: copied }));
    showToast(`풀기 목차 ${copied.length}개를 가져왔습니다.`);
  };

  const handleAddRangeLog = (e) => {
    e.preventDefault();
    const a = parseInt(rangeStart, 10);
    const b = parseInt(rangeEnd, 10);
    if (!Number.isFinite(a) || !Number.isFinite(b) || a < 1 || b < 1) return;
    const start = Math.min(a, b);
    const end = Math.max(a, b);
    updateStageData(currentStageKey, (st) => ({
      ...st,
      rangeLogs: [
        { id: uid('rl'), start, end, date: rangeDate || getKstToday(), memo: rangeMemo.trim() },
        ...st.rangeLogs,
      ],
    }));
    setRangeStart('');
    setRangeEnd('');
    setRangeMemo('');
  };

  const solveChecklistCount = textbook.stages?.solve?.checklist?.length || 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>강좌 관리로 돌아가기</span>
        </button>

        {!confirmDelete ? (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs text-rose-600 hover:bg-rose-50"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>교재 삭제</span>
          </button>
        ) : (
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-rose-600 font-medium">정말 삭제할까요?</span>
            <button
              type="button"
              onClick={() => onDeleteTextbook(textbook.id)}
              className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-medium"
            >
              삭제
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs"
            >
              취소
            </button>
          </div>
        )}
      </div>

      {toastMsg && (
        <div className="rounded-xl bg-blue-50 border border-blue-200 px-3.5 py-2 text-xs text-blue-700 font-medium">
          {toastMsg}
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 flex flex-col sm:flex-row gap-5">
        <div className="w-32 shrink-0 space-y-2 mx-auto sm:mx-0">
          <div className="aspect-[3/4] rounded-xl bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center">
            {coverUrl ? (
              <img src={coverUrl} alt={textbook.title} className="w-full h-full object-cover" />
            ) : (
              <BookOpen className="w-8 h-8 text-slate-400" />
            )}
          </div>
          <div className="flex items-center gap-1">
            <label className="flex-1 text-center py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-medium text-slate-700 cursor-pointer">
              {coverUrl ? '변경' : '표지 등록'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    const dataUrl = await resizeImageToDataUrl(file);
                    onSaveCover(textbook.id, dataUrl);
                  } catch {}
                }}
              />
            </label>
            {coverUrl && (
              <button
                type="button"
                onClick={() => onRemoveCover(textbook.id)}
                className="px-2 py-1.5 rounded-lg border border-slate-200 text-[11px] text-rose-600 hover:bg-rose-50"
              >
                삭제
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {subject && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-[11px] font-medium text-slate-700">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: subject.color }} />
                {subject.name}
              </span>
            )}
            {course && <span className="text-xs text-slate-500">{course.title}</span>}
          </div>

          <input
            type="text"
            value={textbook.title}
            onChange={(e) => onUpdateTextbook(textbook.id, { title: e.target.value })}
            className="w-full text-base font-bold text-slate-900 border-b border-transparent hover:border-slate-200 focus:border-blue-500 focus:outline-none pb-1"
          />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">교재 구분</label>
              <div className="flex rounded-lg border border-slate-200 overflow-hidden">
                <button
                  type="button"
                  onClick={() => onUpdateTextbook(textbook.id, { role: 'main' })}
                  className={`flex-1 py-1.5 text-[11px] font-medium ${
                    textbook.role !== 'sub'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  본교재
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateTextbook(textbook.id, { role: 'sub' });
                    if (activeStage === 'preview') setActiveStage('solve');
                  }}
                  className={`flex-1 py-1.5 text-[11px] font-medium ${
                    textbook.role === 'sub'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  부교재
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-slate-500 mb-1">단위 / 총 분량</label>
              <div className="flex gap-1">
                <select
                  value={textbook.unitType}
                  onChange={(e) => onUpdateTextbook(textbook.id, { unitType: e.target.value })}
                  className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                >
                  {UNIT_TYPES.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="1"
                  value={textbook.totalAmount}
                  onChange={(e) =>
                    onUpdateTextbook(textbook.id, { totalAmount: Math.max(1, Number(e.target.value) || 1) })
                  }
                  className="w-full px-2 py-1.5 rounded-lg border border-slate-200 font-mono text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-slate-500 mb-1">목표 완료일</label>
              <input
                type="date"
                value={textbook.targetDate || ''}
                onChange={(e) => onUpdateTextbook(textbook.id, { targetDate: e.target.value })}
                className="w-full px-2 py-1.5 rounded-lg border border-slate-200 font-mono text-xs"
              />
            </div>

            {textbook.subjectId === 'sub_math' && (
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">수학 세부 과목</label>
                <select
                  value={textbook.mathSubSubject || '대수'}
                  onChange={(e) => onUpdateTextbook(textbook.id, { mathSubSubject: e.target.value })}
                  className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                >
                  {MATH_SUB_SUBJECTS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div>
            <label className="block text-[11px] text-slate-500 mb-1">메모</label>
            <input
              type="text"
              placeholder="학습 전략, 오답 주의사항 등"
              value={textbook.memo || ''}
              onChange={(e) => onUpdateTextbook(textbook.id, { memo: e.target.value })}
              className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs"
            />
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-1.5">
            {roleStages.map((sk) => {
              const active = currentStageKey === sk;
              const pct = Math.round(stageStats[sk].pct);
              return (
                <button
                  key={sk}
                  type="button"
                  onClick={() => setActiveStage(sk)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-blue-50 text-blue-700 border border-blue-500'
                      : 'bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {STAGE_META[sk].label} <span className="font-mono ml-1">({pct}%)</span>
                </button>
              );
            })}
          </div>
          <div className="text-xs text-slate-500 font-mono">
            {curEval.completedAmount} / {curEval.totalAmount}
            {curEval.mode === 'checklist' ? '항목' : textbook.unitType}
            {curEval.reviewCount > 0 && (
              <span className="ml-2 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-sans font-medium">
                복습 {curEval.reviewCount}회
              </span>
            )}
          </div>
        </div>

        <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full rounded-full transition-all"
            style={{
              width: `${Math.round(curEval.pct)}%`,
              backgroundColor: STAGE_META[currentStageKey].color,
            }}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-1">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-900">
                {STAGE_META[currentStageKey].label} 목차 / 체크리스트 ({curStageData.checklist.length})
              </h3>
              {currentStageKey !== 'solve' && curStageData.checklist.length === 0 && solveChecklistCount > 0 && (
                <button
                  type="button"
                  onClick={handleCopySolveChecklist}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 text-[11px] font-medium hover:bg-blue-100"
                >
                  <Copy className="w-3 h-3" />
                  <span>풀기 목차 가져오기</span>
                </button>
              )}
            </div>

            <form onSubmit={handleAddChecklistItem} className="flex gap-1.5">
              <input
                type="text"
                placeholder="개별 항목 추가 (예: 1강 극한)"
                value={newItemTitle}
                onChange={(e) => setNewItemTitle(e.target.value)}
                className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
              >
                추가
              </button>
            </form>

            <form onSubmit={handleBulkGenerate} className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2">
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <input
                  type="number"
                  min="1"
                  value={bulkStart}
                  onChange={(e) => setBulkStart(e.target.value)}
                  className="w-16 px-2 py-1 rounded-lg border border-slate-200 bg-white font-mono"
                />
                <span className="text-slate-400">~</span>
                <input
                  type="number"
                  min="1"
                  value={bulkEnd}
                  onChange={(e) => setBulkEnd(e.target.value)}
                  className="w-16 px-2 py-1 rounded-lg border border-slate-200 bg-white font-mono"
                />
                <input
                  type="text"
                  placeholder={textbook.unitType}
                  value={bulkPrefix}
                  onChange={(e) => setBulkPrefix(e.target.value)}
                  className="w-20 px-2 py-1 rounded-lg border border-slate-200 bg-white"
                />
                <button
                  type="submit"
                  className="ml-auto px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-slate-700 font-medium hover:bg-slate-100"
                >
                  일괄 생성
                </button>
              </div>
              <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={bulkAllStages}
                  onChange={(e) => setBulkAllStages(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>모든 단계에 목차 함께 생성 (완료 체크는 단계별 독립)</span>
              </label>
            </form>

            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl">
              {curStageData.checklist.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-400">
                  등록된 목차가 없습니다. 목차를 추가하거나 오른쪽에서 구간을 기록하세요.
                </div>
              ) : (
                curStageData.checklist.map((item) => (
                  <div key={item.id} className="px-3 py-2 flex items-center justify-between gap-2 hover:bg-slate-50">
                    <label className="flex items-center gap-2 min-w-0 flex-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.completed}
                        onChange={() => {
                          const today = getKstToday();
                          updateStageData(currentStageKey, (st) => ({
                            ...st,
                            checklist: st.checklist.map((c) =>
                              c.id === item.id
                                ? { ...c, completed: !c.completed, completedAt: !c.completed ? today : '' }
                                : c
                            ),
                          }));
                        }}
                        className="rounded border-slate-300"
                      />
                      <span
                        className={`text-xs truncate ${
                          item.completed ? 'line-through text-slate-400' : 'text-slate-800'
                        }`}
                      >
                        {item.title}
                      </span>
                    </label>
                    <div className="flex items-center gap-1 shrink-0">
                      {item.completedAt && (
                        <span className="text-[10px] font-mono text-slate-400">{item.completedAt.slice(5)}</span>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          onSendToTodayTask({
                            subjectId: textbook.subjectId,
                            courseId: textbook.courseId,
                            textbookId: textbook.id,
                            studyType: STAGE_META[currentStageKey].studyType,
                            title: `[${STAGE_META[currentStageKey].label}] ${textbook.title} - ${item.title}`,
                          });
                          showToast('오늘의 할 일에 추가되었습니다.');
                        }}
                        className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 text-[10.5px] font-medium hover:bg-blue-100"
                      >
                        + 오늘 할 일
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateStageData(currentStageKey, (st) => ({
                            ...st,
                            checklist: st.checklist.filter((c) => c.id !== item.id),
                          }))
                        }
                        className="p-1 text-slate-400 hover:text-rose-600"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-slate-900">
              {STAGE_META[currentStageKey].label} 구간 기록 ({textbook.unitType} 기준 · 비중복 자동 병합)
            </h3>

            <form onSubmit={handleAddRangeLog} className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2">
              <div className="grid grid-cols-3 gap-2 text-xs">
                <input
                  type="number"
                  min="1"
                  placeholder={`시작 ${textbook.unitType}`}
                  value={rangeStart}
                  onChange={(e) => setRangeStart(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-mono"
                />
                <input
                  type="number"
                  min="1"
                  placeholder={`끝 ${textbook.unitType}`}
                  value={rangeEnd}
                  onChange={(e) => setRangeEnd(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-mono"
                />
                <input
                  type="date"
                  value={rangeDate}
                  onChange={(e) => setRangeDate(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-mono"
                />
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  placeholder="메모 (선택)"
                  value={rangeMemo}
                  onChange={(e) => setRangeMemo(e.target.value)}
                  className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                />
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
                >
                  구간 기록
                </button>
              </div>
            </form>

            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl">
              {curStageData.rangeLogs.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-400">아직 기록된 학습 구간이 없습니다.</div>
              ) : (
                curStageData.rangeLogs.map((lg) => (
                  <div key={lg.id} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <span className="font-mono font-semibold text-slate-800">
                        {lg.start} ~ {lg.end} {textbook.unitType}
                      </span>
                      <span className="ml-2 font-mono text-[11px] text-slate-400">{lg.date}</span>
                      {lg.memo && <span className="ml-2 text-slate-500">{lg.memo}</span>}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        updateStageData(currentStageKey, (st) => ({
                          ...st,
                          rangeLogs: st.rangeLogs.filter((r) => r.id !== lg.id),
                        }))
                      }
                      className="p-1 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}