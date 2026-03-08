/**
 * ============================================================
 * AU-PT AutoMail System — Job Listings Collector
 * ============================================================
 * Google Alerts 이메일에서 구인 공고를 파싱하여 JobListings 시트에 저장
 * Seek, Indeed, LinkedIn 구인 알림 이메일도 파싱
 * ============================================================
 */

/**
 * 구인 공고 수집 메인 함수
 * runDailyCollection()에서 호출됨
 */
function collectJobListings_() {
  const sheet = getOrCreateSheet_(CONFIG.sheets.jobListings);
  const todayStr = today_();
  let count = 0;

  // 1. Google Alerts에서 구인 관련 항목 추출
  count += collectJobsFromAlerts_(sheet, todayStr);

  // 2. Seek 알림 이메일 파싱
  count += collectJobsFromSeek_(sheet, todayStr);

  // 3. Indeed 알림 이메일 파싱
  count += collectJobsFromIndeed_(sheet, todayStr);

  logInfo_("JobCollector", `총 ${count}건 신규 구인 공고 수집`);
}


/**
 * Google Alerts에서 구인 관련 항목 추출 → JobListings 시트 저장
 */
function collectJobsFromAlerts_(sheet, todayStr) {
  const alertSheet = getOrCreateSheet_(CONFIG.sheets.dailyAlerts);
  const data = alertSheet.getDataRange().getValues();
  let count = 0;

  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    const category = String(row[3]).toLowerCase();
    const title = String(row[4]);
    const url = String(row[5]);
    const dateStr = String(row[0]);

    // 오늘 또는 어제 수집된 구인 관련 항목만
    if (dateStr < daysAgo_(1)) continue;
    if (category !== "job" && !isJobRelated_(title)) continue;

    // 중복 체크
    if (isDuplicate_(CONFIG.sheets.jobListings, 5, url)) continue;

    const parsed = parseJobTitle_(title);
    sheet.appendRow([
      todayStr,
      parsed.jobTitle,
      parsed.company,
      parsed.location,
      parsed.salary,
      url,
      "Google Alerts"
    ]);
    count++;
  }

  return count;
}


/**
 * Seek 구인 알림 이메일 파싱
 */
function collectJobsFromSeek_(sheet, todayStr) {
  let count = 0;

  try {
    const threads = GmailApp.search('from:no-reply@seek.com.au subject:"jobs" newer_than:1d', 0, 5);

    for (const thread of threads) {
      const messages = thread.getMessages();
      for (const msg of messages) {
        const body = msg.getBody();
        const jobs = parseSeekEmail_(body);

        for (const job of jobs) {
          if (isDuplicate_(CONFIG.sheets.jobListings, 5, job.url)) continue;

          sheet.appendRow([
            todayStr,
            job.title,
            job.company,
            job.location,
            job.salary,
            job.url,
            "Seek"
          ]);
          count++;
        }
      }
    }
  } catch (e) {
    logWarn_("JobCollector", "Seek 이메일 파싱 실패: " + e.message);
  }

  return count;
}


/**
 * Indeed 구인 알림 이메일 파싱
 */
function collectJobsFromIndeed_(sheet, todayStr) {
  let count = 0;

  try {
    const threads = GmailApp.search('from:indeed subject:"Physiotherapist" newer_than:1d', 0, 5);

    for (const thread of threads) {
      const messages = thread.getMessages();
      for (const msg of messages) {
        const body = msg.getBody();
        const jobs = parseIndeedEmail_(body);

        for (const job of jobs) {
          if (isDuplicate_(CONFIG.sheets.jobListings, 5, job.url)) continue;

          sheet.appendRow([
            todayStr,
            job.title,
            job.company,
            job.location,
            job.salary,
            job.url,
            "Indeed"
          ]);
          count++;
        }
      }
    }
  } catch (e) {
    logWarn_("JobCollector", "Indeed 이메일 파싱 실패: " + e.message);
  }

  return count;
}


/**
 * Seek 이메일 HTML 파싱
 */
function parseSeekEmail_(html) {
  const jobs = [];

  // Seek 이메일에서 구인 링크 추출
  // 패턴: <a href="https://www.seek.com.au/job/XXXXX...">Job Title</a>
  const pattern = /<a[^>]+href="(https:\/\/www\.seek\.com\.au\/job\/[^"]+)"[^>]*>([^<]+)<\/a>/gi;
  let match;

  while ((match = pattern.exec(html)) !== null) {
    const url = match[1].split("?")[0]; // 쿼리 파라미터 제거
    const title = match[2].trim();

    if (title.length < 5) continue;

    // 주변 텍스트에서 회사명, 지역 추출 시도
    const surrounding = html.substring(Math.max(0, match.index - 500), match.index + 500);
    const company = extractFromHtml_(surrounding, /class="[^"]*company[^"]*"[^>]*>([^<]+)/i) || "";
    const location = extractFromHtml_(surrounding, /class="[^"]*location[^"]*"[^>]*>([^<]+)/i) || "";
    const salary = extractFromHtml_(surrounding, /\$([\d,]+)\s*[-–]\s*\$([\d,]+)/i) ?
      "$" + RegExp.$1 + " - $" + RegExp.$2 : "";

    jobs.push({
      title: truncate_(title, 200),
      company: truncate_(company, 100),
      location: truncate_(location, 80),
      salary: salary,
      url: url
    });
  }

  return jobs.slice(0, 15);
}


