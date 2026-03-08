/**
 * ============================================================
 * AU-PT AutoMail System — Data Collection Module
 * ============================================================
 * RSS 피드 수집, Google Alerts 파싱, 환율 조회
 * ============================================================
 */

/**
 * 매일 데이터 수집 (트리거: 매일 오전 7시)
 */
function runDailyCollection() {
  logInfo_("Collector", "=== 일일 데이터 수집 시작 ===");

  try { collectExchangeRate_(); } catch (e) { logError_("ExchangeRate", e.message); }
  try { collectGoogleAlerts_(); } catch (e) { logError_("GoogleAlerts", e.message); }
  try { collectRSSFeeds_(); } catch (e) { logError_("RSS", e.message); }
  try { collectJobListings_(); } catch (e) { logError_("JobCollector", e.message); }

  logInfo_("Collector", "=== 일일 데이터 수집 완료 ===");
}


// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 환율 수집
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function collectExchangeRate_() {
  const sheet = getOrCreateSheet_(CONFIG.sheets.exchangeRate);
  const todayStr = today_();

  // 이미 오늘 수집했는지 확인
  const lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    const lastDate = sheet.getRange(lastRow, 1).getValue();
    if (String(lastDate) === todayStr) {
      logInfo_("ExchangeRate", "오늘 이미 수집됨 — 스킵");
      return;
    }
  }

  // Google Finance 함수 대신 무료 API 사용
  const rate = fetchExchangeRate_();
  if (!rate) return;

  // 전일 대비 변동 계산
  let prevRate = null;
  let change = 0;
  let changePercent = 0;

  if (lastRow > 1) {
    prevRate = sheet.getRange(lastRow, 2).getValue();
    if (prevRate) {
      change = Math.round(rate - prevRate);
      changePercent = Math.round(((rate - prevRate) / prevRate) * 10000) / 100;
    }
  }

  sheet.appendRow([todayStr, rate, change, changePercent]);
  logInfo_("ExchangeRate", `AUD/KRW = ${rate} (${formatChange_(change)})`);
}


/**
 * 환율 API 호출 (여러 소스 시도)
 */
function fetchExchangeRate_() {
  // 방법 1: exchangerate-api.com (무료, 일 1500건)
  try {
    const response = UrlFetchApp.fetch(
      "https://open.er-api.com/v6/latest/AUD",
      { muteHttpExceptions: true }
    );
    if (response.getResponseCode() === 200) {
      const data = JSON.parse(response.getContentText());
      const rate = data.rates.KRW;
      if (rate) return Math.round(rate * 100) / 100;
    }
  } catch (e) {
    logWarn_("ExchangeRate", "Primary API 실패: " + e.message);
  }

  // 방법 2: Google Sheets GOOGLEFINANCE 수식 (백업)
  try {
    const tempSheet = getOrCreateSheet_("_temp_rate");
    tempSheet.getRange("A1").setFormula('=GOOGLEFINANCE("CURRENCY:AUDKRW")');
    SpreadsheetApp.flush();
    Utilities.sleep(2000);
    const rate = tempSheet.getRange("A1").getValue();
    getSpreadsheet_().deleteSheet(tempSheet);
    if (rate && typeof rate === "number") return Math.round(rate * 100) / 100;
  } catch (e) {
    logWarn_("ExchangeRate", "Google Finance 백업 실패: " + e.message);
  }

  logError_("ExchangeRate", "모든 환율 소스 실패");
  return null;
}


// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Google Alerts 파싱
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function collectGoogleAlerts_() {
  const threads = GmailApp.search(CONFIG.alertsSearchQuery, 0, 20);
  const sheet = getOrCreateSheet_(CONFIG.sheets.dailyAlerts);
  const todayStr = today_();
  let count = 0;

  for (const thread of threads) {
    const messages = thread.getMessages();
    for (const msg of messages) {
      const results = parseGoogleAlertEmail_(msg);
      for (const item of results) {
        // 중복 체크
        if (!isDuplicate_(CONFIG.sheets.dailyAlerts, 5, item.url)) {
          sheet.appendRow([
            todayStr,
            Utilities.formatDate(msg.getDate(), CONFIG.timezone, "HH:mm"),
            "Google Alerts",
            item.category || "general",
            item.title,
            item.url,
            item.snippet
          ]);
          count++;
        }
      }
    }
  }

  logInfo_("GoogleAlerts", `${count}건 새 알림 수집`);
}


/**
 * Google Alerts 이메일 본문 파싱
 */
