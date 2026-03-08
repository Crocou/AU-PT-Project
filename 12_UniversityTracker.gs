/**
 * ============================================================
 * AU-PT AutoMail System — University Tracker
 * ============================================================
 * Phase 4: 대학별 학비/입학요건 자동 비교표 생성
 * UniversityData 시트에 9개 대학 정보를 관리하고
 * 리포트용 HTML 비교표를 생성
 * ============================================================
 */

/**
 * 초기 대학 데이터 삽입 (setupSheets에서 호출)
 */
function initializeUniversityData_() {
  const sheet = getOrCreateSheet_(CONFIG.extraSheets.universityData);
  const todayStr = today_();

  // 최신 환율로 KRW 환산
  const rateData = getLatestExchangeRate_();
  const rate = rateData ? rateData.rate : 900; // 기본값

  for (const uni of CONFIG.universities) {
    const krw = Math.round(uni.tuitionAUD * rate / 10000); // 만원 단위
    const stars = "⭐".repeat(uni.priority);
    const duration = uni.program.match(/\d+년/)?.[0] || "";

    sheet.appendRow([
      uni.name,
      uni.program,
      duration,
      uni.tuitionAUD,
      krw + "만원",
      uni.region,
      stars,
      uni.url,
      "",
      todayStr
    ]);
  }

  logInfo_("University", `${CONFIG.universities.length}개 대학 데이터 초기화 완료`);
}


/**
 * 대학 데이터 새로고침 (환율 변동 반영)
 * 메뉴에서 수동 실행 가능
 */
function refreshUniversityData() {
  const sheet = getOrCreateSheet_(CONFIG.extraSheets.universityData);
  const data = sheet.getDataRange().getValues();
  const todayStr = today_();

  const rateData = getLatestExchangeRate_();
  if (!rateData) {
    logWarn_("University", "환율 데이터 없어 업데이트 불가");
    return;
  }

  // KRW 학비 열 업데이트 (5번째 열, 인덱스 4)
  for (let i = 1; i < data.length; i++) {
    const tuitionAUD = Number(data[i][3]);
    if (tuitionAUD > 0) {
      const krw = Math.round(tuitionAUD * rateData.rate / 10000);
      sheet.getRange(i + 1, 5).setValue(krw + "만원");
      sheet.getRange(i + 1, 10).setValue(todayStr);
    }
  }

  logInfo_("University", `대학 학비 KRW 환산 업데이트 완료 (환율: ${rateData.rate})`);

  try {
    SpreadsheetApp.getUi().alert(`대학 학비 업데이트 완료!\n현재 환율: 1 AUD = ${formatNumber_(rateData.rate)} KRW`);
  } catch (e) {
    // UI 없이 실행된 경우 무시
  }
}


/**
 * 대학 비교표 HTML 생성 (먼슬리/반기 리포트용)
 */
function buildUniversityComparisonHtml_() {
  const sheet = getOrCreateSheet_(CONFIG.extraSheets.universityData);
  const data = sheet.getDataRange().getValues();

  if (data.length <= 1) {
    return emailEmpty_("대학 데이터가 없습니다. 초기 설정을 실행하세요.");
  }

  const rateData = getLatestExchangeRate_();
  const rate = rateData ? rateData.rate : 900;

  let html = "";

  // 요약 통계
  const tuitions = data.slice(1).map(r => Number(r[3])).filter(t => t > 0);
  const minTuition = Math.min(...tuitions);
  const maxTuition = Math.max(...tuitions);

  html += `
  <div style="margin-bottom:12px; font-size:12px; color:#555;">
    학비 범위: AUD $${formatNumber_(minTuition)} ~ $${formatNumber_(maxTuition)}
    (₩${formatNumber_(Math.round(minTuition * rate / 10000))}만원 ~ ₩${formatNumber_(Math.round(maxTuition * rate / 10000))}만원)
  </div>`;

  // 비교 테이블
  html += `<table style="width:100%; font-size:11px; border-collapse:collapse; border:1px solid #ddd;">`;
  html += `<tr style="background:#1565C0; color:#fff;">
    <td style="padding:6px; font-weight:bold;">대학</td>
    <td style="padding:6px; font-weight:bold;">프로그램</td>
    <td style="padding:6px; font-weight:bold; text-align:right;">학비(AUD)</td>
    <td style="padding:6px; font-weight:bold; text-align:right;">학비(KRW)</td>
    <td style="padding:6px; font-weight:bold;">지역</td>
    <td style="padding:6px; text-align:center;">등급</td>
  </tr>`;

  // 우선순위순 정렬 (⭐ 많은 순)
  const rows = data.slice(1).sort((a, b) => String(b[6]).length - String(a[6]).length);

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const bgColor = i % 2 === 0 ? "#ffffff" : "#f8f9fa";
    const isRegional = String(row[5]).toLowerCase().includes("regional");
    const regionBadge = isRegional
      ? `<span style="background:#27ae60; color:#fff; padding:1px 4px; border-radius:3px; font-size:9px;">지역</span> `
      : "";

    html += `<tr style="background:${bgColor};">
      <td style="padding:5px 6px; border-bottom:1px solid #eee;">
        <a href="${escapeHtml_(String(row[7]))}" style="color:#2e86c1; text-decoration:none; font-size:11px;">
          ${escapeHtml_(String(row[0]))}
        </a>
      </td>
      <td style="padding:5px 6px; border-bottom:1px solid #eee;">${escapeHtml_(String(row[1]))}</td>
      <td style="padding:5px 6px; border-bottom:1px solid #eee; text-align:right;">$${formatNumber_(row[3])}</td>
      <td style="padding:5px 6px; border-bottom:1px solid #eee; text-align:right;">${escapeHtml_(String(row[4]))}</td>
      <td style="padding:5px 6px; border-bottom:1px solid #eee;">${regionBadge}${escapeHtml_(String(row[5]))}</td>
      <td style="padding:5px 6px; border-bottom:1px solid #eee; text-align:center;">${escapeHtml_(String(row[6]))}</td>
    </tr>`;
  }

  html += `</table>`;

  // 지역 혜택 안내
  html += `
  <div style="margin-top:12px; padding:8px; background:#e8f5e9; border-radius:4px; font-size:11px;">
    💡 <strong>지역(Regional) 대학 혜택:</strong>
    졸업 후 추가 5포인트 (PR 포인트), 485 비자 연장 가능, 주정부 노미네이션 우대
  </div>`;

  return html;
}


/**
 * 간단한 대학 요약 (데일리/위클리용)
 */
function buildUniversityBriefHtml_() {
  const sheet = getOrCreateSheet_(CONFIG.extraSheets.universityData);
  const data = sheet.getDataRange().getValues();

  if (data.length <= 1) return "";

  // 우선순위 ⭐⭐⭐ 대학만
  const topUnis = data.slice(1).filter(r => String(r[6]).length >= 3);

  if (topUnis.length === 0) return "";

  let html = "";
  for (const uni of topUnis) {
    html += `<div style="margin-bottom:4px; font-size:12px;">
      <a href="${escapeHtml_(String(uni[7]))}" style="color:#6a1b9a; text-decoration:none;">
        ${escapeHtml_(String(uni[0]))}
      </a>
      <span style="color:#888;"> · ${escapeHtml_(String(uni[1]))} · ${escapeHtml_(String(uni[4]))}</span>
    </div>`;
  }

  return html;
}
