/**
 * ============================================================
 * AU-PT AutoMail System — Chart Generation
 * ============================================================
 * Phase 4: 월간 리포트에 차트/그래프 삽입
 * QuickChart.io API를 사용하여 Chart.js 기반 차트 이미지 URL 생성
 * 이메일 HTML에 <img> 태그로 삽입
 * ============================================================
 */

/**
 * 차트용 날짜 레이블 포맷 (MM-DD)
 * Date 객체와 문자열 모두 처리
 */
function chartDateLabel_(dateVal) {
  if (dateVal instanceof Date) {
    var m = dateVal.getMonth() + 1;
    var d = dateVal.getDate();
    return (m < 10 ? "0" : "") + m + "-" + (d < 10 ? "0" : "") + d;
  }
  var s = String(dateVal);
  // yyyy-MM-dd 형식이면 MM-DD만 추출
  if (s.length >= 10 && s.charAt(4) === "-") {
    return s.substring(5, 10);
  }
  // 그 외: 최대 5자만
  return s.substring(0, 5);
}


/**
 * 환율 추이 라인 차트 URL 생성
 * @param {Array} rateData — [[날짜, 환율, 변동, 변동률], ...]
 * @returns {string} 차트 이미지 URL
 */
function createRateChartUrl_(rateData) {
  if (!rateData || rateData.length < 2) return null;

  // 최대 30일 데이터
  const data = rateData.slice(-30);
  const labels = data.map(r => chartDateLabel_(r[0]));
  const values = data.map(r => Number(r[1]));

  const config = {
    type: "line",
    data: {
      labels: labels,
      datasets: [{
        label: "AUD/KRW",
        data: values,
        borderColor: "#2e86c1",
        backgroundColor: "rgba(46,134,193,0.1)",
        fill: true,
        tension: 0.3,
        pointRadius: data.length > 14 ? 0 : 3
      }]
    },
    options: {
      plugins: {
        title: { display: true, text: "AUD/KRW 환율 추이", font: { size: 14 } },
        legend: { display: false }
      },
      scales: {
        y: {
          title: { display: true, text: "KRW" }
        }
      }
    }
  };

  return buildChartUrl_(config, 500, 250);
}


/**
 * 알림 카테고리 파이 차트 URL 생성
 * @param {Object} categoryData — { category: count, ... }
 * @returns {string} 차트 이미지 URL
 */
function createCategoryPieUrl_(categoryData) {
  if (!categoryData || Object.keys(categoryData).length === 0) return null;

  const catLabels = {
    physiotherapy: "물리치료",
    visa: "비자/이민",
    registration: "등록",
    job: "구인",
    general: "일반",
    community: "커뮤니티",
    news: "뉴스"
  };

  const labels = Object.keys(categoryData).map(k => catLabels[k] || k);
  const values = Object.values(categoryData);
  const colors = ["#2e86c1", "#e74c3c", "#27ae60", "#f39c12", "#8e44ad", "#1abc9c", "#95a5a6"];

  const config = {
    type: "doughnut",
    data: {
      labels: labels,
      datasets: [{
        data: values,
        backgroundColor: colors.slice(0, labels.length)
      }]
    },
    options: {
      plugins: {
        title: { display: true, text: "카테고리별 알림 분포", font: { size: 14 } },
        datalabels: {
          display: true,
          formatter: function(value) { return value + "건"; },
          color: "#fff",
          font: { size: 11 }
        }
      }
    }
  };

  return buildChartUrl_(config, 400, 250);
}


/**
 * 구인 공고 트렌드 바 차트 URL 생성
 * @param {Object} monthlyData — { "2026-01": count, "2026-02": count, ... }
 * @returns {string} 차트 이미지 URL
 */
function createJobTrendChartUrl_(monthlyData) {
  if (!monthlyData || Object.keys(monthlyData).length < 2) return null;

  const sorted = Object.entries(monthlyData).sort((a, b) => a[0].localeCompare(b[0]));
  const labels = sorted.map(([k]) => k.substring(5) + "월");
  const values = sorted.map(([, v]) => v);

  const config = {
    type: "bar",
    data: {
      labels: labels,
      datasets: [{
        label: "신규 공고",
        data: values,
        backgroundColor: "#27ae60"
      }]
    },
    options: {
      plugins: {
        title: { display: true, text: "월별 구인 공고 추이", font: { size: 14 } },
        legend: { display: false }
      },
      scales: {
        y: {
          beginAtZero: true,
          title: { display: true, text: "건수" }
        }
      }
    }
  };

  return buildChartUrl_(config, 500, 250);
}


