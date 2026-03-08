/**
 * ============================================================
 * AU-PT AutoMail System — Action Guide
 * ============================================================
 * 인사이트 기반 할 일 추천, D-day 카운트다운, PR 포인트 시뮬레이션
 * ============================================================
 */

/**
 * "이번 주 할 일" HTML 생성
 * @returns {string} HTML
 */
function buildWeeklyTodoHtml_() {
  var todos = [];
  var todayStr = today_();
  var weekAgoStr = daysAgo_(7);

  try {
    // 1. 환율 기반 추천
    var rateData = getLatestExchangeRate_();
    if (rateData && rateData.rate) {
      var weekRates = getRowsByDateRange_(CONFIG.sheets.exchangeRate, 0, daysAgo_(30), todayStr);
      if (weekRates.length >= 7) {
        var avg30 = weekRates.reduce(function(s, r) { return s + Number(r[1]); }, 0) / weekRates.length;
        if (rateData.rate < avg30 * 0.98) {
          todos.push({
            text: "&#54872;&#50984; &#50976;&#47532; &#8212; &#51088;&#44552; &#51060;&#52404; &#44160;&#53664; (30&#51068; &#54217;&#44512; &#45824;&#48708; &#51200;&#51216;)",
            priority: "high",
            link: ""
          });
        }
      }
    }

    // 2. 새 구인 공고 기반
    var recentJobs = getRowsByDateRange_(CONFIG.sheets.jobListings, 0, weekAgoStr, todayStr);
    if (recentJobs.length > 0) {
      todos.push({
        text: "&#49888;&#44508; &#52292;&#50857; &#44277;&#44256; " + recentJobs.length + "&#44148; &#54869;&#51064; &#48143; &#51648;&#50896; &#44160;&#53664;",
        priority: recentJobs.length >= 5 ? "high" : "medium",
        link: "https://www.seek.com.au/physiotherapist-jobs"
      });
    }

    // 3. 공식 변경 감지
    var recentOfficial = getRowsByDateRange_(CONFIG.sheets.officialUpdates, 0, weekAgoStr, todayStr);
    if (recentOfficial.length > 0) {
      todos.push({
        text: "&#44277;&#49885; &#44592;&#44288; &#48320;&#44221;&#49324;&#54637; " + recentOfficial.length + "&#44148; &#54869;&#51064; &#54596;&#50836;",
        priority: "high",
        link: ""
      });
    }

    // 4. D-day 기반 리마인더
    var milestones = getDdayMilestones_();
    for (var i = 0; i < milestones.length; i++) {
      var ms = milestones[i];
      if (ms.daysLeft > 0 && ms.daysLeft <= 14) {
        todos.push({
          text: ms.name + " D-" + ms.daysLeft + " &#8212; &#51456;&#48708; &#49345;&#53468; &#51216;&#44160;",
          priority: ms.daysLeft <= 7 ? "high" : "medium",
          link: ""
        });
      }
    }

    // 5. 체크리스트 미완료 항목 리마인더
    try {
      var progress = getChecklistProgress_();
      if (progress && progress.overall < 50) {
        todos.push({
          text: "&#52404;&#53356;&#47532;&#49828;&#53944; &#51652;&#54665;&#47456; " + progress.overall + "% &#8212; &#48120;&#50756;&#47308; &#54637;&#47785; &#54869;&#51064;",
          priority: "low",
          link: ""
        });
      }
    } catch (e) { /* skip */ }

  } catch (e) {
    logWarn_("ActionGuide", "Todo generation error: " + e.message);
  }

  // 없으면 기본 메시지
  if (todos.length === 0) {
    return emailEmpty_("&#51060;&#48264; &#51452; &#53945;&#48324;&#54620; &#54624; &#51068;&#51060; &#50630;&#49845;&#45768;&#45796;. &#44984;&#51456;&#55176; &#51456;&#48708;&#54616;&#44256; &#44228;&#49901;&#45768;&#45796;!");
  }

  var html = "";
  for (var t = 0; t < todos.length; t++) {
    html += emailTodoItem_(todos[t]);
  }
  return html;
}


/**
 * D-day 카운트다운 카드 HTML 렌더링
 * @param {number} maxCards — 최대 표시 수
 * @returns {string} HTML
 */
