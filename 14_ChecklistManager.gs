/**
 * ============================================================
 * AU-PT AutoMail System — Personal Checklist Manager
 * ============================================================
 * Phase 4: 반기 리뷰에 개인 진행 체크리스트 연동
 * Checklist 시트에서 항목별 완료 여부를 읽고 쓰며,
 * 반기 리포트에 실제 진행 상황을 반영
 * ============================================================
 */

/**
 * 체크리스트 초기 데이터 삽입 (setupSheets에서 호출)
 */
function initializeChecklist_() {
  const sheet = getOrCreateSheet_(CONFIG.extraSheets.checklist);
  const todayStr = today_();

  // 기존 데이터가 있으면 스킵 (헤더 제외 1행 이상)
  if (sheet.getLastRow() > 1) {
    logInfo_("Checklist", "이미 체크리스트 데이터 존재 — 스킵");
    return;
  }

  for (const cat of CONFIG.checklistCategories) {
    for (const item of cat.items) {
      sheet.appendRow([
        cat.name,
        item,
        false,   // 완료 여부
        "",      // 메모
        todayStr // 최종 업데이트
      ]);
    }
  }

  // 체크박스 형식 적용
  const lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    sheet.getRange(2, 3, lastRow - 1, 1).insertCheckboxes();
  }

  logInfo_("Checklist", `${CONFIG.checklistCategories.length}개 카테고리 체크리스트 초기화 완료`);
}


/**
 * 체크리스트 전체 상태 가져오기
 * @returns {Object} { 카테고리명: [{ item, completed, memo, lastUpdated }, ...], ... }
 */
function getChecklistStatus_() {
  const sheet = getOrCreateSheet_(CONFIG.extraSheets.checklist);
  const data = sheet.getDataRange().getValues();

  if (data.length <= 1) return {};

  const result = {};

  for (let i = 1; i < data.length; i++) {
    const category = String(data[i][0]);
    const item = String(data[i][1]);
    const completed = data[i][2] === true || data[i][2] === "TRUE";
    const memo = String(data[i][3] || "");
    const lastUpdated = String(data[i][4] || "");

    if (!result[category]) result[category] = [];
    result[category].push({
      item: item,
      completed: completed,
      memo: memo,
      lastUpdated: lastUpdated
    });
  }

  return result;
}


/**
 * 체크리스트 진행률 계산
 * @returns {Object} { total, completed, percentage, byCategory: { name: { total, completed, percentage } } }
 */
function getChecklistProgress_() {
  const status = getChecklistStatus_();
  let totalItems = 0;
  let completedItems = 0;
  const byCategory = {};

  for (const [category, items] of Object.entries(status)) {
    const catTotal = items.length;
    const catCompleted = items.filter(i => i.completed).length;
    totalItems += catTotal;
    completedItems += catCompleted;

    byCategory[category] = {
      total: catTotal,
      completed: catCompleted,
      percentage: catTotal > 0 ? Math.round((catCompleted / catTotal) * 100) : 0
    };
  }

  return {
    total: totalItems,
    completed: completedItems,
    percentage: totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0,
    byCategory: byCategory
  };
}


/**
 * 체크리스트 HTML 생성 (반기 리포트용)
 * Settings 시트가 아닌 Checklist 시트에서 실제 상태를 읽음
 */
