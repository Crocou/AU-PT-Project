/**
 * ============================================================
 * AU-PT AutoMail System — Daily Briefing
 * ============================================================
 * 매일 오전 8시 발송
 * 내용: 환율, Google Alerts 요약, 신규 구인 공고
 * ============================================================
 */

function sendDailyBriefing() {
  logInfo_("Daily", "=== 데일리 브리핑 생성 시작 ===");

  const enabled = getSetting_("daily_enabled");
  if (enabled === "FALSE" || enabled === false) {
    logInfo_("Daily", "비활성화 상태 — 스킵");
    return;
  }

  const todayStr = today_();
  const yesterdayStr = daysAgo_(1);

  // ─── 1. 환율 데이터 ───
  const rateData = getLatestExchangeRate_();

  // ─── 2. Google Alerts (오늘 수집분) ───
  const alerts = getRowsByDate_(CONFIG.sheets.dailyAlerts, 0, todayStr);
  // 어제 수집분도 포함 (트리거 타이밍 보정)
  const alertsYesterday = getRowsByDate_(CONFIG.sheets.dailyAlerts, 0, yesterdayStr);
  const allAlerts = [...alerts, ...alertsYesterday].slice(0, 15);

  // ─── 3. 커뮤니티 신규 글 ───
  const communityPosts = getRowsByDate_(CONFIG.sheets.communityPosts, 0, todayStr);
  const communityYesterday = getRowsByDate_(CONFIG.sheets.communityPosts, 0, yesterdayStr);
  const allCommunity = [...communityPosts, ...communityYesterday].slice(0, 10);

  // ─── 4. 구인 공고 ───
  const jobsToday = getRowsByDate_(CONFIG.sheets.jobListings, 0, todayStr);
  const jobsYesterday = getRowsByDate_(CONFIG.sheets.jobListings, 0, yesterdayStr);
  const allJobs = [...jobsToday, ...jobsYesterday].slice(0, 10);

  // ─── 인사이트 생성 ───
  let dailyInsights = [];
  try { dailyInsights = generateDailyInsights_(); } catch (e) { logWarn_("Daily", "Insights error: " + e.message); }

  // ─── 이메일 본문 구성 ───
  let body = "";

  // TL;DR 배너 (최상단)
  if (dailyInsights.length > 0) {
    body += buildTldrHtml_(dailyInsights);
    body += buildRiskAlertHtml_(dailyInsights);
  }

  // 환율 섹션
  const rateContent = rateData
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="8"><tr>${
        emailStatCard_("AUD → KRW", formatNumber_(rateData.rate) + "원", formatChange_(rateData.change) + "원")
      }${
        emailStatCard_("변동률", rateData.changePercent + "%", "")
      }${
        emailStatCard_("수집 날짜", rateData.date, "")
      }</tr></table>`
    : emailEmpty_("환율 데이터 수집 대기 중");

  body += emailSection_("💰", "오늘의 환율", rateContent, "#fef9e7");

  // Google Alerts 섹션
  let alertsContent = "";
  if (allAlerts.length > 0) {
    // 카테고리별 그룹핑
    const grouped = {};
    for (const row of allAlerts) {
      const cat = row[3] || "general";
      if (!grouped[cat]) grouped[cat] = [];
      grouped[cat].push(row);
    }

    for (const [cat, items] of Object.entries(grouped)) {
      const catLabel = {
        physiotherapy: "🏥 물리치료",
        visa: "🛂 비자/이민",
        registration: "📋 등록/인증",
        job: "💼 구인",
        general: "📰 일반"
      }[cat] || "📰 " + cat;

      alertsContent += `<div style="margin-bottom:8px;"><strong style="font-size:12px; color:#666;">${catLabel}</strong></div>`;
      for (const item of items) {
        alertsContent += emailLinkItem_(item[4], item[5], item[3]);
      }
    }
  } else {
    alertsContent = emailEmpty_("오늘 새로운 알림이 없습니다");
  }

  body += emailSection_("📡", `Google Alerts (${allAlerts.length}건)`, alertsContent);

  // 구인 공고 섹션
  let jobsContent = "";
  if (allJobs.length > 0) {
    for (const row of allJobs) {
      const meta = [row[3], row[6]].filter(Boolean).join(" · ");
      jobsContent += emailLinkItem_(row[1], row[5], meta);
      if (row[4]) {
        jobsContent += `<div style="font-size:11px; color:#27ae60; margin:-4px 0 8px 0;">💰 ${escapeHtml_(String(row[4]))}</div>`;
      }
    }
  } else {
    jobsContent = emailEmpty_("오늘 새로운 구인 공고가 없습니다");
  }
  body += emailSection_("💼", `신규 구인 공고 (${allJobs.length}건)`, jobsContent, "#e8f5e9");

  // 커뮤니티 섹션
  let communityContent = "";
  if (allCommunity.length > 0) {
    for (const row of allCommunity) {
      communityContent += emailLinkItem_(row[2], row[3], row[1]);
    }
  } else {
    communityContent = emailEmpty_("관련 커뮤니티 글이 없습니다");
  }

  body += emailSection_("🗣", `커뮤니티 (${allCommunity.length}건)`, communityContent, "#f0f9ff");

  // D-day 카운트다운 (30일 이내 마일스톤)
  let ddayHtml = "";
  try {
    const milestones = getDdayMilestones_().filter(m => m.date && m.daysLeft !== null && m.daysLeft <= 30);
    if (milestones.length > 0) {
      ddayHtml = buildDdayCountdownHtml_(3);
    }
  } catch (e) { /* skip */ }
  if (ddayHtml) {
    body += emailSection_("D-day", "D-day", ddayHtml, "#fff3e0");
  }

  // 빠른 링크 섹션
  body += emailSection_("🔗", "빠른 링크", `
    <div style="display:flex; flex-wrap:wrap; gap:8px;">
      ${quickLinkButton_("Seek 검색", "https://www.seek.com.au/physiotherapist-jobs")}
      ${quickLinkButton_("AHPRA", "https://www.physiotherapyboard.gov.au/")}
      ${quickLinkButton_("SkillSelect", "https://immi.homeaffairs.gov.au/visas/working-in-australia/skillselect")}
      ${quickLinkButton_("APC", "https://physiocouncil.com.au/")}
    </div>
  `, "#f5f5f5");

  // 제목 생성
  const alertCount = allAlerts.length;
  const jobCount = allJobs.length;
  const rateStr = rateData ? `AUD ${formatNumber_(rateData.rate)}원` : "";
  const jobStr = jobCount > 0 ? `, 공고 ${jobCount}건` : "";
  const subject = `${CONFIG.emailSubject.daily} ${todayStr} — 알림 ${alertCount}건${jobStr}${rateStr ? ", " + rateStr : ""}`;

  // 발송
  const html = emailWrapper_(`데일리 브리핑 — ${todayStr}`, body);
  sendEmail_(subject, html);
  setSetting_("last_daily_sent", new Date().toISOString());

  logInfo_("Daily", "=== 데일리 브리핑 발송 완료 ===");
}


/**
 * 최신 환율 데이터 가져오기
 */
function getLatestExchangeRate_() {
  const sheet = getOrCreateSheet_(CONFIG.sheets.exchangeRate);
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return null;

  const row = sheet.getRange(lastRow, 1, 1, 4).getValues()[0];
  return {
    date: row[0] instanceof Date ? Utilities.formatDate(row[0], CONFIG.timezone, "yyyy-MM-dd") : String(row[0]),
    rate: row[1],
    change: row[2],
    changePercent: row[3]
  };
}


/**
 * 빠른 링크 버튼 HTML
 */
function quickLinkButton_(label, url) {
  return `<a href="${escapeHtml_(url)}" style="display:inline-block; padding:6px 14px; background-color:#2e86c1; color:#ffffff; text-decoration:none; border-radius:4px; font-size:12px; margin:4px;">${escapeHtml_(label)}</a>`;
}
