/**
 * ============================================================
 * AU-PT AutoMail System — Initial Setup
 * ============================================================
 * 최초 1회만 실행하면 됩니다.
 * 메뉴: 실행 > setupAll
 * ============================================================
 */

/**
 * 전체 초기 설정 실행
 * - 시트 구조 생성
 * - 시간 트리거 등록
 */
function setupAll() {
  setupSheets();
  setupTriggers();
  Logger.log("✅ 초기 설정 완료!");
  SpreadsheetApp.getUi().alert("초기 설정이 완료되었습니다.\n\n시트 구조와 시간 트리거가 모두 생성되었습니다.");
}


/**
 * Google Sheets 데이터베이스 구조 생성
 */
function setupSheets() {
  const ss = getSpreadsheet_();

  // ─── DailyAlerts 시트 ───
  const dailySheet = getOrCreateSheet_(CONFIG.sheets.dailyAlerts);
  if (dailySheet.getLastRow() === 0) {
    dailySheet.appendRow(["날짜", "시각", "소스", "카테고리", "제목", "URL", "요약"]);
    dailySheet.getRange(1, 1, 1, 7).setFontWeight("bold").setBackground("#4472C4").setFontColor("white");
    dailySheet.setFrozenRows(1);
    dailySheet.setColumnWidth(1, 100);
    dailySheet.setColumnWidth(5, 300);
    dailySheet.setColumnWidth(6, 250);
    dailySheet.setColumnWidth(7, 400);
  }

  // ─── JobListings 시트 ───
  const jobSheet = getOrCreateSheet_(CONFIG.sheets.jobListings);
  if (jobSheet.getLastRow() === 0) {
    jobSheet.appendRow(["날짜", "직책", "회사", "지역", "급여", "URL", "소스"]);
    jobSheet.getRange(1, 1, 1, 7).setFontWeight("bold").setBackground("#548235").setFontColor("white");
    jobSheet.setFrozenRows(1);
    jobSheet.setColumnWidth(2, 250);
    jobSheet.setColumnWidth(4, 120);
    jobSheet.setColumnWidth(5, 150);
  }

  // ─── ExchangeRate 시트 ───
  const rateSheet = getOrCreateSheet_(CONFIG.sheets.exchangeRate);
  if (rateSheet.getLastRow() === 0) {
    rateSheet.appendRow(["날짜", "AUD→KRW", "전일 대비", "변동률(%)"]);
    rateSheet.getRange(1, 1, 1, 4).setFontWeight("bold").setBackground("#BF8F00").setFontColor("white");
    rateSheet.setFrozenRows(1);
  }

  // ─── OfficialUpdates 시트 ───
  const officialSheet = getOrCreateSheet_(CONFIG.sheets.officialUpdates);
  if (officialSheet.getLastRow() === 0) {
    officialSheet.appendRow(["날짜", "기관", "카테고리", "제목", "내용 요약", "URL", "중요도"]);
    officialSheet.getRange(1, 1, 1, 7).setFontWeight("bold").setBackground("#C00000").setFontColor("white");
    officialSheet.setFrozenRows(1);
    officialSheet.setColumnWidth(5, 400);
  }

  // ─── CommunityPosts 시트 ───
  const commSheet = getOrCreateSheet_(CONFIG.sheets.communityPosts);
  if (commSheet.getLastRow() === 0) {
    commSheet.appendRow(["날짜", "플랫폼", "제목", "URL", "카테고리", "반응수"]);
    commSheet.getRange(1, 1, 1, 6).setFontWeight("bold").setBackground("#7030A0").setFontColor("white");
    commSheet.setFrozenRows(1);
    commSheet.setColumnWidth(3, 350);
  }

  // ─── Settings 시트 ───
  const settingsSheet = getOrCreateSheet_(CONFIG.sheets.settings);
  if (settingsSheet.getLastRow() === 0) {
    settingsSheet.appendRow(["설정 키", "값", "설명"]);
    settingsSheet.getRange(1, 1, 1, 3).setFontWeight("bold").setBackground("#404040").setFontColor("white");
    settingsSheet.setFrozenRows(1);
    // 기본 설정값 입력
    const defaults = [
      ["recipient_email", CONFIG.recipientEmail, "수신자 이메일"],
      ["timezone", CONFIG.timezone, "시간대"],
      ["daily_enabled", "TRUE", "매일 브리핑 활성화"],
      ["weekly_enabled", "TRUE", "매주 리포트 활성화"],
      ["monthly_enabled", "TRUE", "매월 뉴스레터 활성화"],
      ["biannual_enabled", "TRUE", "반기 리뷰 활성화"],
      ["last_daily_sent", "", "마지막 매일 발송 시각"],
      ["last_weekly_sent", "", "마지막 매주 발송 시각"],
      ["last_monthly_sent", "", "마지막 매월 발송 시각"],
      ["last_biannual_sent", "", "마지막 반기 발송 시각"],
      // ─── D-day 마일스톤 설정 ───
      ["milestone_0_name", "IELTS 시험일", "마일스톤 1 이름"],
      ["milestone_0_date", "", "마일스톤 1 날짜 (yyyy-MM-dd)"],
      ["milestone_1_name", "대학 지원 마감", "마일스톤 2 이름"],
      ["milestone_1_date", "", "마일스톤 2 날짜 (yyyy-MM-dd)"],
      ["milestone_2_name", "비자 만료일", "마일스톤 3 이름"],
      ["milestone_2_date", "", "마일스톤 3 날짜 (yyyy-MM-dd)"],
      ["milestone_3_name", "APC 기술심사 접수", "마일스톤 4 이름"],
      ["milestone_3_date", "", "마일스톤 4 날짜 (yyyy-MM-dd)"],
      ["milestone_4_name", "자금 목표 달성일", "마일스톤 5 이름"],
      ["milestone_4_date", "", "마일스톤 5 날짜 (yyyy-MM-dd)"],
      ["milestone_5_name", "학기 시작일", "마일스톤 6 이름"],
      ["milestone_5_date", "", "마일스톤 6 날짜 (yyyy-MM-dd)"],
      // ─── PR 포인트 시뮬레이션 설정 ───
      ["pr_age_group", "25-32", "나이대 (18-24, 25-32, 33-39, 40-44)"],
      ["pr_english", "IELTS 7.0", "영어 수준 (IELTS 6.0, 7.0, 8.0)"],
      ["pr_education", "학사", "학력 (학사, 석사, 박사, 호주 석사/박사)"],
      ["pr_experience", "3년 미만", "경력"],
      ["pr_region", "Regional", "지역 (Metro, Regional)"],
      ["pr_nomination", "", "주정부 노미네이션 (190 주정부 or 빈값)"],
      ["pr_partner", "싱글/비기술", "파트너 (기술직 파트너, 영어능력 파트너, 싱글/비기술)"],
      ["pr_naati", "FALSE", "NAATI 인증 여부"],
      ["pr_professional_year", "FALSE", "Professional Year 완료 여부"],
    ];
    defaults.forEach(row => settingsSheet.appendRow(row));
  }

  // ─── SystemLog 시트 ───
  const logSheet = getOrCreateSheet_(CONFIG.sheets.log);
  if (logSheet.getLastRow() === 0) {
    logSheet.appendRow(["타임스탬프", "레벨", "모듈", "메시지"]);
    logSheet.getRange(1, 1, 1, 4).setFontWeight("bold").setBackground("#333333").setFontColor("white");
    logSheet.setFrozenRows(1);
    logSheet.setColumnWidth(4, 500);
  }

  // ─── UniversityData 시트 (Phase 4) ───
  const uniSheet = getOrCreateSheet_(CONFIG.extraSheets.universityData);
  if (uniSheet.getLastRow() === 0) {
    uniSheet.appendRow(["대학명", "프로그램", "기간", "학비(AUD)", "학비(KRW)", "지역", "우선순위", "URL", "비고", "최종 업데이트"]);
    uniSheet.getRange(1, 1, 1, 10).setFontWeight("bold").setBackground("#1565C0").setFontColor("white");
    uniSheet.setFrozenRows(1);
    uniSheet.setColumnWidth(1, 200);
    uniSheet.setColumnWidth(2, 100);
    uniSheet.setColumnWidth(6, 160);
    uniSheet.setColumnWidth(8, 300);
    uniSheet.setColumnWidth(9, 200);
    // 초기 대학 데이터 삽입
    initializeUniversityData_();
  }

  // ─── Checklist 시트 (Phase 4) ───
  const checkSheet = getOrCreateSheet_(CONFIG.extraSheets.checklist);
  if (checkSheet.getLastRow() === 0) {
    checkSheet.appendRow(["카테고리", "항목", "완료", "메모", "최종 업데이트"]);
    checkSheet.getRange(1, 1, 1, 5).setFontWeight("bold").setBackground("#2E7D32").setFontColor("white");
    checkSheet.setFrozenRows(1);
    checkSheet.setColumnWidth(1, 120);
    checkSheet.setColumnWidth(2, 300);
    checkSheet.setColumnWidth(3, 60);
    checkSheet.setColumnWidth(4, 250);
    // 초기 체크리스트 항목 삽입
    initializeChecklist_();
  }

  Logger.log("✅ 시트 구조 생성 완료");
}


