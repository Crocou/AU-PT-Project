/**
 * ============================================================
 * AU-PT AutoMail System — Weekly Report
 * ============================================================
 * 매주 금요일 오후 6시 발송
 * 내용: 공식 기관 업데이트, 주간 구인 통계, 커뮤니티 핫토픽, 환율 추이
 * ============================================================
 */

function sendWeeklyReport() {
  logInfo_("Weekly", "=== 위클리 리포트 생성 시작 ===");

  const enabled = getSetting_("weekly_enabled");
  if (enabled === "FALSE" || enabled === false) {
    logInfo_("Weekly", "비활성화 상태 — 스킵");
    return;
  }

  const todayStr = today_();
  const weekAgoStr = daysAgo_(7);
  const weekNum = getWeekNumber_();

  // ─── 1. 공식 기관 업데이트 수집 ───
  try { checkWebpageChanges_(); } catch (e) { logWarn_("Weekly", "웹 변경 감지 오류: " + e.message); }

  const officialUpdates = getRowsByDateRange_(CONFIG.sheets.officialUpdates, 0, weekAgoStr, todayStr);

  // ─── 2. 주간 알림 통계 ───
  const weekAlerts = getRowsByDateRange_(CONFIG.sheets.dailyAlerts, 0, weekAgoStr, todayStr);
  const alertsByCategory = groupBy_(weekAlerts, 3); // 카테고리별

  // ─── 3. 커뮤니티 주요 글 ───
  const communityPosts = getRowsByDateRange_(CONFIG.sheets.communityPosts, 0, weekAgoStr, todayStr);

  // ─── 4. 환율 주간 추이 ───
  const weekRates = getRowsByDateRange_(CONFIG.sheets.exchangeRate, 0, weekAgoStr, todayStr);

  // ─── 5. 주간 구인 공고 통계 ───
  const jobStats = getJobStats_(weekAgoStr, todayStr);

  // ─── 6. 전주 데이터 (비교용) ───
  const twoWeeksAgoStr = daysAgo_(14);
  const lastWeekAlerts = getRowsByDateRange_(CONFIG.sheets.dailyAlerts, 0, twoWeeksAgoStr, weekAgoStr);
  const lastWeekJobs = getRowsByDateRange_(CONFIG.sheets.jobListings, 0, twoWeeksAgoStr, weekAgoStr);
  const lastWeekRates = getRowsByDateRange_(CONFIG.sheets.exchangeRate, 0, twoWeeksAgoStr, weekAgoStr);
  const lastWeekOfficial = getRowsByDateRange_(CONFIG.sheets.officialUpdates, 0, twoWeeksAgoStr, weekAgoStr);

  // ─── 인사이트 생성 ───
  let weeklyInsights = [];
  try { weeklyInsights = generateWeeklyInsights_(); } catch (e) { logWarn_("Weekly", "Insights error: " + e.message); }

  // ─── 이메일 본문 구성 ───
  let body = "";

  // TL;DR 배너 (최상단)
  if (weeklyInsights.length > 0) {
    body += buildTldrHtml_(weeklyInsights);
    body += buildRiskAlertHtml_(weeklyInsights);
  }

  // 주간 통계 요약 카드 (트렌드 포함)
  const avgRate = weekRates.length > 0
    ? Math.round(weekRates.reduce((sum, r) => sum + Number(r[1]), 0) / weekRates.length)
    : "N/A";
  const maxRate = weekRates.length > 0 ? Math.round(Math.max(...weekRates.map(r => Number(r[1])))) : "N/A";
  const minRate = weekRates.length > 0 ? Math.round(Math.min(...weekRates.map(r => Number(r[1])))) : "N/A";

  // 전주 대비 변화량 계산
  const alertDiff = weekAlerts.length - lastWeekAlerts.length;
  const jobDiff = jobStats.total - lastWeekJobs.length;
  const officialDiff = officialUpdates.length - lastWeekOfficial.length;

  body += emailDashboardRow_([
    { label: "주간 알림", value: weekAlerts.length + "건", change: alertDiff, unit: "건", color: "#2e86c1" },
    { label: "신규 공고", value: jobStats.total + "건", change: jobDiff, unit: "건", color: "#27ae60" },
    { label: "공식 업데이트", value: officialUpdates.length + "건", change: officialDiff, unit: "건", color: "#e74c3c" }
  ]);

  // 공식 기관 업데이트 섹션
  let officialContent = "";
  if (officialUpdates.length > 0) {
    for (const row of officialUpdates) {
      officialContent += `
        <div style="margin-bottom:12px; padding:10px; background:#fff3cd; border-radius:4px; border-left:3px solid #ffc107;">
          <div style="font-size:12px; color:#856404; font-weight:bold;">${escapeHtml_(row[1])} · ${escapeHtml_(row[2])}</div>
          <div style="font-size:13px; margin:4px 0;">
            <a href="${escapeHtml_(row[5])}" style="color:#2e86c1; text-decoration:none;">${escapeHtml_(row[3])}</a>
          </div>
          <div style="font-size:12px; color:#666;">${escapeHtml_(truncate_(row[4], 200))}</div>
        </div>`;
    }
  } else {
    officialContent = emailEmpty_("이번 주 공식 기관 업데이트 없음");
  }
  body += emailSection_("🏛", "공식 기관 업데이트", officialContent, "#fff8e1");

  // 구인 시장 요약 섹션
  let jobContent = "";
  if (jobStats.total > 0) {
    // 지역별 분포
    if (Object.keys(jobStats.byRegion).length > 0) {
      jobContent += `<div style="margin-bottom:8px;"><strong style="font-size:12px; color:#555;">📍 지역별 분포:</strong></div>`;
      jobContent += `<div style="font-size:12px; line-height:1.8; margin-bottom:8px;">`;
      const sortedRegions = Object.entries(jobStats.byRegion).sort((a, b) => b[1] - a[1]);
      jobContent += sortedRegions.map(([region, count]) =>
        `${escapeHtml_(region)} <strong>${count}건</strong>`
      ).join(" · ");
      jobContent += `</div>`;
    }

    // 급여 범위
    if (jobStats.salaryRange) {
      jobContent += `<div style="margin-bottom:8px;">
        <strong style="font-size:12px; color:#555;">💰 급여 범위:</strong>
        <span style="font-size:13px;"> AUD $${formatNumber_(jobStats.salaryRange.min)} – $${formatNumber_(jobStats.salaryRange.max)}</span>
        <span style="font-size:11px; color:#888;"> (평균 $${formatNumber_(jobStats.salaryRange.avg)})</span>
      </div>`;
    }

    // 최근 공고 Top 5
    jobContent += `<div style="margin-top:8px;"><strong style="font-size:12px;">최근 공고:</strong></div>`;
    const recentJobs = jobStats.jobs.slice(-5).reverse();
    for (const row of recentJobs) {
      jobContent += emailLinkItem_(row[1], row[5], [row[3], row[6]].filter(Boolean).join(" · "));
    }
  } else {
    jobContent = emailEmpty_("이번 주 수집된 구인 공고 없음");
  }
  body += emailSection_("💼", `구인 시장 요약 (${jobStats.total}건)`, jobContent, "#e8f5e9");

  // 주간 알림 카테고리 분석
  let alertsAnalysis = "";
  if (Object.keys(alertsByCategory).length > 0) {
    alertsAnalysis += `<table style="width:100%; font-size:12px; border-collapse:collapse;">`;
    alertsAnalysis += `<tr style="background:#e8f4f8;">
      <td style="padding:6px; font-weight:bold;">카테고리</td>
      <td style="padding:6px; font-weight:bold; text-align:right;">건수</td>
    </tr>`;

    const catLabels = {
      physiotherapy: "🏥 물리치료",
      visa: "🛂 비자/이민",
      registration: "📋 등록",
      job: "💼 구인",
      general: "📰 일반"
    };

    for (const [cat, items] of Object.entries(alertsByCategory)) {
      alertsAnalysis += `<tr>
        <td style="padding:4px 6px; border-bottom:1px solid #eee;">${catLabels[cat] || cat}</td>
        <td style="padding:4px 6px; border-bottom:1px solid #eee; text-align:right; font-weight:bold;">${items.length}</td>
      </tr>`;
    }
    alertsAnalysis += `</table>`;

    // 주요 알림 Top 5
    alertsAnalysis += `<div style="margin-top:12px;"><strong style="font-size:12px;">주요 알림:</strong></div>`;
    const topAlerts = weekAlerts.slice(0, 5);
    for (const row of topAlerts) {
      alertsAnalysis += emailLinkItem_(row[4], row[5], row[3]);
    }
  } else {
    alertsAnalysis = emailEmpty_("이번 주 수집된 알림 없음");
  }
  body += emailSection_("📊", `주간 알림 분석 (총 ${weekAlerts.length}건)`, alertsAnalysis);

  // 커뮤니티 핫토픽
  let communityContent = "";
  if (communityPosts.length > 0) {
    for (const row of communityPosts.slice(0, 8)) {
      communityContent += emailLinkItem_(row[2], row[3], row[1]);
    }
    if (communityPosts.length > 8) {
      communityContent += `<p style="font-size:11px; color:#999;">외 ${communityPosts.length - 8}건...</p>`;
    }
  } else {
    communityContent = emailEmpty_("관련 커뮤니티 글 없음");
  }
  body += emailSection_("🗣", "커뮤니티 핫토픽", communityContent, "#f3e5f5");

  // 환율 주간 추이
  let rateContent = "";
  if (weekRates.length > 0) {
    rateContent += `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="8">
      <tr>
        ${emailStatCard_("주간 평균", formatNumber_(avgRate) + "원", "")}
        ${emailStatCard_("최고", formatNumber_(maxRate) + "원", "", "#e74c3c")}
        ${emailStatCard_("최저", formatNumber_(minRate) + "원", "", "#27ae60")}
      </tr>
    </table>`;

    // 일별 환율 테이블
    rateContent += `<table style="width:100%; font-size:12px; border-collapse:collapse; margin-top:8px;">`;
    rateContent += `<tr style="background:#e8f4f8;">
      <td style="padding:4px 6px; font-weight:bold;">날짜</td>
      <td style="padding:4px 6px; font-weight:bold; text-align:right;">환율</td>
      <td style="padding:4px 6px; font-weight:bold; text-align:right;">변동</td>
    </tr>`;

    for (const row of weekRates) {
      const changeColor = Number(row[2]) >= 0 ? "#27ae60" : "#e74c3c";
      rateContent += `<tr>
        <td style="padding:3px 6px; border-bottom:1px solid #eee;">${escapeHtml_(String(row[0]))}</td>
        <td style="padding:3px 6px; border-bottom:1px solid #eee; text-align:right;">${formatNumber_(row[1])}</td>
        <td style="padding:3px 6px; border-bottom:1px solid #eee; text-align:right; color:${changeColor};">${formatChange_(row[2])}</td>
      </tr>`;
    }
    rateContent += `</table>`;
  } else {
    rateContent = emailEmpty_("환율 데이터 없음");
  }
  body += emailSection_("💰", "환율 주간 추이", rateContent, "#fef9e7");

  // 환율 비교 차트 (이번주 vs 지난주)
  try {
    const rateCompareUrl = createRateComparisonChartUrl_(weekRates, lastWeekRates);
    if (rateCompareUrl) {
      body += emailChartImage_(rateCompareUrl, "환율 주간 비교 차트");
    }
  } catch (e) { /* skip */ }

  // 주간 비교 차트
  try {
    const compChartUrl = createWeeklyComparisonChartUrl_(
      { alerts: weekAlerts.length, jobs: jobStats.total, official: officialUpdates.length },
      { alerts: lastWeekAlerts.length, jobs: lastWeekJobs.length, official: lastWeekOfficial.length }
    );
    if (compChartUrl) {
      body += emailChartImage_(compChartUrl, "주간 비교 차트");
    }
  } catch (e) { /* skip */ }

  // "이번 주 할 일" 섹션
  try {
    const todoHtml = buildWeeklyTodoHtml_();
    if (todoHtml) {
      body += emailSectionWithBadge_("&#128221;", "이번 주 할 일", "", todoHtml, "#e8f5e9");
    }
  } catch (e) { logWarn_("Weekly", "Todo section error: " + e.message); }

  // D-day 카운트다운
  try {
    const ddayHtml = buildDdayCountdownHtml_(5);
    if (ddayHtml) {
      body += emailSection_("&#128197;", "D-day 카운트다운", ddayHtml, "#fff3e0");
    }
  } catch (e) { /* skip */ }

  // 제목 & 발송
  const subject = `${CONFIG.emailSubject.weekly} ${new Date().getFullYear()}년 ${weekNum}주차 — 공고 ${jobStats.total}건, 업데이트 ${officialUpdates.length}건, 알림 ${weekAlerts.length}건`;
  const html = emailWrapper_(`위클리 리포트 — ${weekNum}주차`, body);

  sendEmail_(subject, html);
  setSetting_("last_weekly_sent", new Date().toISOString());

  logInfo_("Weekly", "=== 위클리 리포트 발송 완료 ===");
}


/**
 * 현재 연도의 주차 계산
 */
function getWeekNumber_() {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 1);
  const diff = now - start;
  const oneWeek = 604800000;
  return Math.ceil(((diff / oneWeek) + start.getDay() + 1) / 1);
}


/**
 * 배열을 특정 인덱스 값으로 그룹핑
 */
function groupBy_(rows, index) {
  const groups = {};
  for (const row of rows) {
    const key = row[index] || "unknown";
    if (!groups[key]) groups[key] = [];
    groups[key].push(row);
  }
  return groups;
}