function parseGoogleAlertEmail_(message) {
  const results = [];
  const body = message.getBody();
  const subject = message.getSubject();

  // Google Alerts 이메일에서 링크와 제목 추출
  // 패턴: <a href="https://www.google.com/url?...&url=ACTUAL_URL...">TITLE</a>
  const linkPattern = /<a[^>]+href="(https:\/\/www\.google\.com\/url\?[^"]*)"[^>]*>([^<]+)<\/a>/gi;
  let match;

  while ((match = linkPattern.exec(body)) !== null) {
    const googleUrl = match[1];
    const title = match[2].trim();

    // 실제 URL 추출
    const urlMatch = googleUrl.match(/[?&]url=([^&]+)/);
    const actualUrl = urlMatch ? decodeURIComponent(urlMatch[1]) : googleUrl;

    // Google 내부 링크 스킵
    if (actualUrl.includes("google.com/alerts") || actualUrl.includes("support.google.com")) continue;

    // 카테고리 자동 분류
    let category = "general";
    if (subject.includes("물리치료") || subject.includes("physiotherap")) category = "physiotherapy";
    if (subject.includes("visa") || subject.includes("비자")) category = "visa";
    if (subject.includes("AHPRA") || subject.includes("registration")) category = "registration";
    if (subject.includes("job") || subject.includes("seek")) category = "job";

    results.push({
      title: truncate_(title, 200),
      url: actualUrl,
      snippet: truncate_(subject, 300),
      category: category
    });
  }

  // 간단한 패턴이 실패하면 일반 링크 추출 시도
  if (results.length === 0) {
    const simpleLinkPattern = /<a[^>]+href="(https?:\/\/[^"]+)"[^>]*>([^<]{10,})<\/a>/gi;
    while ((match = simpleLinkPattern.exec(body)) !== null) {
      const url = match[1];
      const title = match[2].trim();
      if (!url.includes("google.com") && !url.includes("unsubscribe")) {
        results.push({
          title: truncate_(title, 200),
          url: url,
          snippet: subject,
          category: "general"
        });
      }
    }
  }

  return results;
}


// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// RSS 피드 수집
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function collectRSSFeeds_() {
  const sheet = getOrCreateSheet_(CONFIG.sheets.communityPosts);
  const todayStr = today_();
  let totalCount = 0;

  for (const feed of CONFIG.rssFeeds) {
    try {
      const items = fetchRSS_(feed.url);
      let count = 0;

      for (const item of items) {
        // 최근 7일 이내 글만 수집
        if (item.date && item.date < daysAgo_(7)) continue;

        // 물리치료/호주 관련 키워드 필터 (community 피드는 필터링)
        if (feed.category === "community" && !isRelevantPost_(item.title + " " + item.description)) {
          continue;
        }

        // 중복 체크
        if (!isDuplicate_(CONFIG.sheets.communityPosts, 3, item.link)) {
          sheet.appendRow([
            todayStr,
            feed.name,
            truncate_(item.title, 250),
            item.link,
            feed.category,
            ""
          ]);
          count++;
        }
      }

      totalCount += count;
      logInfo_("RSS", `${feed.name}: ${count}건 신규`);
    } catch (e) {
      logWarn_("RSS", `${feed.name} 수집 실패: ${e.message}`);
    }
  }

  logInfo_("RSS", `RSS 총 ${totalCount}건 수집`);
}


/**
 * RSS XML 파싱
 */
function fetchRSS_(url) {
  const items = [];

  try {
    const response = UrlFetchApp.fetch(url, {
      muteHttpExceptions: true,
      headers: { "User-Agent": "Mozilla/5.0 AU-PT-AutoMail/1.0" },
      followRedirects: true
    });

    if (response.getResponseCode() !== 200) {
      throw new Error(`HTTP ${response.getResponseCode()}`);
    }

    const content = response.getContentText();
    const doc = XmlService.parse(content);
    const root = doc.getRootElement();

    // RSS 2.0 형식
    const rssNs = root.getNamespace();
    let entries = [];

    if (root.getName() === "rss") {
      const channel = root.getChild("channel");
      entries = channel.getChildren("item");

      for (const entry of entries) {
        items.push({
          title: entry.getChildText("title") || "(제목 없음)",
          link: entry.getChildText("link") || "",
          description: entry.getChildText("description") || "",
          date: entry.getChildText("pubDate") ? Utilities.formatDate(new Date(entry.getChildText("pubDate")), CONFIG.timezone, "yyyy-MM-dd") : today_()
        });
      }
    }
    // Atom 형식 (Reddit)
    else if (root.getName() === "feed") {
      const atomNs = XmlService.getNamespace("http://www.w3.org/2005/Atom");
      entries = root.getChildren("entry", atomNs);

      for (const entry of entries) {
        const linkEl = entry.getChild("link", atomNs);
        const href = linkEl ? linkEl.getAttribute("href").getValue() : "";

        items.push({
          title: entry.getChildText("title", atomNs) || "(제목 없음)",
          link: href,
          description: entry.getChildText("content", atomNs) || entry.getChildText("summary", atomNs) || "",
          date: entry.getChildText("updated", atomNs) ?
            Utilities.formatDate(new Date(entry.getChildText("updated", atomNs)), CONFIG.timezone, "yyyy-MM-dd") : today_()
        });
      }
    }

  } catch (e) {
    logWarn_("RSS", `파싱 오류 (${url}): ${e.message}`);
  }

  return items.slice(0, 20); // 최대 20개
}