/**
 * 6개월 환율 + 구인 복합 차트 (반기 리포트용)
 */
function createBiAnnualChartUrl_(rateData, jobMonthlyData) {
  if (!rateData || rateData.length < 7) return null;

  // 월별 평균 환율 계산
  const rateByMonth = {};
  for (const row of rateData) {
    var dateVal = row[0];
    var monthKey;
    if (dateVal instanceof Date) {
      var y = dateVal.getFullYear();
      var m = dateVal.getMonth() + 1;
      monthKey = y + "-" + (m < 10 ? "0" : "") + m;
    } else {
      monthKey = String(dateVal).substring(0, 7);
    }
    if (!rateByMonth[monthKey]) rateByMonth[monthKey] = [];
    rateByMonth[monthKey].push(Number(row[1]));
  }

  const months = Object.keys(rateByMonth).sort();
  const avgRates = months.map(m => {
    const vals = rateByMonth[m];
    return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
  });

  const jobValues = jobMonthlyData
    ? months.map(m => jobMonthlyData[m] || 0)
    : [];

  const datasets = [{
    label: "환율 (KRW)",
    data: avgRates,
    borderColor: "#2e86c1",
    backgroundColor: "rgba(46,134,193,0.1)",
    fill: true,
    yAxisID: "y",
    type: "line",
    tension: 0.3
  }];

  if (jobValues.some(v => v > 0)) {
    datasets.push({
      label: "구인 공고 (건)",
      data: jobValues,
      backgroundColor: "rgba(39,174,96,0.6)",
      yAxisID: "y1",
      type: "bar"
    });
  }

  const config = {
    type: "bar",
    data: {
      labels: months.map(m => m.substring(5) + "월"),
      datasets: datasets
    },
    options: {
      plugins: {
        title: { display: true, text: "6개월 종합 트렌드", font: { size: 14 } }
      },
      scales: {
        y: {
          position: "left",
          title: { display: true, text: "환율 (KRW)" }
        },
        y1: {
          position: "right",
          title: { display: true, text: "구인 (건)" },
          grid: { drawOnChartArea: false }
        }
      }
    }
  };

  return buildChartUrl_(config, 550, 280);
}


/**
 * 이번주 vs 지난주 환율 듀얼 라인 차트
 * @param {Array} thisWeekRates — [[날짜, 환율, ...], ...]
 * @param {Array} lastWeekRates — [[날짜, 환율, ...], ...]
 */
function createRateComparisonChartUrl_(thisWeekRates, lastWeekRates) {
  if (!thisWeekRates || thisWeekRates.length < 2) return null;

  var days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  var labels = days.slice(0, Math.max(thisWeekRates.length, (lastWeekRates || []).length));
  var thisValues = thisWeekRates.map(function(r) { return Number(r[1]); });
  var lastValues = lastWeekRates ? lastWeekRates.map(function(r) { return Number(r[1]); }) : [];

  var datasets = [{
    label: "This Week",
    data: thisValues,
    borderColor: "#2e86c1",
    backgroundColor: "rgba(46,134,193,0.1)",
    fill: true,
    tension: 0.3,
    borderWidth: 2
  }];

  if (lastValues.length > 0) {
    datasets.push({
      label: "Last Week",
      data: lastValues,
      borderColor: "#95a5a6",
      borderDash: [5, 3],
      fill: false,
      tension: 0.3,
      borderWidth: 1.5
    });
  }

  var config = {
    type: "line",
    data: { labels: labels, datasets: datasets },
    options: {
      plugins: {
        title: { display: true, text: "AUD/KRW Weekly Comparison", font: { size: 13 } }
      },
      scales: { y: { title: { display: true, text: "KRW" } } }
    }
  };

  return buildChartUrl_(config, 480, 240);
}


/**
 * 지역별 공고 수 수평 막대 차트
 * @param {Object} regionData — {region: count, ...}
 */
