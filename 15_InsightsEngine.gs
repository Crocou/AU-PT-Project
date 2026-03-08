/**
 * ============================================================
 * AU-PT AutoMail System — Insights Engine
 * ============================================================
 * 규칙 기반 인사이트 생성 (AI 없이)
 * 환율/공고/알림 데이터를 분석하여 핵심 인사이트 추출
 * ============================================================
 */

/**
 * 일일 인사이트 생성
 * @returns {Array} [{type, severity, icon, title, detail, metric}, ...]
 */
function generateDailyInsights_() {
  var insights = [];
  var todayStr = today_();
  var yesterdayStr = daysAgo_(1);

  // ─── 1. 환율 분석 ───
  try {
    var rateData = getLatestExchangeRate_();
    if (rateData && rateData.rate) {
      // 7일 이동평균 대비 편차
      var weekRates = getRowsByDateRange_(CONFIG.sheets.exchangeRate, 0, daysAgo_(7), todayStr);
      if (weekRates.length >= 3) {
        var avg7 = weekRates.reduce(function(s, r) { return s + Number(r[1]); }, 0) / weekRates.length;
        var deviation = ((rateData.rate - avg7) / avg7) * 100;
        var threshold = CONFIG.insightThresholds.rateDeviation;

        if (Math.abs(deviation) >= threshold) {
          var isUp = deviation > 0;
          insights.push({
            type: "rate_deviation",
            severity: Math.abs(deviation) >= threshold * 2 ? "critical" : "warning",
            icon: isUp ? "&#9650;" : "&#9660;",
            title: "&#54872;&#50984; " + (isUp ? "&#44553;&#46321;" : "&#44553;&#46973;") + " (" + (isUp ? "+" : "") + deviation.toFixed(1) + "%)",
            detail: "7&#51068; &#54217;&#44512; " + formatNumber_(Math.round(avg7)) + "&#50896; &#45824;&#48708; " + formatNumber_(rateData.rate) + "&#50896;",
            metric: deviation
          });
        }

        // 라운드넘버 돌파 감지
        var roundNums = CONFIG.insightThresholds.rateRoundNumbers;
        if (weekRates.length >= 2) {
          var prevRate = Number(weekRates[weekRates.length - 2][1]);
          for (var ri = 0; ri < roundNums.length; ri++) {
            var rn = roundNums[ri];
            if ((prevRate < rn && rateData.rate >= rn) || (prevRate > rn && rateData.rate <= rn)) {
              insights.push({
                type: "rate_round",
                severity: "warning",
                icon: "&#128176;",
                title: formatNumber_(rn) + "&#50896; &#46028;&#54028;",
                detail: formatNumber_(Math.round(prevRate)) + " &#8594; " + formatNumber_(rateData.rate) + "&#50896;",
                metric: rn
              });
              break;
            }
          }
        }

        // 환율 추세 판단
        var trend = classifyRateTrend_(weekRates);
        if (trend.type !== "flat") {
          insights.push({
            type: "rate_trend",
            severity: "info",
            icon: trend.type === "rising" ? "&#128200;" : "&#128201;",
            title: "&#54872;&#50984; " + (trend.type === "rising" ? "&#49345;&#49849;" : "&#54616;&#46973;") + " &#52628;&#49464; (" + trend.days + "&#51068; &#50672;&#49549;)",
            detail: trend.detail,
            metric: trend.days
          });
        }
      }
    }
  } catch (e) {
    logWarn_("Insights", "Rate analysis error: " + e.message);
  }

  // ─── 2. 알림 분석 ───
  try {
    var todayAlerts = getRowsByDate_(CONFIG.sheets.dailyAlerts, 0, todayStr);
    var yesterdayAlerts = getRowsByDate_(CONFIG.sheets.dailyAlerts, 0, yesterdayStr);
    var allAlerts = todayAlerts.concat(yesterdayAlerts);

    if (allAlerts.length > 0) {
      // 카테고리별 집계
      var catCounts = {};
      for (var ai = 0; ai < allAlerts.length; ai++) {
        var cat = allAlerts[ai][3] || "general";
        catCounts[cat] = (catCounts[cat] || 0) + 1;
      }

      // 주목할 카테고리
      var spikeThreshold = CONFIG.insightThresholds.alertSpike;
      var catKeys = Object.keys(catCounts);
      for (var ci = 0; ci < catKeys.length; ci++) {
        var ck = catKeys[ci];
        if (catCounts[ck] >= spikeThreshold) {
          var catLabel = { physiotherapy: "&#47932;&#47532;&#52824;&#47308;", visa: "&#48708;&#51088;", registration: "&#46321;&#47197;", job: "&#44396;&#51064;" }[ck] || ck;
          insights.push({
            type: "alert_spike",
            severity: "info",
            icon: "&#128161;",
            title: catLabel + " &#48516;&#50556; &#51452;&#47785; (" + catCounts[ck] + "&#44148;)",
            detail: "&#54876;&#48156;&#54620; &#53664;&#54589;&#51060; &#44048;&#51648;&#46104;&#50632;&#49845;&#45768;&#45796;",
            metric: catCounts[ck]
          });
        }
      }
    }
  } catch (e) {
    logWarn_("Insights", "Alert analysis error: " + e.message);
  }

  // ─── 3. 공식 업데이트 감지 ───
  try {
    var officialToday = getRowsByDate_(CONFIG.sheets.officialUpdates, 0, todayStr);
    var officialYesterday = getRowsByDate_(CONFIG.sheets.officialUpdates, 0, yesterdayStr);
    var allOfficial = officialToday.concat(officialYesterday);

    if (allOfficial.length > 0) {
      insights.push({
        type: "official_update",
        severity: "critical",
        icon: "&#127963;",
        title: "&#44277;&#49885; &#44592;&#44288; &#50629;&#45936;&#51060;&#53944; " + allOfficial.length + "&#44148; &#44048;&#51648;",
        detail: escapeHtml_(truncate_(allOfficial[0][3], 60)),
        metric: allOfficial.length
      });
    }
  } catch (e) {
    logWarn_("Insights", "Official update analysis error: " + e.message);
  }

  // ─── 4. 구인 공고 ───
  try {
    var jobsToday = getRowsByDate_(CONFIG.sheets.jobListings, 0, todayStr);
    var jobsYesterday = getRowsByDate_(CONFIG.sheets.jobListings, 0, yesterdayStr);
    var allJobs = jobsToday.concat(jobsYesterday);
    if (allJobs.length >= 3) {
      insights.push({
        type: "job_burst",
        severity: "info",
        icon: "&#128188;",
        title: "&#49888;&#44508; &#44277;&#44256; " + allJobs.length + "&#44148; &#46321;&#47197;",
        detail: "&#52292;&#50857; &#49884;&#51109;&#51060; &#54876;&#48156;&#54633;&#45768;&#45796;",
        metric: allJobs.length
      });
    }
  } catch (e) {
    logWarn_("Insights", "Job analysis error: " + e.message);
  }

  // 심각도 순 정렬 (critical > warning > info)
  var severityOrder = { critical: 0, warning: 1, info: 2 };
  insights.sort(function(a, b) {
    return (severityOrder[a.severity] || 9) - (severityOrder[b.severity] || 9);
  });

  return insights.slice(0, CONFIG.insightThresholds.maxInsights);
}