function buildDdayCountdownHtml_(maxCards) {
  maxCards = maxCards || 5;
  var milestones = getDdayMilestones_();

  // 날짜 설정이 안 된 항목 제거
  milestones = milestones.filter(function(m) { return m.date && m.daysLeft !== null; });

  if (milestones.length === 0) {
    return emailEmpty_("D-day &#47560;&#51068;&#49828;&#53668;&#51060; &#49444;&#51221;&#46104;&#51648; &#50506;&#50520;&#49845;&#45768;&#45796;. Settings &#49884;&#53944;&#50640;&#49436; &#45216;&#51676;&#47484; &#51077;&#47141;&#54616;&#49464;&#50836;.");
  }

  // D-day 가까운 순 정렬
  milestones.sort(function(a, b) { return a.daysLeft - b.daysLeft; });

  var html = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">';
  var displayed = milestones.slice(0, maxCards);
  for (var i = 0; i < displayed.length; i += 2) {
    html += "<tr>";
    html += emailDdayCard_(displayed[i]);
    if (i + 1 < displayed.length) {
      html += emailDdayCard_(displayed[i + 1]);
    } else {
      html += '<td style="width:50%;"></td>';
    }
    html += "</tr>";
  }
  html += "</table>";

  return html;
}


/**
 * PR 포인트 시뮬레이션 HTML
 * @returns {string} HTML
 */
function buildPrPointsSimulationHtml_() {
  var pts = CONFIG.prPointsTable;
  var target = pts.targetCutoff;

  // Settings 시트에서 개인 설정 읽기
  var ageGroup = getSetting_("pr_age_group") || "25-32";
  var englishLevel = getSetting_("pr_english") || "IELTS 7.0";
  var education = getSetting_("pr_education") || "학사";
  var experience = getSetting_("pr_experience") || "3년 미만";
  var region = getSetting_("pr_region") || "Regional";
  var nomination = getSetting_("pr_nomination") || "";
  var partner = getSetting_("pr_partner") || "싱글/비기술";
  var hasNaati = getSetting_("pr_naati") === "TRUE";
  var hasPY = getSetting_("pr_professional_year") === "TRUE";

  // 포인트 계산
  var score = calculatePrPoints_(ageGroup, englishLevel, education, experience, region, nomination, partner, hasNaati, hasPY);
  var gap = target - score.total;

  // HTML 구성
  var html = emailPrPointsBar_(score.total, target);

  // 점수 내역 테이블
  html += '<table style="width:100%; font-size:12px; border-collapse:collapse; margin-top:8px;">';
  html += '<tr style="background:#e3f2fd;"><td style="padding:5px 8px; font-weight:bold;">&#54637;&#47785;</td><td style="padding:5px 8px; font-weight:bold;">&#49444;&#51221;</td><td style="padding:5px 8px; font-weight:bold; text-align:right;">&#51216;&#49688;</td></tr>';

  var items = score.breakdown;
  for (var i = 0; i < items.length; i++) {
    html += '<tr><td style="padding:3px 8px; border-bottom:1px solid #eee;">' + escapeHtml_(items[i].label) + '</td>';
    html += '<td style="padding:3px 8px; border-bottom:1px solid #eee; color:#666;">' + escapeHtml_(items[i].setting) + '</td>';
    html += '<td style="padding:3px 8px; border-bottom:1px solid #eee; text-align:right; font-weight:bold;">' + items[i].points + '</td></tr>';
  }
  html += '<tr style="background:#f5f5f5;"><td style="padding:5px 8px; font-weight:bold;" colspan="2">&#54633;&#44228;</td>';
  html += '<td style="padding:5px 8px; font-weight:bold; text-align:right; font-size:14px; color:#1a5276;">' + score.total + '&#51216;</td></tr>';
  html += '</table>';

  // 개선 제안 (gap > 0일 때)
  if (gap > 0) {
    html += '<div style="margin-top:12px; padding:10px; background:#fff3e0; border-radius:4px; border-left:3px solid #ff9800;">';
    html += '<div style="font-size:12px; font-weight:bold; color:#e65100; margin-bottom:6px;">&#128161; &#54252;&#51064;&#53944; &#44060;&#49440; &#51228;&#50504;:</div>';

    var suggestions = generatePrSuggestions_(score, pts);
    for (var s = 0; s < suggestions.length && s < 3; s++) {
      html += '<div style="font-size:12px; margin-bottom:4px; color:#333;">&#8226; ' + escapeHtml_(suggestions[s]) + '</div>';
    }
    html += '</div>';
  }

  // 면책 문구
  html += '<div style="margin-top:8px; font-size:10px; color:#999; text-align:center;">&#8251; &#52280;&#44256;&#50857; &#49884;&#47932;&#47112;&#51060;&#49496;&#51077;&#45768;&#45796;. &#51221;&#54869;&#54620; &#54252;&#51064;&#53944;&#45716; &#51060;&#48124; &#51204;&#47928;&#44032;&#50752; &#49345;&#45812;&#54616;&#49464;&#50836;.</div>';

  return html;
}


/**
 * Settings 시트에서 D-day 마일스톤 읽기
 * @returns {Array} [{name, date, daysLeft, category, icon}, ...]
 */
