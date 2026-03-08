/**
 * ============================================================
 * AU-PT AutoMail System — Monthly Newsletter
 * ============================================================
 * 매월 1일 오전 9시 발송
 * 내용: SkillSelect 동향, 비자/정책, 대학 소식, 월간 통계, 환율
 * Phase 4: 차트, SkillSelect 자동 파싱, 대학 비교표, 체크리스트
 * ============================================================
 */

function sendMonthlyNewsletter() {
  logInfo_("Monthly", "=== 먼슬리 뉴스레터 생성 시작 ===");

  const enabled = getSetting_("monthly_enabled");
  if (enabled === "FALSE" || enabled === false) {
    logInfo_("Monthly", "비활성화 상태 — 스킵");
    return;
  }

  const todayStr = today_();
  const monthAgoStr = daysAgo_(30);
  const now = new Date();
  const monthName = `${now.getFullYear()}년 ${now.getMonth() + 1}월`;

  // ─── 데이터 수집 ───
  const monthAlerts = getRowsByDateRange_(CONFIG.sheets.dailyAlerts, 0, monthAgoStr, todayStr);
  const monthOfficial = getRowsByDateRange_(CONFIG.sheets.officialUpdates, 0, monthAgoStr, todayStr);
  const monthCommunity = getRowsByDateRange_(CONFIG.sheets.communityPosts, 0, monthAgoStr, todayStr);
  const monthRates = getRowsByDateRange_(CONFIG.sheets.exchangeRate, 0, monthAgoStr, todayStr);

  // 카테고리별 분류
  const alertsByCategory = groupBy_(monthAlerts, 3);
  const visaAlerts = alertsByCategory["visa"] || [];
  const physioAlerts = alertsByCategory["physiotherapy"] || [];
  const jobAlerts = alertsByCategory["job"] || [];
  const regAlerts = alertsByCategory["registration"] || [];

  // 구인 공고 통계
  const jobStats = getJobStats_(monthAgoStr, todayStr);

  // ─── 전월 데이터 (비교용) ───
  const twoMonthsAgoStr = daysAgo_(60);
  const lastMonthAlerts = getRowsByDateRange_(CONFIG.sheets.dailyAlerts, 0, twoMonthsAgoStr, monthAgoStr);
  const lastMonthJobs = getRowsByDateRange_(CONFIG.sheets.jobListings, 0, twoMonthsAgoStr, monthAgoStr);
  const lastMonthOfficial = getRowsByDateRange_(CONFIG.sheets.officialUpdates, 0, twoMonthsAgoStr, monthAgoStr);

  // ─── 인사이트 생성 ───
  let monthlyInsights = [];
  try { monthlyInsights = generateMonthlyInsights_(); } catch (e) { logWarn_("Monthly", "Insights error: " + e.message); }

  // ─── 이메일 본문 구성 ───
  let body = "";

  // TL;DR 배너 (최상단)
  if (monthlyInsights.length > 0) {
    body += buildTldrHtml_(monthlyInsights);
    body += buildRiskAlertHtml_(monthlyInsights);
  }

  // 월간 요약 대시보드 (전월 비교 트렌드 포함)
  body += `
  <div style="text-align:center; margin-bottom:20px;">
    <h2 style="font-size:18px; color:#1a5276; margin:0;">${monthName} 월간 종합 리포트</h2>
    <p style="font-size:12px; color:#999; margin:4px 0 0 0;">수집 기간: ${monthAgoStr} ~ ${todayStr}</p>
  </div>`;

  const alertMonthDiff = monthAlerts.length - lastMonthAlerts.length;
  const jobMonthDiff = jobStats.total - lastMonthJobs.length;
  const officialMonthDiff = monthOfficial.length - lastMonthOfficial.length;

  body += emailDashboardRow_([
    { label: "총 알림", value: monthAlerts.length + "건", change: alertMonthDiff, unit: "건", color: "#2e86c1" },
    { label: "신규 공고", value: jobStats.total + "건", change: jobMonthDiff, unit: "건", color: "#27ae60" },
    { label: "공식 업데이트", value: monthOfficial.length + "건", change: officialMonthDiff, unit: "건", color: "#e74c3c" }
  ]);

  // ━━━ 1. SkillSelect / 비자 동향 (Phase 4: 자동 파싱 데이터 포함) ━━━
  let visaContent = "";

  // Phase 4: SkillSelect 파서에서 자동 수집된 데이터
  visaContent += buildSkillSelectEmailSection_();

  // SkillSelect 관련 알림
  const skillSelectAlerts = monthAlerts.filter(r =>
    String(r[4]).toLowerCase().includes("skillselect") ||
    String(r[4]).toLowerCase().includes("invitation") ||
    String(r[4]).includes("초청")
  );

  if (skillSelectAlerts.length > 0) {
    visaContent += `<div style="margin-bottom:12px; margin-top:12px;"><strong style="font-size:12px; color:#856404;">📰 관련 알림:</strong></div>`;
    for (const row of skillSelectAlerts.slice(0, 5)) {
      visaContent += emailLinkItem_(row[4], row[5]);
    }
  }

  if (visaAlerts.length > 0) {
    visaContent += `<div style="margin-top:12px; margin-bottom:8px;"><strong style="font-size:12px; color:#856404;">🛂 비자 관련 알림 (${visaAlerts.length}건):</strong></div>`;
    for (const row of visaAlerts.slice(0, 5)) {
      visaContent += emailLinkItem_(row[4], row[5]);
    }
  }

  // 모니터링 링크
  visaContent += `
  <div style="margin-top:12px; padding:8px; background:#e3f2fd; border-radius:4px; font-size:11px;">
    📌 직접 확인:
    <a href="https://immi.homeaffairs.gov.au/visas/working-in-australia/skillselect/invitation-rounds" style="color:#1565c0;">SkillSelect 라운드</a> ·
    <a href="https://immi.homeaffairs.gov.au/visas/working-in-australia/skill-occupation-list" style="color:#1565c0;">직업목록</a> ·
    <a href="https://migration.sa.gov.au/" style="color:#1565c0;">SA 노미네이션</a>
  </div>`;

  body += emailSection_("📊", "SkillSelect & 비자 동향", visaContent, "#fff8e1");

  // ━━━ 2. 공식 기관 업데이트 ━━━
  let officialContent = "";
  if (monthOfficial.length > 0) {
    for (const row of monthOfficial) {
      const urgencyColor = row[6] === "확인 필요" ? "#e74c3c" : "#666";
      officialContent += `
        <div style="margin-bottom:10px; padding:8px; border-left:3px solid ${urgencyColor}; background:#fafafa;">
          <div style="font-size:11px; color:#999;">${escapeHtml_(row[0])} · ${escapeHtml_(row[1])}</div>
          <a href="${escapeHtml_(row[5])}" style="color:#2e86c1; text-decoration:none; font-size:13px; font-weight:bold;">
            ${escapeHtml_(row[3])}
          </a>
          <div style="font-size:12px; color:#555; margin-top:2px;">${escapeHtml_(truncate_(row[4], 150))}</div>
        </div>`;
    }
  } else {
    officialContent = emailEmpty_("공식 기관 변경 사항 없음");
  }
  body += emailSection_("🏛", "공식 기관 업데이트", officialContent);

  // ━━━ 3. 월간 구인 시장 분석 (Phase 4: 차트 포함) ━━━
  let jobContent = "";
  if (jobStats.total > 0) {
    // 통계 카드
    const salaryStr = jobStats.salaryRange
      ? `$${formatNumber_(jobStats.salaryRange.min)}–$${formatNumber_(jobStats.salaryRange.max)}`
      : "N/A";
    jobContent += `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="6" style="margin-bottom:12px;">
      <tr>
        ${emailStatCard_("월간 총 공고", jobStats.total + "건", "")}
        ${emailStatCard_("급여 범위", salaryStr, "", "#27ae60")}
        ${emailStatCard_("소스 수", Object.keys(jobStats.bySource).length + "곳", "")}
      </tr>
    </table>`;

    // 지역별 분포 테이블
    if (Object.keys(jobStats.byRegion).length > 0) {
      jobContent += `<table style="width:100%; font-size:12px; border-collapse:collapse; margin-bottom:8px;">`;
      jobContent += `<tr style="background:#e8f5e9;">
        <td style="padding:5px 8px; font-weight:bold;">지역</td>
        <td style="padding:5px 8px; font-weight:bold; text-align:right;">공고 수</td>
      </tr>`;
      const sortedRegions = Object.entries(jobStats.byRegion).sort((a, b) => b[1] - a[1]);
      for (const [region, count] of sortedRegions) {
        jobContent += `<tr>
          <td style="padding:3px 8px; border-bottom:1px solid #eee;">${escapeHtml_(region)}</td>
          <td style="padding:3px 8px; border-bottom:1px solid #eee; text-align:right; font-weight:bold;">${count}</td>
        </tr>`;
      }
      jobContent += `</table>`;
    }
  } else {
    jobContent = emailEmpty_("이번 달 수집된 구인 공고 없음");
  }
  body += emailSection_("💼", `월간 구인 시장 (${jobStats.total}건)`, jobContent, "#e8f5e9");

  // ━━━ 4. 물리치료/등록 관련 ━━━
  let physioContent = "";
  const allPhysio = [...physioAlerts, ...regAlerts];
  if (allPhysio.length > 0) {
    for (const row of allPhysio.slice(0, 8)) {
      physioContent += emailLinkItem_(row[4], row[5], row[3]);
    }
  } else {
    physioContent = emailEmpty_("물리치료/등록 관련 새 소식 없음");
  }

  physioContent += `
  <div style="margin-top:12px; padding:8px; background:#e8f5e9; border-radius:4px; font-size:11px;">
    📌 직접 확인:
    <a href="https://www.physiotherapyboard.gov.au/" style="color:#2e7d32;">Physio Board</a> ·
    <a href="https://physiocouncil.com.au/" style="color:#2e7d32;">APC</a> ·
    <a href="https://www.ahpra.gov.au/" style="color:#2e7d32;">AHPRA</a>
  </div>`;

  body += emailSection_("🏥", "물리치료 & 등록", physioContent, "#e8f5e9");

  // ━━━ 5. 대학 입학 정보 (Phase 4: 비교표 포함) ━━━
  const uniAlerts = monthAlerts.filter(r => {
    const title = String(r[4]).toLowerCase();
    return title.includes("university") || title.includes("master") || title.includes("doctor of") ||
      title.includes("admission") || title.includes("scholarship") || title.includes("석사") ||
      title.includes("curtin") || title.includes("melbourne") || title.includes("sydney") ||
      title.includes("monash") || title.includes("la trobe") || title.includes("flinders") ||
      title.includes("adelaide") || title.includes("macquarie") || title.includes("canberra");
  });

  let uniContent = "";

  // 관련 알림
  if (uniAlerts.length > 0) {
    uniContent += `<div style="margin-bottom:8px;"><strong style="font-size:12px; color:#555;">📰 이번 달 대학 관련 알림:</strong></div>`;
    for (const row of uniAlerts.slice(0, 5)) {
      uniContent += emailLinkItem_(row[4], row[5]);
    }
  }

  // Phase 4: 대학별 비교표
  uniContent += `<div style="margin-top:12px; margin-bottom:8px;"><strong style="font-size:12px; color:#555;">🏫 대학 학비 비교표:</strong></div>`;
  uniContent += buildUniversityComparisonHtml_();

  body += emailSection_("🎓", "대학 입학 소식 & 비교", uniContent, "#f3e5f5");

  // ━━━ 6. 월간 환율 추이 (Phase 4: 차트 포함) ━━━
  let rateContent = "";
  if (monthRates.length > 0) {
    const avgRate = Math.round(monthRates.reduce((s, r) => s + Number(r[1]), 0) / monthRates.length);
    const maxRate = Math.round(Math.max(...monthRates.map(r => Number(r[1]))));
    const minRate = Math.round(Math.min(...monthRates.map(r => Number(r[1]))));
    const startRate = Number(monthRates[0][1]);
    const endRate = Number(monthRates[monthRates.length - 1][1]);
    const monthChange = Math.round(endRate - startRate);

    rateContent += `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="6">
      <tr>
        ${emailStatCard_("월평균", formatNumber_(avgRate) + "원", "")}
        ${emailStatCard_("최고↔최저", formatNumber_(maxRate) + " / " + formatNumber_(minRate), "")}
        ${emailStatCard_("월간 변동", formatChange_(monthChange) + "원", "")}
      </tr>
    </table>`;

    // Phase 4: 환율 추이 차트
    const rateChartUrl = createRateChartUrl_(monthRates);
    rateContent += emailChartImage_(rateChartUrl, "월간 환율 추이 차트");

    // 주간 단위 환율 요약 (4주)
    rateContent += `<table style="width:100%; font-size:12px; border-collapse:collapse; margin-top:8px;">`;
    rateContent += `<tr style="background:#fef3e2;">
      <td style="padding:4px 8px; font-weight:bold;">기간</td>
      <td style="padding:4px 8px; font-weight:bold; text-align:right;">평균</td>
      <td style="padding:4px 8px; font-weight:bold; text-align:right;">최고</td>
      <td style="padding:4px 8px; font-weight:bold; text-align:right;">최저</td>
    </tr>`;

    for (let week = 0; week < 4; week++) {
      const weekStart = week * 7;
      const weekEnd = Math.min(weekStart + 7, monthRates.length);
      if (weekStart >= monthRates.length) break;

      const weekData = monthRates.slice(weekStart, weekEnd);
      const wAvg = Math.round(weekData.reduce((s, r) => s + Number(r[1]), 0) / weekData.length);
      const wMax = Math.round(Math.max(...weekData.map(r => Number(r[1]))));
      const wMin = Math.round(Math.min(...weekData.map(r => Number(r[1]))));

      rateContent += `<tr>
        <td style="padding:3px 8px; border-bottom:1px solid #eee;">${week + 1}주차</td>
        <td style="padding:3px 8px; border-bottom:1px solid #eee; text-align:right;">${formatNumber_(wAvg)}</td>
        <td style="padding:3px 8px; border-bottom:1px solid #eee; text-align:right;">${formatNumber_(wMax)}</td>
        <td style="padding:3px 8px; border-bottom:1px solid #eee; text-align:right;">${formatNumber_(wMin)}</td>
      </tr>`;
    }
    rateContent += `</table>`;
  } else {
    rateContent = emailEmpty_("환율 데이터 없음");
  }
  body += emailSection_("💰", "월간 환율 추이", rateContent, "#fef9e7");

  // ━━━ 7. 알림 카테고리 분석 (Phase 4: 차트 포함) ━━━
  let analysisContent = "";
  if (Object.keys(alertsByCategory).length > 0) {
    // Phase 4: 카테고리 파이 차트
    const catCounts = {};
    for (const [cat, items] of Object.entries(alertsByCategory)) {
      catCounts[cat] = items.length;
    }
    const pieChartUrl = createCategoryPieUrl_(catCounts);
    analysisContent += emailChartImage_(pieChartUrl, "카테고리별 알림 분포");
  }
  body += emailSection_("📈", "알림 카테고리 분석", analysisContent || emailEmpty_("분석 데이터 없음"));

  // ━━━ 8. 커뮤니티 월간 Top ━━━
  let commContent = "";
  if (monthCommunity.length > 0) {
    const byPlatform = groupBy_(monthCommunity, 1);
    for (const [platform, posts] of Object.entries(byPlatform)) {
      commContent += `<div style="margin-bottom:4px;"><strong style="font-size:12px; color:#555;">${escapeHtml_(platform)} (${posts.length}건)</strong></div>`;
      for (const row of posts.slice(0, 3)) {
        commContent += emailLinkItem_(row[2], row[3]);
      }
    }
  } else {
    commContent = emailEmpty_("수집된 커뮤니티 글 없음");
  }
  body += emailSection_("🗣", "커뮤니티 월간 하이라이트", commContent);

  // ━━━ 9. 지역별 공고 분포 차트 ━━━
  try {
    if (jobStats.total > 0 && Object.keys(jobStats.byRegion).length > 0) {
      const regionChartUrl = createJobRegionBarChartUrl_(jobStats.byRegion);
      if (regionChartUrl) {
        body += emailChartImage_(regionChartUrl, "지역별 구인 공고 분포");
      }
    }
  } catch (e) { /* skip */ }

  // ━━━ 10. "이번 달 할 일" 섹션 ━━━
  try {
    const todoHtml = buildWeeklyTodoHtml_();
    if (todoHtml) {
      body += emailSectionWithBadge_("&#128221;", "이번 달 Action Items", "", todoHtml, "#e3f2fd");
    }
  } catch (e) { logWarn_("Monthly", "Todo section error: " + e.message); }

  // ━━━ 11. D-day 카운트다운 ━━━
  try {
    const ddayHtml = buildDdayCountdownHtml_(6);
    if (ddayHtml) {
      body += emailSection_("&#128197;", "D-day 카운트다운", ddayHtml, "#fff3e0");
    }
  } catch (e) { /* skip */ }

  // ━━━ 12. PR 포인트 시뮬레이션 ━━━
  try {
    const prHtml = buildPrPointsSimulationHtml_();
    if (prHtml) {
      body += emailSection_("&#127919;", "PR 포인트 시뮬레이션", prHtml, "#f3e5f5");
    }
  } catch (e) { logWarn_("Monthly", "PR simulation error: " + e.message); }

  // ━━━ 13. 준비 현황 간단 요약 (Phase 4) ━━━
  const checklistSummary = buildChecklistSummaryHtml_();
  if (checklistSummary) {
    body += emailSection_("✅", "나의 준비 진행률", checklistSummary, "#e8f5e9");
  }

  // 제목 & 발송
  const subject = `${CONFIG.emailSubject.monthly} ${monthName} — 공고 ${jobStats.total}건, 업데이트 ${monthOfficial.length}건, 알림 총 ${monthAlerts.length}건`;
  const html = emailWrapper_(`먼슬리 뉴스레터 — ${monthName}`, body);

  sendEmail_(subject, html);
  setSetting_("last_monthly_sent", new Date().toISOString());

  logInfo_("Monthly", "=== 먼슬리 뉴스레터 발송 완료 ===");
}