/**
 * Indeed 이메일 HTML 파싱
 */
function parseIndeedEmail_(html) {
  const jobs = [];

  // Indeed 이메일에서 구인 링크 추출
  const pattern = /<a[^>]+href="(https?:\/\/[^"]*indeed[^"]*\/(?:viewjob|rc\/clk)[^"]*)"[^>]*>([^<]{5,})<\/a>/gi;
  let match;

  while ((match = pattern.exec(html)) !== null) {
    const url = match[1];
    const title = match[2].trim();

    if (title.toLowerCase().includes("unsubscribe") || title.toLowerCase().includes("view all")) continue;

    const surrounding = html.substring(Math.max(0, match.index - 500), match.index + 500);
    const company = extractFromHtml_(surrounding, /class="[^"]*company[^"]*"[^>]*>([^<]+)/i) || "";
    const location = extractFromHtml_(surrounding, /class="[^"]*location[^"]*"[^>]*>([^<]+)/i) || "";

    jobs.push({
      title: truncate_(title, 200),
      company: truncate_(company, 100),
      location: truncate_(location, 80),
      salary: "",
      url: url
    });
  }

  return jobs.slice(0, 15);
}


/**
 * HTML에서 정규식으로 텍스트 추출 헬퍼
 */
function extractFromHtml_(html, regex) {
  const match = html.match(regex);
  return match ? match[1].trim() : null;
}


/**
 * 구인 관련 키워드 체크
 */
function isJobRelated_(text) {
  const keywords = [
    "physiotherapist", "physio", "physical therapist",
    "hiring", "vacancy", "position", "career",
    "seek.com", "indeed.com", "linkedin.com/jobs",
    "job", "recruit", "채용", "구인"
  ];
  const lower = text.toLowerCase();
  return keywords.some(kw => lower.includes(kw));
}


/**
 * 구인 공고 제목에서 직책, 회사, 지역 파싱
 */
function parseJobTitle_(text) {
  const result = {
    jobTitle: text,
    company: "",
    location: "",
    salary: ""
  };

  // 패턴: "Physiotherapist - Company Name - Location"
  const parts = text.split(/\s*[-–|·]\s*/);
  if (parts.length >= 2) {
    result.jobTitle = parts[0].trim();
    if (parts.length >= 3) {
      result.company = parts[1].trim();
      result.location = parts[2].trim();
    } else {
      // 두 번째 파트가 회사인지 지역인지 판단
      const second = parts[1].trim();
      const auStates = ["NSW", "VIC", "QLD", "WA", "SA", "TAS", "ACT", "NT",
        "Sydney", "Melbourne", "Brisbane", "Perth", "Adelaide", "Hobart", "Canberra", "Darwin"];
      if (auStates.some(s => second.toLowerCase().includes(s.toLowerCase()))) {
        result.location = second;
      } else {
        result.company = second;
      }
    }
  }

  // 급여 추출 시도
  const salaryMatch = text.match(/\$\s*([\d,]+)\s*(?:[-–]\s*\$\s*([\d,]+))?/);
  if (salaryMatch) {
    result.salary = salaryMatch[2] ? `$${salaryMatch[1]} - $${salaryMatch[2]}` : `$${salaryMatch[1]}`;
  }

  return result;
}


/**
 * 구인 통계 가져오기 (주간/월간 리포트용)
 */
function getJobStats_(startDate, endDate) {
  const jobs = getRowsByDateRange_(CONFIG.sheets.jobListings, 0, startDate, endDate);

  if (jobs.length === 0) {
    return { total: 0, byRegion: {}, bySource: {}, salaryRange: null };
  }

  // 지역별 분류
  const byRegion = {};
  const bySource = {};
  const salaries = [];

  for (const row of jobs) {
    const region = String(row[3]) || "미분류";
    const source = String(row[6]) || "기타";

    byRegion[region] = (byRegion[region] || 0) + 1;
    bySource[source] = (bySource[source] || 0) + 1;

    // 급여 숫자 추출
    const salaryStr = String(row[4]);
    const nums = salaryStr.match(/\d[\d,]*/g);
    if (nums) {
      for (const n of nums) {
        const val = parseInt(n.replace(/,/g, ""));
        if (val > 30000 && val < 500000) salaries.push(val);
      }
    }
  }

  return {
    total: jobs.length,
    byRegion: byRegion,
    bySource: bySource,
    salaryRange: salaries.length >= 2 ? {
      min: Math.min(...salaries),
      max: Math.max(...salaries),
      avg: Math.round(salaries.reduce((a, b) => a + b, 0) / salaries.length)
    } : null,
    jobs: jobs
  };
}
