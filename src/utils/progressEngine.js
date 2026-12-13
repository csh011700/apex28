import {
    TEXTBOOK_ROLES,
    safePct,
    getKstToday,
    addDaysKst,
    diffDaysKst,
  } from './helpers';
  
  export function computeRangeCoverage(rangeLogs = [], totalAmount = 100, upToDate = null) {
    const validLogs = (Array.isArray(rangeLogs) ? rangeLogs : [])
      .filter((lg) => lg && (!upToDate || String(lg.date || '') <= upToDate))
      .map((lg) => {
        const a = Math.max(1, Math.floor(Number(lg.start) || 1));
        const b = Math.max(1, Math.floor(Number(lg.end) || 1));
        return { start: Math.min(a, b), end: Math.max(a, b), date: lg.date || '' };
      })
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  
    let merged = [];
    let reviewCount = 0;
  
    const mergeIntervals = (intervals) => {
      if (intervals.length === 0) return [];
      const sorted = [...intervals].sort((x, y) => x[0] - y[0]);
      const res = [sorted[0]];
      for (let i = 1; i < sorted.length; i++) {
        const last = res[res.length - 1];
        const cur = sorted[i];
        if (cur[0] <= last[1] + 1) {
          last[1] = Math.max(last[1], cur[1]);
        } else {
          res.push([cur[0], cur[1]]);
        }
      }
      return res;
    };
  
    const countUnits = (intervals) =>
      intervals.reduce((acc, [s, e]) => acc + Math.max(0, e - s + 1), 0);
  
    for (const lg of validLogs) {
      const prevUnits = countUnits(merged);
      const nextMerged = mergeIntervals([...merged, [lg.start, lg.end]]);
      const nextUnits = countUnits(nextMerged);
      if (nextUnits === prevUnits) {
        reviewCount += 1;
      }
      merged = nextMerged;
    }
  
    const total = Math.max(1, Number(totalAmount) || 1);
    const uniqueAmount = Math.min(total, countUnits(merged));
    const pct = safePct(uniqueAmount, total);
    return { uniqueAmount, totalAmount: total, pct, reviewCount };
  }
  
  export function evaluateStageProgress(stageObj, totalAmount = 100, upToDate = null) {
    const checklist = Array.isArray(stageObj?.checklist) ? stageObj.checklist : [];
    const rangeLogs = Array.isArray(stageObj?.rangeLogs) ? stageObj.rangeLogs : [];
  
    if (checklist.length > 0) {
      const completed = checklist.filter(
        (it) => it.completed && (!upToDate || (it.completedAt && it.completedAt <= upToDate))
      ).length;
      const pct = safePct(completed, checklist.length);
      return {
        mode: 'checklist',
        completedAmount: completed,
        totalAmount: checklist.length,
        pct,
        reviewCount: 0,
      };
    }
  
    const cov = computeRangeCoverage(rangeLogs, totalAmount, upToDate);
    return {
      mode: 'range',
      completedAmount: cov.uniqueAmount,
      totalAmount: cov.totalAmount,
      pct: cov.pct,
      reviewCount: cov.reviewCount,
    };
  }
  
  export function getTextbookRoleStages(role) {
    return role === 'sub' ? TEXTBOOK_ROLES.sub.stages : TEXTBOOK_ROLES.main.stages;
  }
  
  export function evaluateTextbookAllStages(tb, upToDate = null) {
    const stages = tb?.stages || {
      preview: { checklist: [], rangeLogs: [] },
      solve: { checklist: tb?.checklist || [], rangeLogs: tb?.rangeLogs || [] },
      review: { checklist: [], rangeLogs: [] },
    };
    return {
      preview: evaluateStageProgress(stages.preview, tb?.totalAmount || 100, upToDate),
      solve: evaluateStageProgress(stages.solve, tb?.totalAmount || 100, upToDate),
      review: evaluateStageProgress(stages.review, tb?.totalAmount || 100, upToDate),
    };
  }
  
  export function evaluateTextbookProgress(tb, upToDate = null) {
    const stageSolve = tb?.stages?.solve || {
      checklist: tb?.checklist || [],
      rangeLogs: tb?.rangeLogs || [],
    };
    return evaluateStageProgress(stageSolve, tb?.totalAmount || 100, upToDate);
  }
  
  export function predictTextbookProgress(tb, today = getKstToday()) {
    const cur = evaluateTextbookProgress(tb, today);
    const targetDate = tb.targetDate || '';
    if (cur.pct >= 100) {
      return {
        status: 'completed',
        label: '완료',
        currentPct: 100,
        dailyVelocity: 0,
        predictedDate: today,
        slackDays: targetDate ? diffDaysKst(today, targetDate) : null,
        requiredDailyVelocity: 0,
        windowDays: 14,
      };
    }
  
    const calcDelta = (days) => {
      const startDate = addDaysKst(today, -days);
      const prev = evaluateTextbookProgress(tb, startDate);
      return Math.max(0, cur.completedAmount - prev.completedAmount);
    };
  
    let windowDays = 14;
    let gained = calcDelta(14);
    if (gained <= 0) {
      windowDays = 30;
      gained = calcDelta(30);
    }
  
    const remaining = Math.max(0, cur.totalAmount - cur.completedAmount);
    if (gained <= 0) {
      const daysLeft = targetDate ? diffDaysKst(today, targetDate) : null;
      const requiredDailyVelocity = daysLeft && daysLeft > 0 ? remaining / daysLeft : remaining;
      return {
        status: 'insufficient',
        label: '기록 부족',
        currentPct: cur.pct,
        dailyVelocity: 0,
        predictedDate: '',
        slackDays: null,
        requiredDailyVelocity,
        windowDays,
      };
    }
  
    const dailyVelocity = gained / windowDays;
    const daysNeeded = Math.ceil(remaining / dailyVelocity);
    const predictedDate = addDaysKst(today, Math.min(daysNeeded, 730));
    const slackDays = targetDate ? diffDaysKst(predictedDate, targetDate) : null;
  
    let status = 'ontrack';
    let label = '적정';
    if (slackDays !== null) {
      if (slackDays >= 3) {
        status = 'ahead';
        label = `${slackDays}일 여유`;
      } else if (slackDays >= 0) {
        status = 'ontrack';
        label = slackDays === 0 ? '목표일 일치' : `${slackDays}일 여유`;
      } else {
        status = 'delayed';
        label = `${Math.abs(slackDays)}일 지연 예상`;
      }
    } else {
      label = `예상 ${predictedDate.slice(5)}`;
    }
  
    const daysUntilTarget = targetDate ? Math.max(1, diffDaysKst(today, targetDate)) : null;
    const requiredDailyVelocity =
      daysUntilTarget !== null ? remaining / daysUntilTarget : dailyVelocity;
  
    return {
      status,
      label,
      currentPct: cur.pct,
      dailyVelocity,
      predictedDate,
      slackDays,
      requiredDailyVelocity,
      windowDays,
    };
  }
  
  export function predictCourseProgress(course, textbooks, today = getKstToday()) {
    const linked = textbooks.filter((tb) => tb.courseId === course.id);
    if (linked.length === 0) {
      return { avgPct: 0, status: 'none', delayedCount: 0, completedCount: 0, totalCount: 0 };
    }
    const preds = linked.map((tb) => predictTextbookProgress(tb, today));
    const avgPct = preds.reduce((s, p) => s + p.currentPct, 0) / preds.length;
    const delayedCount = preds.filter((p) => p.status === 'delayed').length;
    const completedCount = preds.filter((p) => p.status === 'completed').length;
    const insufficientCount = preds.filter((p) => p.status === 'insufficient').length;
  
    let status = 'ontrack';
    if (completedCount === linked.length) status = 'completed';
    else if (delayedCount > 0) status = 'delayed';
    else if (insufficientCount === linked.length) status = 'insufficient';
    else status = 'ahead';
  
    return { avgPct, status, delayedCount, completedCount, totalCount: linked.length };
  }