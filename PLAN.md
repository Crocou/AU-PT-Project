# AU-PT AutoMail Newsletter Upgrade Plan

## Overview
현재 데이터 리포트 형식 -> 전문 뉴스레터 형식으로 업그레이드
3가지 핵심 강화: 요약 & 인사이트 + 액션 가이드 + 비주얼 강화

---

## 변경 파일 요약

| 파일 | 작업 | 내용 |
|------|------|------|
| `15_InsightsEngine.gs` | **신규** | TL;DR 요약, 트렌드 해석, 리스크 알림, 비교 분석 |
| `16_ActionGuide.gs` | **신규** | 할 일 추천, D-day 카운트다운, PR 포인트 시뮬레이션 |
| `01_Settings.gs` | 수정 | 인사이트 임계값, PR 포인트표, D-day 마일스톤 설정 추가 |
| `02_Setup.gs` | 수정 | Settings 시트에 마일스톤/PR 기본값 추가, 메뉴 항목 추가 |
| `05_EmailTemplate.gs` | 수정 | 8개 신규 HTML 템플릿 컴포넌트 추가 |
| `06_DailyBriefing.gs` | 수정 | TL;DR 배너, 리스크 알림, D-day 통합 |
| `07_WeeklyReport.gs` | 수정 | 주간 인사이트, 할 일 섹션, 전주 비교, 향상된 차트 |
| `08_MonthlyNewsletter.gs` | 수정 | 전면 개편: 인사이트 + 액션 + PR 시뮬레이션 + D-day |
| `13_GoogleCharts.gs` | 수정 | 5개 신규 차트 타입 추가 |

---

## Phase A: Foundation (01_Settings.gs, 05_EmailTemplate.gs)

### 01_Settings.gs에 추가할 설정
- `insightThresholds`: 환율 편차 %, 환율 라운드넘버, 공고 임계값, 알림 스파이크 배수
- `prPointsTable`: 나이/영어/학업/지역/자격별 PR 포인트 기준표
- `defaultMilestones`: IELTS, 대학 마감, 비자 만료, APC, 자금 목표

### 05_EmailTemplate.gs에 추가할 컴포넌트 (8개)
1. `emailTldrBanner_()` — 최상단 핵심 요약 배너 (심각도별 컬러)
2. `emailDdayCard_()` — D-day 카운트다운 카드 (긴급도별 컬러)
3. `emailTodoItem_()` — 할 일 아이템 (우선순위 뱃지)
4. `emailRiskAlert_()` — 빨간 경고 배너 (크리티컬 알림용)
5. `emailPrPointsBar_()` — PR 포인트 프로그레스 바
6. `emailTrendIndicator_()` — 인라인 트렌드 화살표 (↑15% 증가)
7. `emailDashboardRow_()` — 2~4열 대시보드 카드 행
8. `emailSectionWithBadge_()` — 배지 포함 섹션 헤더 ("15건 ↑")

---

## Phase B: Insights Engine (15_InsightsEngine.gs) — 신규 파일

### 핵심 함수
- `generateDailyInsights_()` — 일일 인사이트 생성 (환율 편차, 활발 카테고리, 임계값 돌파)
- `generateWeeklyInsights_()` — 주간 인사이트 (전주 대비 알림/공고/환율 변화율)
- `generateMonthlyInsights_()` — 월간 인사이트 (전월 대비, SkillSelect 트렌드)
- `buildTldrHtml_()` — 인사이트 배열을 TL;DR 배너 HTML로 렌더링
- `buildRiskAlertHtml_()` — 크리티컬 인사이트를 경고 배너로 렌더링
- `classifyRateTrend_()` — 환율 추세 판단 (상승/하락/보합)
- `detectThresholdCrossing_()` — 라운드넘버 돌파 감지

### 인사이트 객체 구조
```
{ type, severity(info/warning/critical), icon, title(40자), detail(120자), metric }
```