function createJobRegionBarChartUrl_(regionData) {
  if (!regionData || Object.keys(regionData).length === 0) return null;

  var sorted = Object.entries(regionData).sort(function(a, b) { return b[1] - a[1]; }).slice(0, 8);
  var labels = sorted.map(function(e) { return e[0]; });
  var values = sorted.map(function(e) { return e[1]; });

  var config = {
    type: "horizontalBar",
    data: {
      labels: labels,
      datasets: [{
        label: "Jobs",
        data: values,
        backgroundColor: "#27ae60"
      }]
    },
    options: {
      plugins: {
        title: { display: true, text: "Region Distribution", font: { size: 13 } },
        legend: { display: false }
      },
      scales: { x: { beginAtZero: true } }
    }
  };

  return buildChartUrl_(config, 480, 240);
}


/**
 * PR 포인트 게이지 차트
 * @param {number} current
 * @param {number} target
 */
function createPrPointsGaugeUrl_(current, target) {
  var pct = Math.min(Math.round((current / target) * 100), 100);
  var remaining = 100 - pct;
  var color = pct >= 100 ? "#43a047" : pct >= 80 ? "#ffb300" : "#e53935";

  var config = {
    type: "doughnut",
    data: {
      datasets: [{
        data: [pct, remaining],
        backgroundColor: [color, "#e0e0e0"],
        borderWidth: 0
      }]
    },
    options: {
      circumference: Math.PI,
      rotation: Math.PI,
      plugins: {
        title: { display: true, text: "PR Points: " + current + "/" + target, font: { size: 13 } },
        datalabels: {
          display: true,
          formatter: function(val, ctx) { return ctx.dataIndex === 0 ? pct + "%" : ""; },
          font: { size: 18, weight: "bold" },
          color: color
        }
      }
    }
  };

  return buildChartUrl_(config, 300, 200);
}


/**
 * 주간 비교 그룹 막대 차트 (이번주 vs 지난주)
 * @param {Object} thisWeek — {alerts: n, jobs: n, official: n}
 * @param {Object} lastWeek — {alerts: n, jobs: n, official: n}
 */
function createWeeklyComparisonChartUrl_(thisWeek, lastWeek) {
  if (!thisWeek || !lastWeek) return null;

  var config = {
    type: "bar",
    data: {
      labels: ["Alerts", "Jobs", "Official"],
      datasets: [
        { label: "This Week", data: [thisWeek.alerts, thisWeek.jobs, thisWeek.official], backgroundColor: "#2e86c1" },
        { label: "Last Week", data: [lastWeek.alerts, lastWeek.jobs, lastWeek.official], backgroundColor: "#bdc3c7" }
      ]
    },
    options: {
      plugins: {
        title: { display: true, text: "Weekly Comparison", font: { size: 13 } }
      },
      scales: { y: { beginAtZero: true } }
    }
  };

  return buildChartUrl_(config, 400, 220);
}


/**
 * 미니 스파크라인 (스탯카드 옆 사용)
 * @param {Array} values — [n, n, n, ...]
 * @param {string} color
 */
function createSparklineUrl_(values, color) {
  if (!values || values.length < 2) return null;
  color = color || "#2e86c1";

  var config = {
    type: "sparkline",
    data: { datasets: [{ data: values, borderColor: color, borderWidth: 2 }] }
  };

  return buildChartUrl_(config, 120, 40);
}


/**
 * QuickChart.io URL 빌더
 */
function buildChartUrl_(config, width, height) {
  try {
    const chartJson = JSON.stringify(config);
    const encodedConfig = encodeURIComponent(chartJson);

    // URL 길이 제한 확인 (QuickChart는 16384자 지원)
    const url = `https://quickchart.io/chart?c=${encodedConfig}&w=${width}&h=${height}&bkg=white&f=png`;

    if (url.length > 16000) {
      logWarn_("Charts", "차트 URL이 너무 깁니다. 데이터를 줄입니다.");
      return null;
    }

    return url;
  } catch (e) {
    logWarn_("Charts", "차트 URL 생성 실패: " + e.message);
    return null;
  }
}


/**
 * 차트 이미지를 이메일 HTML에 삽입하는 헬퍼
 */
function emailChartImage_(chartUrl, altText) {
  if (!chartUrl) return "";

  return `
  <div style="text-align:center; margin:12px 0;">
    <img src="${chartUrl}" alt="${escapeHtml_(altText)}"
         style="max-width:100%; height:auto; border-radius:6px; border:1px solid #e0e0e0;"
         width="500">
  </div>`;
}