function buildChecklistEmailHtml_() {
  const status = getChecklistStatus_();
  const progress = getChecklistProgress_();

  if (Object.keys(status).length === 0) {
    return emailEmpty_("체크리스트 데이터가 없습니다. 초기 설정을 실행하세요.");
  }

  let html = "";

  // 전체 진행률 프로그레스 바
  html += buildProgressBar_(progress.percentage, progress.completed, progress.total);
  html += emailDivider_();

  // 카테고리별 표시
  const catIcons = {
    "영어 시험": "📋",
    "학업": "🎓",
    "대학 지원": "🏫",
    "재정": "💰",
    "네트워킹": "🤝"
  };

  for (const [category, items] of Object.entries(status)) {
    const catProgress = progress.byCategory[category];
    const icon = catIcons[category] || "📌";

    html += `
    <div style="padding:12px; background:#f8f9fa; border-radius:6px; margin-bottom:10px;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
        <strong style="font-size:13px; color:#1a5276;">${icon} ${escapeHtml_(category)}</strong>
        <span style="font-size:11px; color:#888;">${catProgress.completed}/${catProgress.total} (${catProgress.percentage}%)</span>
      </div>`;

    // 카테고리별 미니 프로그레스 바
    html += buildMiniProgressBar_(catProgress.percentage);

    for (const item of items) {
      const checkIcon = item.completed ? "✅" : "☐";
      const textStyle = item.completed ? "color:#27ae60; text-decoration:line-through;" : "color:#333;";
      const memoHtml = item.memo ? ` <span style="font-size:10px; color:#888; background:#e8e8e8; padding:1px 4px; border-radius:3px;">${escapeHtml_(truncate_(item.memo, 50))}</span>` : "";

      html += `<div style="margin-bottom:5px; font-size:12px; ${textStyle}">
        ${checkIcon} ${escapeHtml_(item.item)}${memoHtml}
      </div>`;
    }

    html += `</div>`;
  }

  // 안내 메시지
  html += `
  <div style="margin-top:12px; padding:10px; background:#e3f2fd; border-radius:4px; font-size:12px; text-align:center;">
    💡 Google Sheets의 <strong>Checklist</strong> 시트에서 직접 체크박스를 클릭하여 진행 상황을 업데이트하세요.
  </div>`;

  return html;
}


/**
 * 전체 진행률 프로그레스 바 HTML
 */
function buildProgressBar_(percentage, completed, total) {
  const color = percentage >= 80 ? "#27ae60" : percentage >= 50 ? "#f39c12" : percentage >= 20 ? "#e67e22" : "#e74c3c";

  return `
  <div style="text-align:center; margin-bottom:16px;">
    <div style="font-size:16px; font-weight:bold; color:#1a5276; margin-bottom:4px;">
      전체 진행률: ${percentage}%
    </div>
    <div style="font-size:12px; color:#888; margin-bottom:8px;">
      ${completed} / ${total} 항목 완료
    </div>
    <div style="background:#e9ecef; border-radius:10px; overflow:hidden; height:20px; margin:0 20px;">
      <div style="background:${color}; height:100%; width:${percentage}%; border-radius:10px; transition:width 0.3s;">
      </div>
    </div>
  </div>`;
}


/**
 * 카테고리별 미니 프로그레스 바
 */
function buildMiniProgressBar_(percentage) {
  const color = percentage >= 80 ? "#27ae60" : percentage >= 50 ? "#f39c12" : "#e74c3c";

  return `
  <div style="background:#e9ecef; border-radius:4px; overflow:hidden; height:6px; margin-bottom:8px;">
    <div style="background:${color}; height:100%; width:${percentage}%; border-radius:4px;"></div>
  </div>`;
}


/**
 * 체크리스트 간단 요약 (먼슬리 리포트용)
 */
function buildChecklistSummaryHtml_() {
  const progress = getChecklistProgress_();

  if (progress.total === 0) return "";

  let html = buildProgressBar_(progress.percentage, progress.completed, progress.total);

  // 미완료 항목 중 핵심 항목만 표시
  const status = getChecklistStatus_();
  const incomplete = [];

  for (const [category, items] of Object.entries(status)) {
    for (const item of items) {
      if (!item.completed) {
        incomplete.push({ category, item: item.item });
      }
    }
  }

  if (incomplete.length > 0) {
    html += `<div style="margin-top:8px;"><strong style="font-size:12px; color:#e74c3c;">아직 미완료:</strong></div>`;
    for (const inc of incomplete.slice(0, 5)) {
      html += `<div style="font-size:12px; color:#666; margin-bottom:3px;">☐ [${escapeHtml_(inc.category)}] ${escapeHtml_(inc.item)}</div>`;
    }
    if (incomplete.length > 5) {
      html += `<div style="font-size:11px; color:#999;">외 ${incomplete.length - 5}건...</div>`;
    }
  }

  return html;
}
