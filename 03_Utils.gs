/**
 * ============================================================
 * AU-PT AutoMail System — Utility Functions
 * ============================================================
 */

/**
 * 시스템 로그 기록
 */
function logSystem_(level, module, message) {
  try {
    const sheet = getOrCreateSheet_(CONFIG.sheets.log);
    const timestamp = Utilities.formatDate(new Date(), CONFIG.timezone, "yyyy-MM-dd HH:mm:ss");
    sheet.appendRow([timestamp, level, module, message]);

    // 로그 시트가 5000행 초과 시 오래된 로그 삭제
    if (sheet.getLastRow() > 5000) {
      sheet.deleteRows(2, 1000);
    }
  } catch (e) {
    Logger.log(`LOG ERROR: ${e.message}`);
  }
}

function logInfo_(module, message) { logSystem_("INFO", module, message); }
function logWarn_(module, message) { logSystem_("WARN", module, message); }
function logError_(module, message) { logSystem_("ERROR", module, message); }


/**
 * 오늘 날짜 문자열 (yyyy-MM-dd)
 */
function today_() {
  return Utilities.formatDate(new Date(), CONFIG.timezone, "yyyy-MM-dd");
}


/**
 * N일 전 날짜 문자열
 */
function daysAgo_(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return Utilities.formatDate(d, CONFIG.timezone, "yyyy-MM-dd");
}


/**
 * 현재 요일 (1=일, 2=월, ..., 6=금, 7=토)
 */
function dayOfWeek_() {
  return new Date().getDay(); // 0=Sun, 1=Mon, ..., 5=Fri, 6=Sat
}


/**
 * 현재 월 (1~12)
 */
function currentMonth_() {
  return new Date().getMonth() + 1;
}


/**
 * 시트에서 특정 날짜의 데이터 가져오기
 */
function getRowsByDate_(sheetName, dateColumnIndex, targetDate) {
  const sheet = getOrCreateSheet_(sheetName);
  const data = sheet.getDataRange().getValues();
  if (data.length <= 1) return []; // 헤더만 있음

  return data.slice(1).filter(row => {
    const cellDate = row[dateColumnIndex];
    if (cellDate instanceof Date) {
      return Utilities.formatDate(cellDate, CONFIG.timezone, "yyyy-MM-dd") === targetDate;
    }
    return String(cellDate) === targetDate;
  });
}


/**
 * 시트에서 날짜 범위의 데이터 가져오기
 */
function getRowsByDateRange_(sheetName, dateColumnIndex, startDate, endDate) {
  const sheet = getOrCreateSheet_(sheetName);
  const data = sheet.getDataRange().getValues();
  if (data.length <= 1) return [];

  return data.slice(1).filter(row => {
    const cellDate = row[dateColumnIndex];
    let dateStr;
    if (cellDate instanceof Date) {
      dateStr = Utilities.formatDate(cellDate, CONFIG.timezone, "yyyy-MM-dd");
    } else {
      dateStr = String(cellDate);
    }
    return dateStr >= startDate && dateStr <= endDate;
  });
}


/**
 * 중복 체크: 같은 URL이 이미 시트에 있는지
 */
function isDuplicate_(sheetName, urlColumnIndex, url) {
  const sheet = getOrCreateSheet_(sheetName);
  const data = sheet.getDataRange().getValues();
  return data.some(row => String(row[urlColumnIndex]).trim() === url.trim());
}


/**
 * HTML 이스케이프
 */
function escapeHtml_(text) {
  if (!text) return "";
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}


/**
 * 텍스트 길이 제한
 */
function truncate_(text, maxLen) {
  if (!text) return "";
  const str = String(text);
  return str.length > maxLen ? str.substring(0, maxLen) + "..." : str;
}


/**
 * 설정값 읽기 (Settings 시트에서)
 */
function getSetting_(key) {
  const sheet = getOrCreateSheet_(CONFIG.sheets.settings);
  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (data[i][0] === key) return data[i][1];
  }
  return null;
}


/**
 * 설정값 쓰기
 */
function setSetting_(key, value) {
  const sheet = getOrCreateSheet_(CONFIG.sheets.settings);
  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (data[i][0] === key) {
      sheet.getRange(i + 1, 2).setValue(value);
      return;
    }
  }
  // 키가 없으면 새로 추가
  sheet.appendRow([key, value, ""]);
}


/**
 * URL에서 도메인 추출
 */
function extractDomain_(url) {
  try {
    const match = url.match(/^https?:\/\/([^\/]+)/);
    return match ? match[1] : url;
  } catch (e) {
    return url;
  }
}


/**
 * 30일 이전 로그 삭제
 */
function cleanOldLogs() {
  const sheet = getOrCreateSheet_(CONFIG.sheets.log);
  const data = sheet.getDataRange().getValues();
  const cutoff = daysAgo_(30);
  let deletedCount = 0;

  // 아래에서 위로 삭제 (인덱스 꼬임 방지)
  for (let i = data.length - 1; i >= 1; i--) {
    const dateStr = String(data[i][0]).substring(0, 10);
    if (dateStr < cutoff) {
      sheet.deleteRow(i + 1);
      deletedCount++;
    }
  }

  logInfo_("Utils", `오래된 로그 ${deletedCount}건 삭제 완료`);
}


/**
 * 숫자에 천 단위 쉼표 추가
 */
function formatNumber_(num) {
  if (num === null || num === undefined) return "N/A";
  return Number(num).toLocaleString("ko-KR");
}


/**
 * +/- 부호 포함 숫자 포맷
 */
function formatChange_(num) {
  if (num === null || num === undefined) return "";
  const n = Number(num);
  const sign = n >= 0 ? "+" : "";
  return sign + formatNumber_(n);
}