/**
 * 물리치료/호주 관련 글 필터링
 */
function isRelevantPost_(text) {
  const keywords = [
    "physiotherap", "physio", "physical therap",
    "ahpra", "apc", "registration",
    "australia", "australian", "호주",
    "물리치료", "visa", "immigration",
    "skilled occupation", "ielts", "oet",
    "permanent residen", "subclass",
    "485", "189", "190", "491", "482",
    "seek.com", "job", "salary",
    "university", "master", "doctor of",
    "curtin", "melbourne", "sydney", "monash",
    "la trobe", "flinders", "adelaide", "canberra"
  ];

  const lower = text.toLowerCase();
  return keywords.some(kw => lower.includes(kw));
}


// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 웹페이지 변경 감지
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/**
 * 웹페이지 변경 감지 (Phase 4: 콘텐츠 마커 기반 정확도 향상)
 * contentMarker가 설정된 경우 해당 영역만 해싱하여 오탐 감소
 */
function checkWebpageChanges_() {
  const sheet = getOrCreateSheet_(CONFIG.sheets.officialUpdates);
  const todayStr = today_();
  let changedCount = 0;

  for (const page of CONFIG.monitoredPages) {
    try {
      const response = UrlFetchApp.fetch(page.url, {
        muteHttpExceptions: true,
        followRedirects: true
      });

      if (response.getResponseCode() !== 200) continue;

      let content = response.getContentText();

      // Phase 4: contentMarker가 있으면 해당 영역만 추출하여 해싱
      if (page.contentMarker) {
        content = extractContentByMarker_(content, page.contentMarker);
      }

      // HTML 태그 제거 후 텍스트만 해싱 (스타일/레이아웃 변경에 의한 오탐 방지)
      const textContent = content.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
                                 .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
                                 .replace(/<[^>]+>/g, " ")
                                 .replace(/\s+/g, " ")
                                 .trim()
                                 .substring(0, 8000);

      const hash = Utilities.computeDigest(
        Utilities.DigestAlgorithm.MD5,
        textContent
      ).map(b => (b < 0 ? b + 256 : b).toString(16).padStart(2, '0')).join('');

      const prevHash = getSetting_("hash_" + page.name);

      if (prevHash && prevHash !== hash) {
        // 변경 감지!
        sheet.appendRow([
          todayStr,
          page.name,
          page.category,
          `[변경 감지] ${page.name}`,
          "해당 페이지에 변경 사항이 감지되었습니다. 직접 확인이 필요합니다.",
          page.url,
          "확인 필요"
        ]);
        changedCount++;
        logInfo_("WebMonitor", `변경 감지: ${page.name}`);
      }

      setSetting_("hash_" + page.name, hash);

    } catch (e) {
      logWarn_("WebMonitor", `${page.name} 체크 실패: ${e.message}`);
    }
  }

  logInfo_("WebMonitor", `${changedCount}건 변경 감지 (총 ${CONFIG.monitoredPages.length}곳 체크)`);
  return changedCount;
}


/**
 * contentMarker 기반 콘텐츠 영역 추출
 * @param {string} html — 전체 HTML
 * @param {Object} marker — { start: "시작 키워드", end: "종료 키워드" }
 * @returns {string} 추출된 콘텐츠 (찾지 못하면 전체 HTML의 앞 5000자)
 */
function extractContentByMarker_(html, marker) {
  const lowerHtml = html.toLowerCase();
  let startIdx = 0;
  let endIdx = html.length;

  if (marker.start) {
    const idx = lowerHtml.indexOf(marker.start.toLowerCase());
    if (idx !== -1) startIdx = idx;
  }

  if (marker.end) {
    const idx = lowerHtml.indexOf(marker.end.toLowerCase(), startIdx + 1);
    if (idx !== -1) endIdx = idx + marker.end.length;
  }

  const extracted = html.substring(startIdx, Math.min(endIdx, startIdx + 10000));
  return extracted.length > 50 ? extracted : html.substring(0, 5000);
}