### 분석 로직 (AI 없이 순수 규칙 기반)
- 환율: 7일 이동평균 대비 2%+ 편차 시 경고
- 공고: 전주 대비 50%+ 증가 시 "활발한 시장"
- 알림: 카테고리별 3건+ 시 "주목할 토픽"
- 공식 업데이트: 1건이라도 있으면 항상 하이라이트

---

## Phase C: Action Guide (16_ActionGuide.gs) — 신규 파일

### 핵심 함수
- `buildWeeklyTodoHtml_()` — "이번 주 할 일" 생성
  - 유리한 환율 → "자금 이체 검토"
  - 새 공고 → "채용 공고 확인"
  - 체크리스트 마감 접근 → 리마인더
  - 공식 변경 감지 → "정책 변경 확인"
- `buildDdayCountdownHtml_()` — D-day 카운트다운 카드 렌더링
  - 색상: 초록(30일+), 노랑(7~30일), 주황(1~7일), 빨강(D-day/초과)
- `buildPrPointsSimulationHtml_()` — PR 포인트 계산 & 갭 분석
  - 현재 포인트 vs SkillSelect 커트라인 비교
  - "IELTS 8.0이면 +10점" 같은 개선 제안
- `getDdayMilestones_()` — Settings 시트에서 마일스톤 읽기
- `calculatePrPoints_()` — PR 포인트 순수 계산 함수

---

## Phase D: Visual Enhancement (13_GoogleCharts.gs)

### 추가할 차트 5개
1. `createRateComparisonChartUrl_()` — 이번주 vs 지난주 환율 듀얼 라인 차트
2. `createJobRegionBarChartUrl_()` — 지역별 공고 수 수평 막대 차트
3. `createPrPointsGaugeUrl_()` — PR 포인트 게이지 차트
4. `createWeeklyComparisonChartUrl_()` — 주간 비교 그룹 막대 차트
5. `createDashboardSparklines_()` — 미니 스파크라인 (120x40px, 스탯카드 옆)

---

## Phase E: Integration (06, 07, 08, 09, 02)

### 06_DailyBriefing.gs
- 최상단: TL;DR 배너 + 리스크 알림
- 하단: 30일 이내 D-day 마일스톤 (최대 3개)

### 07_WeeklyReport.gs
- 최상단: TL;DR + 전주 대비 비교 인사이트
- 기존 스탯카드에 트렌드 표시 추가 (↑↓)
- 신규: "이번 주 할 일" 섹션
- 신규: D-day 카운트다운 (최대 5개)
- 신규: 환율 비교 차트 (이번주 vs 지난주)

### 08_MonthlyNewsletter.gs (가장 큰 변화)
- 최상단: TL;DR + 리스크 알림
- 기존 대시보드에 전월 대비 트렌드 표시 추가
- 신규: "이번 달 할 일" 섹션
- 신규: D-day 카운트다운
- 신규: PR 포인트 시뮬레이션
- 신규: 지역별 공고 분포 차트
- 기존 환율에 전월 비교 차트 추가

### 02_Setup.gs
- Settings 시트에 마일스톤/PR 기본값 행 추가
- 커스텀 메뉴에 "PR 포인트 설정", "D-day 마일스톤 설정" 항목 추가

---

## 구현 순서
1. Phase A: 설정 + 템플릿 컴포넌트 (기반)
2. Phase B: 인사이트 엔진 (핵심 로직)
3. Phase C: 액션 가이드 (행동 유도)
4. Phase D: 차트 추가 (시각화)
5. Phase E: 기존 파일에 통합
6. Phase F: 테스트 (각 이메일 수동 실행 → Gmail 확인)

## 주의사항
- Gmail 이메일 크기 제한 (~102KB) → 인사이트 최대 5개, 차트 압축
- GAS 실행 시간 제한 (6분) → 시트 읽기 최소화, 캐싱
- Gmail HTML 호환 → table 기반 레이아웃, inline CSS만 사용
- PR 포인트는 참고용 면책 문구 포함
