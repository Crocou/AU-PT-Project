/**
 * ============================================================
 * AU-PT AutoMail System — Bi-Annual Strategic Review
 * ============================================================
 * 1월 1일, 7월 1일 발송 (반기 리뷰)
 * 내용: 제도 변화 종합, 시장 동향, 학비 변동, 준비 체크리스트
 * Phase 4: 종합 차트, 대학 비교표, 라이브 체크리스트, 구인 트렌드
 * ============================================================
 */

function sendBiAnnualReview() {
  // 1월, 7월에만 실행
  const month = currentMonth_();
  if (month !== 1 && month !== 7) {
    logInfo_("BiAnnual", `${month}월 — 반기 리뷰 대상 아님, 스킵`);
    return;
  }

  logInfo_("BiAnnual", "=== 반기 리뷰 생성 시작 ===");

  const enabled = getSetting_("biannual_enabled");
  if (enabled === "FALSE" || enabled === false) {
    logInfo_("BiAnnual", "비활성화 상태 — 스킵");
    return;
  }

  const todayStr = today_();
  const halfYearAgoStr = daysAgo_(180);
  const now = new Date();
  const half = month <= 6 ? "상반기" : "하반기";
  const periodLabel = `${now.getFullYear()}년 ${half}`;

  // ─── 데이터 수집 (6개월) ───
  const allAlerts = getRowsByDateRange_(CONFIG.sheets.dailyAlerts, 0, halfYearAgoStr, todayStr);
  const allOfficial = getRowsByDateRange_(CONFIG.sheets.officialUpdates, 0, halfYearAgoStr, todayStr);
  const allRates = getRowsByDateRange_(CONFIG.sheets.exchangeRate, 0, halfYearAgoStr, todayStr);
  const allCommunity = getRowsByDateRange_(CONFIG.sheets.communityPosts, 0, halfYearAgoStr, todayStr);

  // 구인 공고 6개월 통계
  const jobStats = getJobStats_(halfYearAgoStr, todayStr);

  // 웹페이지 변경 감지 (반기 체크 항목)
  try { checkWebpageChanges_(); } catch (e) { logWarn_("BiAnnual", e.message); }

  // 대학 학비 환율 업데이트
  try { refreshUniversityData(); } catch (e) { logWarn_("BiAnnual", "대학 데이터 업데이트 실패: " + e.message); }

  // ─── 이메일 본문 구성 ───
  let body = "";

  // 헤더
  body += `
  <div style="text-align:center; margin-bottom:24px; padding:16px; background: linear-gradient(135deg, #1a5276, #2e86c1); background-color: #1a5276; border-radius:8px;">
    <h2 style="font-size:20px; color:#ffffff; margin:0;">📋 ${periodLabel} 전략 점검</h2>
    <p style="font-size:12px; color:#aed6f1; margin:8px 0 0 0;">분석 기간: ${halfYearAgoStr} ~ ${todayStr}</p>
  </div>`;

  // 6개월 종합 통계
  body += `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="6" style="margin-bottom:20px;">
    <tr>
      ${emailStatCard_("6개월 총 알림", allAlerts.length + "건", "")}
      ${emailStatCard_("총 구인 공고", jobStats.total + "건", "", "#27ae60")}
      ${emailStatCard_("공식 변경", allOfficial.length + "건", "", "#e74c3c")}
    </tr>
  </table>`;

  // Phase 4: 6개월 종합 트렌드 차트
  const jobMonthlyData = {};
  if (jobStats.jobs) {
    for (const row of jobStats.jobs) {
      const mk = String(row[0]).substring(0, 7);
      jobMonthlyData[mk] = (jobMonthlyData[mk] || 0) + 1;
    }
  }
  const biAnnualChartUrl = createBiAnnualChartUrl_(allRates, jobMonthlyData);
  if (biAnnualChartUrl) {
    body += emailChartImage_(biAnnualChartUrl, "6개월 종합 트렌드");
  }

  // ━━━ 1. 제도 변화 종합 ━━━
  let policyContent = "";

  // Phase 4: SkillSelect 최신 데이터
  const ssContent = buildSkillSelectEmailSection_();
  if (ssContent) {
    policyContent += `<div style="margin-bottom:12px;"><strong style="font-size:13px; color:#1a5276;">🎯 SkillSelect 최신 현황</strong></div>`;
    policyContent += ssContent;
  }

  if (allOfficial.length > 0) {
    const officialByCategory = groupBy_(allOfficial, 2);

    for (const [cat, items] of Object.entries(officialByCategory)) {
      const catLabelsMap = {
        visa: "🛂 비자/이민 정책",
        registration: "📋 등록/인증 기준",
        job: "💼 구인 관련",
        general: "📰 기타"
      };
      policyContent += `<div style="margin-bottom:12px; margin-top:12px;">
        <strong style="font-size:13px; color:#1a5276;">${catLabelsMap[cat] || cat}</strong>
      </div>`;

      for (const row of items) {
        policyContent += `
        <div style="margin-bottom:8px; padding:8px; background:#f8f9fa; border-radius:4px; border-left:3px solid #2e86c1;">
          <div style="font-size:11px; color:#999;">${escapeHtml_(row[0])}</div>
          <a href="${escapeHtml_(row[5])}" style="color:#2e86c1; text-decoration:none; font-size:13px;">
            ${escapeHtml_(row[3])}
          </a>
          <div style="font-size:12px; color:#555;">${escapeHtml_(truncate_(row[4], 200))}</div>
        </div>`;
      }
    }
  } else {
    policyContent += emailEmpty_("이 기간 동안 감지된 공식 변경 사항 없음. 아래 링크에서 직접 확인 권장.");
  }

  policyContent += `
  <div style="margin-top:16px; padding:12px; background:#fff3e0; border-radius:6px;">
    <strong style="font-size:12px;">🔍 반드시 직접 확인할 항목:</strong>
    <ul style="margin:8px 0; padding-left:20px; font-size:12px; line-height:2;">
      <li><a href="https://www.physiotherapyboard.gov.au/Registration.aspx" style="color:#e65100;">AHPRA 등록 기준 (영어 요건 변경 여부)</a></li>
      <li><a href="https://physiocouncil.com.au/" style="color:#e65100;">APC 평가 경로 (APEP 업데이트)</a></li>
      <li><a href="https://immi.homeaffairs.gov.au/visas/working-in-australia/skill-occupation-list" style="color:#e65100;">물리치료사 252511 직업목록 유지 여부</a></li>
      <li><a href="https://joboutlook.gov.au/" style="color:#e65100;">Job Outlook 고용 전망 데이터</a></li>
    </ul>
  </div>`;

  body += emailSection_("🏛", "제도 변화 종합", policyContent, "#e3f2fd");

  // ━━━ 2. 6개월 구인 시장 동향 ━━━
  let jobTrendContent = "";
  if (jobStats.total > 0) {
    const monthlyAvg = Math.round(jobStats.total / 6 * 10) / 10;
    const salaryStr = jobStats.salaryRange
      ? `AUD $${formatNumber_(jobStats.salaryRange.min)} – $${formatNumber_(jobStats.salaryRange.max)}`
      : "데이터 부족";

    jobTrendContent += `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="6" style="margin-bottom:12px;">
      <tr>
        ${emailStatCard_("6개월 총 공고", jobStats.total + "건", "")}
        ${emailStatCard_("월 평균", monthlyAvg + "건", "")}
        ${emailStatCard_("급여 범위", salaryStr, "", "#27ae60")}
      </tr>
    </table>`;

    // 월별 구인 추이 차트
    const jobChartUrl = createJobTrendChartUrl_(jobMonthlyData);
    jobTrendContent += emailChartImage_(jobChartUrl, "월별 구인 공고 추이");

    // 지역별 분포
    if (Object.keys(jobStats.byRegion).length > 0) {
      jobTrendContent += `<div style="margin-top:8px;"><strong style="font-size:12px;">📍 지역별 분포:</strong></div>`;
      jobTrendContent += `<div style="font-size:12px; line-height:1.8;">`;
      const sortedRegions = Object.entries(jobStats.byRegion).sort((a, b) => b[1] - a[1]);
      for (const [region, count] of sortedRegions.slice(0, 8)) {
        const pct = Math.round((count / jobStats.total) * 100);
        jobTrendContent += `${escapeHtml_(region)}: <strong>${count}건</strong> (${pct}%)<br>`;
      }
      jobTrendContent += `</div>`;
    }
  } else {
    jobTrendContent = emailEmpty_("구인 공고 데이터 없음");
  }
  body += emailSection_("💼", "6개월 구인 시장 동향", jobTrendContent, "#e8f5e9");

  // ━━━ 3. 6개월 환율 동향 ━━━
  let rateContent = "";
  if (allRates.length > 0) {
    const avgRate = Math.round(allRates.reduce((s, r) => s + Number(r[1]), 0) / allRates.length);
    const maxRate = Math.round(Math.max(...allRates.map(r => Number(r[1]))));
    const minRate = Math.round(Math.min(...allRates.map(r => Number(r[1]))));
    const startRate = Number(allRates[0][1]);
    const endRate = Number(allRates[allRates.length - 1][1]);
    const totalChange = Math.round(endRate - startRate);
    const changePercent = Math.round(((endRate - startRate) / startRate) * 100 * 10) / 10;

    rateContent += `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="6">
      <tr>
        ${emailStatCard_("6개월 평균", formatNumber_(avgRate) + "원", "")}
        ${emailStatCard_("총 변동", formatChange_(totalChange) + "원", changePercent >= 0 ? "+" + changePercent + "%" : changePercent + "%")}
        ${emailStatCard_("범위", formatNumber_(minRate) + "~" + formatNumber_(maxRate), "")}
      </tr>
    </table>`;

    // Phase 4: 환율 추이 차트
    const rateChartUrl = createRateChartUrl_(allRates);
    rateContent += emailChartImage_(rateChartUrl, "6개월 환율 추이 차트");

    // 월별 요약 테이블
    rateContent += `<table style="width:100%; font-size:12px; border-collapse:collapse; margin-top:12px;">`;
    rateContent += `<tr style="background:#fef3e2;">
      <td style="padding:6px; font-weight:bold;">월</td>
      <td style="padding:6px; font-weight:bold; text-align:right;">평균 환율</td>
      <td style="padding:6px; font-weight:bold; text-align:right;">최고</td>
      <td style="padding:6px; font-weight:bold; text-align:right;">최저</td>
    </tr>`;

    const ratesByMonth = {};
    for (const row of allRates) {
      const monthKey = String(row[0]).substring(0, 7);
      if (!ratesByMonth[monthKey]) ratesByMonth[monthKey] = [];
      ratesByMonth[monthKey].push(Number(row[1]));
    }

    for (const [monthKey, rates] of Object.entries(ratesByMonth).sort()) {
      const mAvg = Math.round(rates.reduce((s, r) => s + r, 0) / rates.length);
      const mMax = Math.round(Math.max(...rates));
      const mMin = Math.round(Math.min(...rates));
      rateContent += `<tr>
        <td style="padding:4px 6px; border-bottom:1px solid #eee;">${monthKey}</td>
        <td style="padding:4px 6px; border-bottom:1px solid #eee; text-align:right;">${formatNumber_(mAvg)}</td>
        <td style="padding:4px 6px; border-bottom:1px solid #eee; text-align:right;">${formatNumber_(mMax)}</td>
        <td style="padding:4px 6px; border-bottom:1px solid #eee; text-align:right;">${formatNumber_(mMin)}</td>
      </tr>`;
    }
    rateContent += `</table>`;

    // 학비 환산 참고
    rateContent += `
    <div style="margin-top:12px; padding:10px; background:#e8f5e9; border-radius:4px; font-size:12px;">
      💡 <strong>학비 환산 참고</strong> (현재 환율 ${formatNumber_(endRate)}원 기준):<br>
      · 2년 석사 학비 AUD $100,000 ≈ ₩${formatNumber_(Math.round(endRate * 100000 / 10000))}만원<br>
      · 3년 DPT 학비 AUD $180,000 ≈ ₩${formatNumber_(Math.round(endRate * 180000 / 10000))}만원<br>
      · 월 생활비 AUD $2,000 ≈ ₩${formatNumber_(Math.round(endRate * 2000 / 10000))}만원
    </div>`;
  } else {
    rateContent = emailEmpty_("환율 데이터 없음");
  }
  body += emailSection_("💰", "6개월 환율 동향 & 학비 영향", rateContent, "#fef9e7");

  // ━━━ 4. 대학별 비교표 (Phase 4) ━━━
  let uniContent = buildUniversityComparisonHtml_();
  body += emailSection_("🎓", "대학별 학비/프로그램 비교", uniContent, "#f3e5f5");

  // ━━━ 5. 알림 트렌드 분석 ━━━
  let trendContent = "";
  const alertsByCategory = groupBy_(allAlerts, 3);
  const catLabels = {
    physiotherapy: "🏥 물리치료",
    visa: "🛂 비자/이민",
    registration: "📋 등록",
    job: "💼 구인",
    general: "📰 일반"
  };

  // Phase 4: 카테고리 파이 차트
  const catCounts = {};
  for (const [cat, items] of Object.entries(alertsByCategory)) {
    catCounts[cat] = items.length;
  }
  const pieChartUrl = createCategoryPieUrl_(catCounts);
  trendContent += emailChartImage_(pieChartUrl, "6개월 카테고리별 분포");

  trendContent += `<table style="width:100%; font-size:12px; border-collapse:collapse; margin-top:8px;">`;
  trendContent += `<tr style="background:#e8f4f8;">
    <td style="padding:6px; font-weight:bold;">카테고리</td>
    <td style="padding:6px; font-weight:bold; text-align:right;">6개월 총</td>
    <td style="padding:6px; font-weight:bold; text-align:right;">월평균</td>
  </tr>`;

  for (const [cat, items] of Object.entries(alertsByCategory).sort((a, b) => b[1].length - a[1].length)) {
    const monthly = Math.round(items.length / 6 * 10) / 10;
    trendContent += `<tr>
      <td style="padding:4px 6px; border-bottom:1px solid #eee;">${catLabels[cat] || cat}</td>
      <td style="padding:4px 6px; border-bottom:1px solid #eee; text-align:right; font-weight:bold;">${items.length}</td>
      <td style="padding:4px 6px; border-bottom:1px solid #eee; text-align:right;">${monthly}</td>
    </tr>`;
  }
  trendContent += `</table>`;

  body += emailSection_("📈", "6개월 알림 트렌드", trendContent);

  // ━━━ 6. 나의 준비 체크리스트 (Phase 4: 라이브 연동) ━━━
  const checklistContent = buildChecklistEmailHtml_();
  body += emailSection_("✅", "나의 준비 체크리스트", checklistContent, "#e8f5e9");

  // ━━━ 7. 다음 반기 핵심 일정 ━━━
  const nextHalf = month <= 6 ? "하반기" : "상반기";
  let scheduleContent = `
  <div style="font-size:13px; line-height:2; color:#333;">
    <strong>📅 다음 ${nextHalf} 주요 일정 (예상):</strong><br>
    · SkillSelect 초청 라운드: 매월 진행<br>
    · 대학 지원 마감: 프로그램별 상이 (7~11월 집중)<br>
    · IELTS 시험: 매월 2~4회 시행<br>
    · 비자 정책 연례 업데이트: 7월 (회계연도 기준)<br>
    · OSHC/비자 비용 변경: 7월 예정<br>
  </div>
  <div style="margin-top:12px; padding:10px; background:#e3f2fd; border-radius:4px; font-size:12px;">
    💡 <strong>전략 포인트:</strong> 프로젝트 분석에 따르면, <em>IELTS 8.0 달성</em>과 <em>지역 대학 선택</em>이
    PR 포인트를 가장 크게 높이는 두 가지 핵심 전략입니다.
  </div>`;

  body += emailSection_("📆", "다음 반기 전망", scheduleContent, "#fff3e0");

  // 제목 & 발송
  const progress = getChecklistProgress_();
  const subject = `${CONFIG.emailSubject.biannual} ${periodLabel} — 전략 점검 & 준비 진행률 ${progress.percentage}%`;
  const html = emailWrapper_(`반기 전략 리뷰 — ${periodLabel}`, body);

  sendEmail_(subject, html);
  setSetting_("last_biannual_sent", new Date().toISOString());

  logInfo_("BiAnnual", "=== 반기 리뷰 발송 완료 ===");
}