/**
 * 주간 인사이트 생성 (전주 대비 비교)
 */
function generateWeeklyInsights_() {
  var insights = [];
  var todayStr = today_();
  var weekAgoStr = daysAgo_(7);
  var twoWeeksAgoStr = daysAgo_(14);

  try {
    // 이번 주 vs 지난 주 알림
    var thisWeekAlerts = getRowsByDateRange_(CONFIG.sheets.dailyAlerts, 0, weekAgoStr, todayStr);
    var lastWeekAlerts = getRowsByDateRange_(CONFIG.sheets.dailyAlerts, 0, twoWeeksAgoStr, weekAgoStr);

    if (lastWeekAlerts.length > 0) {
      var alertChange = thisWeekAlerts.length - lastWeekAlerts.length;
      var alertPct = Math.round((alertChange / lastWeekAlerts.length) * 100);
      if (Math.abs(alertPct) >= 30) {
        insights.push({
          type: "weekly_alert_change",
          severity: Math.abs(alertPct) >= 50 ? "warning" : "info",
          icon: alertChange > 0 ? "&#9650;" : "&#9660;",
          title: "&#51452;&#44036; &#50508;&#47548; " + (alertChange > 0 ? "+" : "") + alertPct + "% &#48320;&#54868;",
          detail: "&#51060;&#48264; &#51452; " + thisWeekAlerts.length + "&#44148; vs &#51648;&#45212; &#51452; " + lastWeekAlerts.length + "&#44148;",
          metric: alertPct
        });
      }
    }

    // 이번 주 vs 지난 주 공고
    var thisWeekJobs = getRowsByDateRange_(CONFIG.sheets.jobListings, 0, weekAgoStr, todayStr);
    var lastWeekJobs = getRowsByDateRange_(CONFIG.sheets.jobListings, 0, twoWeeksAgoStr, weekAgoStr);

    if (lastWeekJobs.length > 0 && thisWeekJobs.length > 0) {
      var jobRatio = thisWeekJobs.length / lastWeekJobs.length;
      if (jobRatio >= CONFIG.insightThresholds.jobSpike) {
        insights.push({
          type: "job_spike",
          severity: "warning",
          icon: "&#128293;",
          title: "&#44396;&#51064; &#49884;&#51109; &#54876;&#48156; (&#51204;&#51452; &#45824;&#48708; " + jobRatio.toFixed(1) + "&#48176;)",
          detail: "&#51060;&#48264; &#51452; " + thisWeekJobs.length + "&#44148; &#49888;&#44508; &#46321;&#47197;",
          metric: jobRatio
        });
      }
    }

    // 환율 주간 추이
    var weekRates = getRowsByDateRange_(CONFIG.sheets.exchangeRate, 0, weekAgoStr, todayStr);
    if (weekRates.length >= 3) {
      var startRate = Number(weekRates[0][1]);
      var endRate = Number(weekRates[weekRates.length - 1][1]);
      var weekChange = endRate - startRate;
      var weekPct = ((weekChange / startRate) * 100).toFixed(1);

      if (Math.abs(Number(weekPct)) >= 1.0) {
        insights.push({
          type: "weekly_rate",
          severity: Math.abs(Number(weekPct)) >= 3 ? "warning" : "info",
          icon: weekChange > 0 ? "&#128200;" : "&#128201;",
          title: "&#51452;&#44036; &#54872;&#50984; " + (weekChange > 0 ? "+" : "") + weekPct + "%",
          detail: formatNumber_(Math.round(startRate)) + " &#8594; " + formatNumber_(Math.round(endRate)) + "&#50896;",
          metric: Number(weekPct)
        });
      }
    }

    // 공식 업데이트
    var weekOfficial = getRowsByDateRange_(CONFIG.sheets.officialUpdates, 0, weekAgoStr, todayStr);
    if (weekOfficial.length > 0) {
      insights.push({
        type: "official_update",
        severity: "critical",
        icon: "&#127963;",
        title: "&#44277;&#49885; &#50629;&#45936;&#51060;&#53944; " + weekOfficial.length + "&#44148;",
        detail: escapeHtml_(truncate_(weekOfficial[0][3], 60)),
        metric: weekOfficial.length
      });
    }
  } catch (e) {
    logWarn_("Insights", "Weekly insights error: " + e.message);
  }

  var severityOrder = { critical: 0, warning: 1, info: 2 };
  insights.sort(function(a, b) {
    return (severityOrder[a.severity] || 9) - (severityOrder[b.severity] || 9);
  });

  return insights.slice(0, CONFIG.insightThresholds.maxInsights);
}


