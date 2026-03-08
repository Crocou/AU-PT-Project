/**
 * ============================================================
 * AU-PT AutoMail System — SkillSelect Invitation Round Parser
 * ============================================================
 * DHA SkillSelect 초청 라운드 페이지를 파싱하여
 * 물리치료사(252511) 관련 포인트 컷오프 정보를 추출
 * ============================================================
 */

/**
 * SkillSelect 초청 라운드 페이지 파싱
 * 변경 감지 시 OfficialUpdates 시트에 기록
 */
function parseSkillSelectRounds_() {
  const url = "https://immi.homeaffairs.gov.au/visas/working-in-australia/skillselect/invitation-rounds";

  try {
    const response = UrlFetchApp.fetch(url, {
      muteHttpExceptions: true,
      followRedirects: true
    });

    if (response.getResponseCode() !== 200) {
      logWarn_("SkillSelect", "페이지 접근 실패: HTTP " + response.getResponseCode());
      return;
    }

    const html = response.getContentText();
    const roundData = extractRoundData_(html);

    if (!roundData || roundData.length === 0) {
      logInfo_("SkillSelect", "파싱 가능한 라운드 데이터 없음");
      return;
    }

    // 마지막으로 파싱한 라운드와 비교
    const lastParsedRound = getSetting_("last_skillselect_round");
    const latestRound = roundData[0];

    if (lastParsedRound === latestRound.date) {
      logInfo_("SkillSelect", "새로운 라운드 없음 (최근: " + lastParsedRound + ")");
      return;
    }

    // 새로운 라운드 발견 → OfficialUpdates에 기록
    const sheet = getOrCreateSheet_(CONFIG.sheets.officialUpdates);
    const todayStr = today_();

    sheet.appendRow([
      todayStr,
      "DHA SkillSelect",
      "visa",
      `SkillSelect 초청 라운드 — ${latestRound.date}`,
      buildRoundSummary_(latestRound),
      url,
      "중요"
    ]);

    setSetting_("last_skillselect_round", latestRound.date);
    setSetting_("last_skillselect_data", JSON.stringify(latestRound));

    logInfo_("SkillSelect", `새 라운드 감지: ${latestRound.date}`);

  } catch (e) {
    logError_("SkillSelect", "파싱 오류: " + e.message);
  }
}


/**
 * HTML에서 초청 라운드 데이터 추출
 */
function extractRoundData_(html) {
  const rounds = [];

  // 라운드 날짜 추출 (다양한 형식 지원)
  // 패턴: "11 September 2024" 등의 날짜
  const datePattern = /(\d{1,2}\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4})/gi;
  const dates = [];
  let dateMatch;

  while ((dateMatch = datePattern.exec(html)) !== null) {
    const dateStr = dateMatch[1];
    // 중복 제거
    if (!dates.includes(dateStr)) {
      dates.push(dateStr);
    }
  }

  // 189/190 초청 관련 정보 추출
  // Subclass 189 섹션 찾기
  const visa189Section = extractSection_(html, "189", "190");
  const visa190Section = extractSection_(html, "190", "491");

  // 포인트 정보 추출
  const pointsPattern = /(?:minimum|cut\s*-?\s*off|points?\s*score)[^<]*?(\d{2,3})\s*(?:points?)?/gi;
  const points189 = extractPoints_(visa189Section || html);
  const points190 = extractPoints_(visa190Section || html);

  // 물리치료사 (252511) 관련 언급 검색
  const physioMention = html.includes("252511") || html.toLowerCase().includes("physiotherapist");

  // 초청 수 추출
  const invitationCountPattern = /(?:number|total)[^<]*?invited[^<]*?(\d[\d,]*)/gi;
  const invMatch = invitationCountPattern.exec(html);
  const totalInvited = invMatch ? invMatch[1] : null;

  if (dates.length > 0) {
    rounds.push({
      date: dates[0],
      visa189Points: points189,
      visa190Points: points190,
      physioMentioned: physioMention,
      totalInvited: totalInvited,
      allDates: dates.slice(0, 5)
    });
  }

  return rounds;
}


