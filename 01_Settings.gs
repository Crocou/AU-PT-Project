/**
 * ============================================================
 * AU-PT AutoMail System — Settings & Configuration
 * ============================================================
 * 호주 물리치료 정보 자동화 메일 시스템
 *
 * 이 파일에서 모든 설정을 관리합니다.
 * 최초 설정 시 CONFIG 객체의 값을 본인 환경에 맞게 수정하세요.
 * ============================================================
 */

const CONFIG = {
  // ─── 수신자 설정 ───
  recipientEmail: "dooomok12345@gmail.com",
  senderName: "AU-PT AutoMail",

  // ─── Google Sheets 설정 ───
  // setupSheets() 실행 후 자동으로 채워집니다.
  // 수동 설정 시: 스프레드시트 URL의 /d/ 뒤 부분
  spreadsheetId: "",

  // ─── 시트 이름 ───
  sheets: {
    dailyAlerts:    "DailyAlerts",
    jobListings:    "JobListings",
    exchangeRate:   "ExchangeRate",
    officialUpdates:"OfficialUpdates",
    communityPosts: "CommunityPosts",
    settings:       "Settings",
    log:            "SystemLog"
  },

  // ─── 환율 ───
  exchangeRate: {
    from: "AUD",
    to: "KRW"
  },

  // ─── Google Alerts 파싱 ───
  alertsSearchQuery: 'from:googlealerts-noreply@google.com newer_than:1d',

  // ─── RSS 피드 목록 ───
  rssFeeds: [
    { name: "Reddit r/physiotherapy", url: "https://www.reddit.com/r/physiotherapy/.rss", category: "community" },
    { name: "Reddit r/AusVisa",       url: "https://www.reddit.com/r/AusVisa/.rss",       category: "community" },
    { name: "Reddit r/australia",      url: "https://www.reddit.com/r/australia/.rss",      category: "community" },
    { name: "SBS Korean 이민",         url: "https://www.sbs.com.au/language/korean/en/podcast/settlement-guide/feed", category: "news" },
  ],

  // ─── 모니터링 웹페이지 목록 ───
  // contentMarker: 페이지 내 특정 영역만 해싱하여 변경 감지 정확도 향상
  monitoredPages: [
    {
      name: "DHA SkillSelect 초청 라운드",
      url: "https://immi.homeaffairs.gov.au/visas/working-in-australia/skillselect/invitation-rounds",
      frequency: "monthly",
      category: "visa",
      contentMarker: { start: "Invitation round", end: "footer" }
    },
    {
      name: "DHA 직업 목록 (SOL)",
      url: "https://immi.homeaffairs.gov.au/visas/working-in-australia/skill-occupation-list",
      frequency: "quarterly",
      category: "visa",
      contentMarker: { start: "Physiotherapist", end: "</table>" }
    },
    {
      name: "AHPRA 물리치료 등록",
      url: "https://www.physiotherapyboard.gov.au/Registration.aspx",
      frequency: "biannual",
      category: "registration",
      contentMarker: { start: "Registration", end: "footer" }
    },
    {
      name: "APC 기술심사",
      url: "https://physiocouncil.com.au/",
      frequency: "biannual",
      category: "registration"
    },
    {
      name: "SA 주정부 노미네이션",
      url: "https://migration.sa.gov.au/",
      frequency: "quarterly",
      category: "visa"
    },
    {
      name: "VIC 주정부 노미네이션",
      url: "https://liveinmelbourne.vic.gov.au/migrate",
      frequency: "quarterly",
      category: "visa"
    },
    {
      name: "TAS 주정부 노미네이션",
      url: "https://www.migration.tas.gov.au/",
      frequency: "quarterly",
      category: "visa"
    },
    {
      name: "Job Outlook 물리치료",
      url: "https://joboutlook.gov.au/occupations/physiotherapists",
      frequency: "biannual",
      category: "job"
    }
  ],

  // ─── Google Alerts 키워드 (참조용 — 실제 설정은 alerts.google.com에서) ───
  googleAlertKeywords: [
    '"physiotherapist Australia" job',
    '"AHPRA registration" physiotherapy',
    '"Australian Physiotherapy Council" update',
    'site:seek.com.au physiotherapist',
    '"physiotherapy" "skilled occupation list" Australia',
    '"호주 물리치료사"',
    '"Australian physiotherapy" visa',
    '"Monash" OR "Melbourne" OR "Sydney" "Master of Physiotherapy"',
    '"physiotherapy" "permanent residency" Australia',
    '"IELTS 7.0" physiotherapy Australia',
    '"subclass 485" OR "subclass 190" physiotherapy',
    '"호주 물리치료" 석사 OR 유학'
  ],

  // ─── 시트 이름 (추가) ───
  extraSheets: {
    universityData: "UniversityData",
    checklist:      "Checklist"
  },

  // ─── 대학 데이터 (Phase 4: 대학별 비교표) ───
  universities: [
    { name: "University of Sydney",   program: "DPT 3년", region: "Sydney (Metro)",    priority: 3, tuitionAUD: 210000, url: "https://www.sydney.edu.au/courses/courses/pc/doctor-of-physiotherapy.html" },
    { name: "Curtin University",       program: "DPT 3년", region: "Perth (Regional)",  priority: 3, tuitionAUD: 168000, url: "https://www.curtin.edu.au/study/offering/course-pg-doctor-of-physiotherapy--dp-phtyp/" },
    { name: "Adelaide University",     program: "MPT 2년", region: "Adelaide (Regional)", priority: 3, tuitionAUD: 102000, url: "https://study.adelaide.edu.au/" },
    { name: "La Trobe University",     program: "MPT 2년", region: "Melbourne (Metro)", priority: 2, tuitionAUD: 92000,  url: "https://www.latrobe.edu.au/courses/master-of-physiotherapy-practice" },
    { name: "Flinders University",     program: "MPT 2년", region: "Adelaide (Regional)", priority: 2, tuitionAUD: 88000,  url: "https://www.flinders.edu.au/" },
    { name: "University of Canberra",  program: "MPT 2년", region: "Canberra (Regional)", priority: 2, tuitionAUD: 76000,  url: "https://www.canberra.edu.au/" },
    { name: "Monash University",       program: "DPT 3년", region: "Melbourne (Metro)", priority: 2, tuitionAUD: 195000, url: "https://www.monash.edu/" },
    { name: "University of Melbourne", program: "DPT 3년", region: "Melbourne (Metro)", priority: 1, tuitionAUD: 200000, url: "https://study.unimelb.edu.au/find/courses/graduate/doctor-of-physiotherapy/" },
    { name: "UTS",                     program: "MPT 2년", region: "Sydney (Metro)",    priority: 1, tuitionAUD: 96000,  url: "https://www.uts.edu.au/" }
  ],

  // ─── 체크리스트 카테고리 (Phase 4: 개인 진행 체크리스트) ───
  checklistCategories: [
    {
      name: "영어 시험",
      items: ["IELTS Academic 응시 여부", "현재 점수 기록 / 목표: 7.0+", "다음 시험 일정 확인 및 등록", "OET 대안 검토"]
    },
    {
      name: "학업",
      items: ["현재 GPA 관리 상태 점검", "성적표 영문 번역 준비", "강의계획서 영문 번역 준비", "추천서 요청 가능 교수 확인"]
    },
    {
      name: "대학 지원",
      items: ["목표 대학 3곳 선정", "입학 요건 변경사항 확인", "지원 마감일 캘린더 등록", "유학원 상담 (KOKOS / IDP)"]
    },
    {
      name: "재정",
      items: ["총 필요 금액 산출 완료", "현재 준비 금액 기록", "장학금 조사 및 지원", "환율 동향 반영 재계산"]
    },
    {
      name: "네트워킹",
      items: ["호주 현지 한국인 PT와 연결", "LinkedIn 프로필 영문 업데이트", "관련 커뮤니티 정기 참여"]
    }
  ],

  // ─── 이메일 제목 접두사 ───
  emailSubject: {
    daily:    "[AU-PT 데일리]",
    weekly:   "[AU-PT 위클리]",
    monthly:  "[AU-PT 먼슬리]",
    biannual: "[AU-PT 반기리뷰]"
  },

  // ─── 시간 설정 (한국 시간 기준) ───
  timezone: "Asia/Seoul",

  // ─── 인사이트 임계값 ───
  insightThresholds: {
    rateDeviation: 2.0,        // 7일 이동평균 대비 편차 % (경고)
    rateRoundNumbers: [800, 850, 900, 950, 1000], // 라운드넘버 돌파 감지
    jobSpike: 1.5,             // 전주 대비 공고 증가 배수 (활발한 시장)
    alertSpike: 3,             // 카테고리별 3건+ → "주목할 토픽"
    maxInsights: 5             // 이메일당 최대 인사이트 수
  },

  // ─── PR 포인트 기준표 (189 독립기술이민 기준) ───
  prPointsTable: {
    age: { "18-24": 25, "25-32": 30, "33-39": 25, "40-44": 15 },
    english: {
      "IELTS 6.0": 0, "IELTS 7.0": 10, "IELTS 8.0": 20
    },
    education: {
      "학사": 15, "석사": 15, "박사": 20,
      "호주 석사/박사": 5  // 호주 학위 추가 가산
    },
    experience: {
      "3년 미만": 0, "3-4년 해외": 5, "5-7년 해외": 10, "8년+ 해외": 15,
      "1-2년 호주": 5, "3-4년 호주": 10, "5-7년 호주": 15, "8년+ 호주": 20
    },
    region: {
      "Metro": 0, "Regional": 15
    },
    nomination: {
      "190 주정부": 5
    },
    partner: {
      "기술직 파트너": 10, "영어능력 파트너": 5, "싱글/비기술": 10
    },
    naati: 5,
    professionalYear: 5,
    targetCutoff: 65   // 최소 컷오프
  },

  // ─── D-day 마일스톤 (Settings 시트에서 개인화 가능) ───
  defaultMilestones: [
    { name: "IELTS 시험일", date: "", category: "english", icon: "book" },
    { name: "대학 지원 마감", date: "", category: "university", icon: "graduation" },
    { name: "비자 만료일", date: "", category: "visa", icon: "passport" },
    { name: "APC 기술심사 접수", date: "", category: "registration", icon: "clipboard" },
    { name: "자금 목표 달성일", date: "", category: "finance", icon: "dollar" },
    { name: "학기 시작일", date: "", category: "university", icon: "calendar" }
  ]
};


/**
 * 스프레드시트 ID가 비어있으면 현재 바인딩된 시트 사용
 */
function getSpreadsheet_() {
  if (CONFIG.spreadsheetId) {
    return SpreadsheetApp.openById(CONFIG.spreadsheetId);
  }
  return SpreadsheetApp.getActiveSpreadsheet();
}


/**
 * 특정 시트를 가져오거나, 없으면 생성
 */
function getOrCreateSheet_(name) {
  const ss = getSpreadsheet_();
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  return sheet;
}