/**
 * 시간 기반 트리거 등록
 */
function setupTriggers() {
  // 기존 트리거 삭제 (중복 방지)
  const existingTriggers = ScriptApp.getProjectTriggers();
  const managedFunctions = [
    "runDailyCollection", "sendDailyBriefing",
    "sendWeeklyReport", "sendMonthlyNewsletter", "sendBiAnnualReview",
    "runWeeklyCollection"
  ];

  existingTriggers.forEach(trigger => {
    if (managedFunctions.includes(trigger.getHandlerFunction())) {
      ScriptApp.deleteTrigger(trigger);
    }
  });

  // ─── 매일 데이터 수집: 오전 7시 ───
  ScriptApp.newTrigger("runDailyCollection")
    .timeBased()
    .everyDays(1)
    .atHour(7)
    .nearMinute(0)
    .inTimezone(CONFIG.timezone)
    .create();

  // ─── 매일 브리핑 발송: 오전 8시 ───
  ScriptApp.newTrigger("sendDailyBriefing")
    .timeBased()
    .everyDays(1)
    .atHour(8)
    .nearMinute(0)
    .inTimezone(CONFIG.timezone)
    .create();

  // ─── 매주 리포트: 금요일 오후 6시 ───
  ScriptApp.newTrigger("sendWeeklyReport")
    .timeBased()
    .everyWeeks(1)
    .onWeekDay(ScriptApp.WeekDay.FRIDAY)
    .atHour(18)
    .nearMinute(0)
    .inTimezone(CONFIG.timezone)
    .create();

  // ─── 매월 뉴스레터: 매월 1일 오전 9시 ───
  ScriptApp.newTrigger("sendMonthlyNewsletter")
    .timeBased()
    .onMonthDay(1)
    .atHour(9)
    .nearMinute(0)
    .inTimezone(CONFIG.timezone)
    .create();

  // ─── 반기 리뷰: 매월 1일 트리거 → 1월/7월만 실행 ───
  ScriptApp.newTrigger("sendBiAnnualReview")
    .timeBased()
    .onMonthDay(1)
    .atHour(10)
    .nearMinute(0)
    .inTimezone(CONFIG.timezone)
    .create();

  // ─── 주간 데이터 수집: 목요일 오후 5시 (주간 리포트 발송 전) ───
  ScriptApp.newTrigger("runWeeklyCollection")
    .timeBased()
    .everyWeeks(1)
    .onWeekDay(ScriptApp.WeekDay.THURSDAY)
    .atHour(17)
    .nearMinute(0)
    .inTimezone(CONFIG.timezone)
    .create();

  Logger.log("✅ 트리거 등록 완료");
}