/**
 * HTML에서 특정 섹션 추출
 */
function extractSection_(html, startMarker, endMarker) {
  const lowerHtml = html.toLowerCase();
  const startIdx = lowerHtml.indexOf(startMarker.toLowerCase());
  if (startIdx === -1) return null;

  const endIdx = endMarker ?
    lowerHtml.indexOf(endMarker.toLowerCase(), startIdx + startMarker.length) :
    lowerHtml.length;

  return html.substring(startIdx, endIdx > startIdx ? endIdx : startIdx + 5000);
}


/**
 * 텍스트에서 포인트 정보 추출
 */
function extractPoints_(text) {
  if (!text) return null;

  const results = [];

  // "65 points", "70점" 등의 패턴
  const pattern = /(\d{2,3})\s*(?:points?|점)/gi;
  let match;

  while ((match = pattern.exec(text)) !== null) {
    const pts = parseInt(match[1]);
    if (pts >= 60 && pts <= 100) {
      results.push(pts);
    }
  }

  return results.length > 0 ? results : null;
}


/**
 * 라운드 요약 문자열 생성
 */
function buildRoundSummary_(round) {
  const parts = [];

  parts.push(`라운드 일자: ${round.date}`);

  if (round.visa189Points && round.visa189Points.length > 0) {
    parts.push(`189 포인트: ${round.visa189Points.join(", ")}점`);
  }

  if (round.visa190Points && round.visa190Points.length > 0) {
    parts.push(`190 포인트: ${round.visa190Points.join(", ")}점`);
  }

  if (round.totalInvited) {
    parts.push(`총 초청 수: ${round.totalInvited}건`);
  }

  if (round.physioMentioned) {
    parts.push("물리치료사(252511) 언급 있음");
  }

  return parts.join(" | ");
}


/**
 * 최근 SkillSelect 데이터 가져오기 (리포트용)
 */
function getLatestSkillSelectData_() {
  const dataJson = getSetting_("last_skillselect_data");
  if (!dataJson) return null;

  try {
    return JSON.parse(dataJson);
  } catch (e) {
    return null;
  }
}


/**
 * SkillSelect HTML 섹션 생성 (먼슬리/반기 리포트용)
 */
function buildSkillSelectEmailSection_() {
  const data = getLatestSkillSelectData_();
  let content = "";

  if (data) {
    content += `<div style="margin-bottom:12px; padding:12px; background:#fff8e1; border-radius:6px; border-left:4px solid #ffc107;">`;
    content += `<div style="font-size:14px; font-weight:bold; color:#856404; margin-bottom:8px;">🎯 최근 초청 라운드: ${escapeHtml_(data.date)}</div>`;

    if (data.visa189Points) {
      content += `<div style="font-size:13px; margin-bottom:4px;">189 비자 포인트 컷오프: <strong>${data.visa189Points.join(", ")}점</strong></div>`;
    }
    if (data.visa190Points) {
      content += `<div style="font-size:13px; margin-bottom:4px;">190 비자 포인트 컷오프: <strong>${data.visa190Points.join(", ")}점</strong></div>`;
    }
    if (data.totalInvited) {
      content += `<div style="font-size:13px; margin-bottom:4px;">총 초청 수: <strong>${data.totalInvited}건</strong></div>`;
    }
    if (data.physioMentioned) {
      content += `<div style="font-size:12px; color:#2e7d32; margin-top:4px;">✔ 물리치료사(252511) 데이터 포함</div>`;
    }

    content += `</div>`;
  } else {
    content = emailEmpty_("SkillSelect 라운드 데이터 수집 대기 중");
  }

  content += `
  <div style="margin-top:8px; font-size:11px;">
    📌 <a href="https://immi.homeaffairs.gov.au/visas/working-in-australia/skillselect/invitation-rounds" style="color:#1565c0;">SkillSelect 초청 라운드 직접 확인</a>
  </div>`;

  return content;
}