/**
 * 월간 인사이트 생성
 */
function generateMonthlyInsights_() {
  var insights = [];
  var todayStr = today_();
  var monthAgoStr = daysAgo_(30);
  var twoMonthsAgoStr = daysAgo_(60);

  try {
    // 이번 달 vs 지난 달 비교
    var thisMonthAlerts = getRowsByDateRange_(CONFIG.sheets.dailyAlerts, 0, monthAgoStr, todayStr);
    var lastMonthAlerts = getRowsByDateRange_(CONFIG.sheets.dailyAlerts, 0, twoMonthsAgoStr, monthAgoStr);

    if (lastMonthAlerts.length > 0) {
      var alertChange = thisMonthAlerts.length - lastMonthAlerts.length;
      var alertPct = Math.round((alertChange / lastMonthAlerts.length) * 100);
      insights.push({
        type: "monthly_alert_trend",
        severity: Math.abs(alertPct) >= 50 ? "warning" : "info",
        icon: alertChange >= 0 ? "&#9650;" : "&#9660;",
        title: "&#50900;&#44036; &#50508;&#47548; " + (alertChange >= 0 ? "+" : "") + alertPct + "%",
        detail: "&#51060;&#48264; &#45804; " + thisMonthAlerts.length + "&#44148; vs &#51204;&#50900; " + lastMonthAlerts.length + "&#44148;",
        metric: alertPct
      });
    }

    // 공고 추세
    var thisMonthJobs = getRowsByDateRange_(CONFIG.sheets.jobListings, 0, monthAgoStr, todayStr);
    var lastMonthJobs = getRowsByDateRange_(CONFIG.sheets.jobListings, 0, twoMonthsAgoStr, monthAgoStr);

    if (lastMonthJobs.length > 0 && thisMonthJobs.length > 0) {
      var jobChange = thisMonthJobs.length - lastMonthJobs.length;
      var jobPct = Math.round((jobChange / lastMonthJobs.length) * 100);
      insights.push({
        type: "monthly_job_trend",
        severity: Math.abs(jobPct) >= 50 ? "warning" : "info",
        icon: jobChange >= 0 ? "&#128188;" : "&#128201;",
        title: "&#50900;&#44036; &#44277;&#44256; " + (jobChange >= 0 ? "+" : "") + jobPct + "%",
        detail: "&#51060;&#48264; &#45804; " + thisMonthJobs.length + "&#44148; vs &#51204;&#50900; " + lastMonthJobs.length + "&#44148;",
        metric: jobPct
      });
    }

    // 환율 월간 변동
    var monthRates = getRowsByDateRange_(CONFIG.sheets.exchangeRate, 0, monthAgoStr, todayStr);
    if (monthRates.length >= 7) {
      var startRate = Number(monthRates[0][1]);
      var endRate = Number(monthRates[monthRates.length - 1][1]);
      var monthChange = endRate - startRate;
      var monthPct = ((monthChange / startRate) * 100).toFixed(1);
      var maxRate = Math.max.apply(null, monthRates.map(function(r) { return Number(r[1]); }));
      var minRate = Math.min.apply(null, monthRates.map(function(r) { return Number(r[1]); }));
      var volatility = ((maxRate - minRate) / startRate * 100).toFixed(1);

      insights.push({
        type: "monthly_rate",
        severity: Math.abs(Number(monthPct)) >= 5 ? "warning" : "info",
        icon: monthChange >= 0 ? "&#128200;" : "&#128201;",
        title: "&#50900;&#44036; &#54872;&#50984; " + (monthChange >= 0 ? "+" : "") + monthPct + "% (&#48320;&#46041;&#49457; " + volatility + "%)",
        detail: formatNumber_(Math.round(minRate)) + "~" + formatNumber_(Math.round(maxRate)) + "&#50896; &#48276;&#50948;",
        metric: Number(monthPct)
      });
    }

    // 공식 업데이트
    var monthOfficial = getRowsByDateRange_(CONFIG.sheets.officialUpdates, 0, monthAgoStr, todayStr);
    if (monthOfficial.length > 0) {
      insights.push({
        type: "official_update",
        severity: "critical",
        icon: "&#127963;",
        title: "&#44277;&#49885; &#50629;&#45936;&#51060;&#53944; " + monthOfficial.length + "&#44148;",
        detail: monthOfficial.map(function(r) { return escapeHtml_(truncate_(r[3], 30)); }).join(", "),
        metric: monthOfficial.length
      });
    }
  } catch (e) {
    logWarn_("Insights", "Monthly insights error: " + e.message);
  }

  var severityOrder = { critical: 0, warning: 1, info: 2 };
  insights.sort(function(a, b) {
    return (severityOrder[a.severity] || 9) - (severityOrder[b.severity] || 9);
  });

  return insights.slice(0, CONFIG.insightThresholds.maxInsights);
}