/**
 * 주간 데이터 수집 (웹페이지 변경 감지, SkillSelect 파싱 등)
 */
function runWeeklyCollection() {
  logInfo_("Collector", "=== 주간 데이터 수집 시작 ===");

  try { checkWebpageChanges_(); } catch (e) { logError_("WebMonitor", e.message); }
  try { parseSkillSelectRounds_(); } catch (e) { logError_("SkillSelect", e.message); }

  logInfo_("Collector", "=== 주간 데이터 수집 완료 ===");
}


/**
 * PR 포인트 시뮬레이션 결과를 다이얼로그로 표시
 */
function showPrSimulation() {
  var pts = CONFIG.prPointsTable;
  var ageGroup = getSetting_("pr_age_group") || "25-32";
  var englishLevel = getSetting_("pr_english") || "IELTS 7.0";
  var education = getSetting_("pr_education") || "학사";
  var experience = getSetting_("pr_experience") || "3년 미만";
  var region = getSetting_("pr_region") || "Regional";
  var nomination = getSetting_("pr_nomination") || "";
  var partner = getSetting_("pr_partner") || "싱글/비기술";
  var hasNaati = getSetting_("pr_naati") === "TRUE";
  var hasPY = getSetting_("pr_professional_year") === "TRUE";

  var score = calculatePrPoints_(ageGroup, englishLevel, education, experience, region, nomination, partner, hasNaati, hasPY);
  var gap = pts.targetCutoff - score.total;

  var msg = "=== PR 포인트 시뮬레이션 ===\n\n";
  for (var i = 0; i < score.breakdown.length; i++) {
    var item = score.breakdown[i];
    msg += item.label + " (" + item.setting + "): " + item.points + "점\n";
  }
  msg += "\n합계: " + score.total + "점 / 목표: " + pts.targetCutoff + "점\n";
  msg += gap > 0 ? "부족: " + gap + "점" : "목표 충족!";
  msg += "\n\n※ Settings 시트에서 pr_ 설정을 수정하세요.";

  SpreadsheetApp.getUi().alert(msg);
}