function getDdayMilestones_() {
  var defaults = CONFIG.defaultMilestones;
  var milestones = [];
  var now = new Date();

  for (var i = 0; i < defaults.length; i++) {
    var ms = defaults[i];
    var dateStr = getSetting_("milestone_" + i + "_date") || ms.date;
    var name = getSetting_("milestone_" + i + "_name") || ms.name;

    var daysLeft = null;
    if (dateStr) {
      try {
        var target = new Date(dateStr);
        daysLeft = Math.ceil((target - now) / 86400000);
      } catch (e) {
        daysLeft = null;
      }
    }

    milestones.push({
      name: name,
      date: dateStr,
      daysLeft: daysLeft,
      category: ms.category,
      icon: ms.icon
    });
  }

  return milestones;
}


/**
 * PR 포인트 순수 계산 함수
 */
function calculatePrPoints_(ageGroup, englishLevel, education, experience, region, nomination, partner, hasNaati, hasPY) {
  var pts = CONFIG.prPointsTable;
  var breakdown = [];
  var total = 0;

  // 나이
  var agePoints = pts.age[ageGroup] || 0;
  breakdown.push({ label: "&#45208;&#51060;", setting: ageGroup, points: agePoints });
  total += agePoints;

  // 영어
  var engPoints = pts.english[englishLevel] || 0;
  breakdown.push({ label: "&#50689;&#50612;", setting: englishLevel, points: engPoints });
  total += engPoints;

  // 학력
  var eduPoints = pts.education[education] || 0;
  breakdown.push({ label: "&#54617;&#47141;", setting: education, points: eduPoints });
  total += eduPoints;

  // 호주 학위 보너스
  if (education.indexOf("호주") >= 0) {
    var auEduBonus = pts.education["호주 석사/박사"] || 5;
    breakdown.push({ label: "&#54840;&#51452; &#54617;&#50948; &#44032;&#49328;", setting: "&#54840;&#51452; &#54617;&#50948;", points: auEduBonus });
    total += auEduBonus;
  }

  // 경력
  var expPoints = pts.experience[experience] || 0;
  breakdown.push({ label: "&#44221;&#47141;", setting: experience, points: expPoints });
  total += expPoints;

  // 지역
  var regPoints = pts.region[region] || 0;
  breakdown.push({ label: "&#51648;&#50669;", setting: region, points: regPoints });
  total += regPoints;

  // 주정부 노미네이션
  if (nomination && pts.nomination[nomination]) {
    var nomPoints = pts.nomination[nomination];
    breakdown.push({ label: "&#45765;&#48120;&#45348;&#51060;&#49496;", setting: nomination, points: nomPoints });
    total += nomPoints;
  }

  // 파트너
  var partnerPoints = pts.partner[partner] || 0;
  breakdown.push({ label: "&#54028;&#53944;&#45320;", setting: partner, points: partnerPoints });
  total += partnerPoints;

  // NAATI
  if (hasNaati) {
    breakdown.push({ label: "NAATI", setting: "&#51064;&#51613;", points: pts.naati });
    total += pts.naati;
  }

  // Professional Year
  if (hasPY) {
    breakdown.push({ label: "Professional Year", setting: "&#50756;&#47308;", points: pts.professionalYear });
    total += pts.professionalYear;
  }

  return { total: total, breakdown: breakdown };
}


/**
 * PR 포인트 개선 제안 생성
 */
function generatePrSuggestions_(score, pts) {
  var suggestions = [];
  var currentEnglish = "";
  var currentRegion = "";

  for (var i = 0; i < score.breakdown.length; i++) {
    var item = score.breakdown[i];
    if (item.label.indexOf("영어") >= 0 || item.label.indexOf("\uc601\uc5b4") >= 0) currentEnglish = item.setting;
    if (item.label.indexOf("지역") >= 0 || item.label.indexOf("\uc9c0\uc5ed") >= 0) currentRegion = item.setting;
  }

  // 영어 개선
  if (currentEnglish === "IELTS 7.0") {
    suggestions.push("IELTS 8.0 &#45804;&#49457; &#49884; +10&#51216; (&#54788;&#51116; 10 &#8594; 20&#51216;)");
  } else if (currentEnglish === "IELTS 6.0") {
    suggestions.push("IELTS 7.0 &#45804;&#49457; &#49884; +10&#51216; (&#54788;&#51116; 0 &#8594; 10&#51216;)");
  }

  // 지역 개선
  if (currentRegion === "Metro") {
    suggestions.push("Regional &#51648;&#50669; &#49440;&#53469; &#49884; +15&#51216;");
  }

  // NAATI
  var hasNaati = score.breakdown.some(function(b) { return b.label === "NAATI"; });
  if (!hasNaati) {
    suggestions.push("NAATI &#51064;&#51613; &#52712;&#46301; &#49884; +5&#51216;");
  }

  // Professional Year
  var hasPY = score.breakdown.some(function(b) { return b.label === "Professional Year"; });
  if (!hasPY) {
    suggestions.push("Professional Year &#50756;&#47308; &#49884; +5&#51216;");
  }

  return suggestions;
}