/**
 * 인사이트 배열을 TL;DR 배너 HTML로 렌더링
 */
function buildTldrHtml_(insights) {
  return emailTldrBanner_(insights);
}


/**
 * 크리티컬 인사이트만 경고 배너로 렌더링
 */
function buildRiskAlertHtml_(insights) {
  var html = "";
  var criticals = insights.filter(function(i) { return i.severity === "critical"; });
  for (var i = 0; i < criticals.length; i++) {
    html += emailRiskAlert_(criticals[i].title, criticals[i].detail);
  }
  return html;
}


/**
 * 환율 추세 판단 (상승/하락/보합)
 * @param {Array} rateRows — [[날짜, 환율, ...], ...]
 * @returns {Object} {type: "rising"|"falling"|"flat", days, detail}
 */
function classifyRateTrend_(rateRows) {
  if (!rateRows || rateRows.length < 3) {
    return { type: "flat", days: 0, detail: "" };
  }

  var consecutiveUp = 0;
  var consecutiveDown = 0;

  for (var i = rateRows.length - 1; i >= 1; i--) {
    var current = Number(rateRows[i][1]);
    var prev = Number(rateRows[i - 1][1]);
    if (current > prev) {
      if (consecutiveDown > 0) break;
      consecutiveUp++;
    } else if (current < prev) {
      if (consecutiveUp > 0) break;
      consecutiveDown++;
    } else {
      break;
    }
  }

  if (consecutiveUp >= 3) {
    return {
      type: "rising",
      days: consecutiveUp,
      detail: formatNumber_(Number(rateRows[rateRows.length - consecutiveUp - 1][1])) + " &#8594; " + formatNumber_(Number(rateRows[rateRows.length - 1][1]))
    };
  }
  if (consecutiveDown >= 3) {
    return {
      type: "falling",
      days: consecutiveDown,
      detail: formatNumber_(Number(rateRows[rateRows.length - consecutiveDown - 1][1])) + " &#8594; " + formatNumber_(Number(rateRows[rateRows.length - 1][1]))
    };
  }
  return { type: "flat", days: 0, detail: "" };
}