/**
 * D-day 마일스톤 현황을 다이얼로그로 표시
 */
function showDdayStatus() {
  var milestones = getDdayMilestones_();
  var msg = "=== D-day 마일스톤 현황 ===\n\n";

  for (var i = 0; i < milestones.length; i++) {
    var ms = milestones[i];
    if (ms.date) {
      var status = ms.daysLeft <= 0 ? "D-day" + (ms.daysLeft < 0 ? " +" + Math.abs(ms.daysLeft) : "!") : "D-" + ms.daysLeft;
      msg += ms.name + ": " + ms.date + " (" + status + ")\n";
    } else {
      msg += ms.name + ": 날짜 미설정\n";
    }
  }

  msg += "\n※ Settings 시트에서 milestone_N_date 를 수정하세요.";
  SpreadsheetApp.getUi().alert(msg);
}


/**
 * 커스텀 메뉴 추가 (시트 열 때 자동 실행)
 */
function onOpen() {
  const ui = SpreadsheetApp.getUi();
  ui.createMenu("🇦🇺 AU-PT AutoMail")
    .addItem("📋 초기 설정 실행", "setupAll")
    .addSeparator()
    .addItem("📊 일일 데이터 수집", "runDailyCollection")
    .addItem("📊 주간 데이터 수집", "runWeeklyCollection")
    .addSeparator()
    .addItem("📧 데일리 브리핑 테스트", "sendDailyBriefing")
    .addItem("📧 위클리 리포트 테스트", "sendWeeklyReport")
    .addItem("📧 먼슬리 뉴스레터 테스트", "sendMonthlyNewsletter")
    .addItem("📧 반기 리뷰 테스트", "sendBiAnnualReview")
    .addSeparator()
    .addItem("🎓 대학 비교표 업데이트", "refreshUniversityData")
    .addItem("✅ 체크리스트 초기화", "initializeChecklist_")
    .addSeparator()
    .addItem("🎯 PR 포인트 시뮬레이션", "showPrSimulation")
    .addItem("📅 D-day 마일스톤 확인", "showDdayStatus")
    .addSeparator()
    .addItem("🔄 트리거 재설정", "setupTriggers")
    .addItem("🧹 30일 이전 로그 삭제", "cleanOldLogs")
    .addToUi();
}
