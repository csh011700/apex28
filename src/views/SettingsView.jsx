import React, { useState } from 'react';
import { Download, Upload, Trash2, Plus, Sparkles, RotateCcw } from 'lucide-react';

export default function SettingsView({
  state,
  coverMap,
  onAddSubject,
  onUpdateSubject,
  onDeleteSubject,
  onLoadSampleData,
  onExportJson,
  onImportJson,
  onResetAll,
}) {
  const [newSubName, setNewSubName] = useState('');
  const [newSubColor, setNewSubColor] = useState('#0891B2');
  const [confirmReset, setConfirmReset] = useState(false);
  const [notice, setNotice] = useState('');

  const showNotice = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3000);
  };

  const handleAddSubject = (e) => {
    e.preventDefault();
    if (!newSubName.trim()) return;
    onAddSubject(newSubName.trim(), newSubColor);
    setNewSubName('');
    showNotice('새 과목이 추가되었습니다.');
  };

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      onImportJson(parsed);
      showNotice('백업 데이터를 성공적으로 복원했습니다.');
    } catch {
      showNotice('올바른 JSON 백업 파일이 아닙니다.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold text-slate-900">설정</h1>

      {notice && (
        <div className="rounded-xl bg-blue-50 border border-blue-200 px-3.5 py-2.5 text-xs text-blue-700 font-medium">
          {notice}
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
        <h2 className="text-sm font-semibold text-slate-900">과목 관리</h2>

        <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
          {state.subjects.map((sub) => (
            <div key={sub.id} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <input
                  type="color"
                  value={sub.color}
                  onChange={(e) => onUpdateSubject(sub.id, { color: e.target.value })}
                  className="w-7 h-7 rounded cursor-pointer border border-slate-200 bg-white p-0.5 shrink-0"
                />
                <input
                  type="text"
                  value={sub.name}
                  onChange={(e) => onUpdateSubject(sub.id, { name: e.target.value })}
                  className="flex-1 px-2.5 py-1 rounded-lg border border-transparent hover:border-slate-200 focus:border-blue-500 focus:outline-none font-medium text-slate-800"
                />
              </div>
              {state.subjects.length > 1 && (
                <button
                  type="button"
                  onClick={() => onDeleteSubject(sub.id)}
                  className="p-1.5 text-slate-400 hover:text-rose-600"
                  title="과목 삭제"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>

        <form onSubmit={handleAddSubject} className="flex items-center gap-2 pt-1">
          <input
            type="color"
            value={newSubColor}
            onChange={(e) => setNewSubColor(e.target.value)}
            className="w-8 h-8 rounded-lg cursor-pointer border border-slate-200 bg-white p-0.5 shrink-0"
          />
          <input
            type="text"
            placeholder="새 과목명 (예: 한국사)"
            value={newSubName}
            onChange={(e) => setNewSubName(e.target.value)}
            className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>추가</span>
          </button>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
        <h2 className="text-sm font-semibold text-slate-900">데이터 저장 현황 & 백업</h2>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
            <div className="text-[11px] text-slate-500">강좌 / 교재</div>
            <div className="font-mono font-bold text-slate-900 mt-0.5">
              {state.courses.length} / {state.textbooks.length}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
            <div className="text-[11px] text-slate-500">할 일</div>
            <div className="font-mono font-bold text-slate-900 mt-0.5">{state.studyTasks.length}건</div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
            <div className="text-[11px] text-slate-500">학습 세션</div>
            <div className="font-mono font-bold text-slate-900 mt-0.5">{state.studySessions.length}건</div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
            <div className="text-[11px] text-slate-500">표지 이미지</div>
            <div className="font-mono font-bold text-slate-900 mt-0.5">{Object.keys(coverMap || {}).length}장</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              onExportJson();
              showNotice('JSON 백업 파일을 내려받았습니다.');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
          >
            <Download className="w-3.5 h-3.5" />
            <span>JSON 백업 내보내기</span>
          </button>

          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>JSON 백업 불러오기</span>
            <input type="file" accept="application/json,.json" className="hidden" onChange={handleImportFile} />
          </label>

          <button
            type="button"
            onClick={() => {
              onLoadSampleData();
              showNotice('샘플 교재·할 일·학습 기록을 추가했습니다.');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-xs font-medium text-indigo-700"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>샘플 데이터 채우기</span>
          </button>
        </div>
      </section>

      <section className="rounded-2xl border border-rose-200 bg-white p-4 sm:p-5 space-y-2.5">
        <h2 className="text-sm font-semibold text-rose-700">데이터 초기화</h2>
        <p className="text-xs text-slate-500">
          브라우저에 저장된 모든 교재, 할 일, 학습 시간, 일정을 지우고 기본 5과목 커리큘럼 상태로 되돌립니다.
        </p>
        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs font-medium hover:bg-rose-100"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>전체 초기화</span>
          </button>
        ) : (
          <div className="flex items-center gap-2 pt-1">
            <span className="text-xs font-semibold text-rose-600">정말 모든 기록을 삭제할까요?</span>
            <button
              type="button"
              onClick={() => {
                onResetAll();
                setConfirmReset(false);
                showNotice('모든 데이터를 초기화했습니다.');
              }}
              className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-medium hover:bg-rose-700"
            >
              예, 초기화
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-600"
            >
              취소
            </button>
          </div>
        )}
      </section>
    </div>
  );
}