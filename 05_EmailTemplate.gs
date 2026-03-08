/**
 * ============================================================
 * AU-PT AutoMail System — HTML Email Templates
 * ============================================================
 * 반응형 HTML 이메일 템플릿 (Gmail 호환)
 * ============================================================
 */

/**
 * 이메일 기본 레이아웃 래퍼
 */
function emailWrapper_(title, bodyContent) {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml_(title)}</title>
</head>
<body style="margin:0; padding:0; background-color:#f4f4f4; font-family:'Malgun Gothic','맑은 고딕',Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f4f4;">
    <tr>
      <td align="center" style="padding:20px 10px;">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="background-color:#ffffff; border-radius:8px; overflow:hidden; box-shadow:0 2px 8px rgba(0,0,0,0.1);">
          <!-- 헤더 -->
          <tr>
            <td style="background: linear-gradient(135deg, #1a5276 0%, #2e86c1 100%); background-color:#1a5276; padding:24px 30px; text-align:center;">
              <h1 style="margin:0; color:#ffffff; font-size:20px; font-weight:bold;">
                🇦🇺 AU-PT AutoMail
              </h1>
              <p style="margin:8px 0 0 0; color:#aed6f1; font-size:13px;">
                ${escapeHtml_(title)}
              </p>
            </td>
          </tr>
          <!-- 본문 -->
          <tr>
            <td style="padding:24px 30px;">
              ${bodyContent}
            </td>
          </tr>
          <!-- 푸터 -->
          <tr>
            <td style="background-color:#f8f9fa; padding:16px 30px; text-align:center; border-top:1px solid #e9ecef;">
              <p style="margin:0; color:#999999; font-size:11px;">
                이 메일은 AU-PT AutoMail 시스템에 의해 자동 발송되었습니다.<br>
                발송 시각: ${Utilities.formatDate(new Date(), CONFIG.timezone, "yyyy-MM-dd HH:mm")} KST
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}


/**
 * 섹션 블록 생성
 */
function emailSection_(icon, title, content, bgColor) {
  bgColor = bgColor || "#f8f9fa";
  return `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:20px;">
    <tr>
      <td style="background-color:${bgColor}; border-radius:6px; padding:16px; border-left:4px solid #2e86c1;">
        <h2 style="margin:0 0 12px 0; font-size:15px; color:#1a5276;">
          ${icon} ${escapeHtml_(title)}
        </h2>
        <div style="font-size:13px; color:#333333; line-height:1.8;">
          ${content}
        </div>
      </td>
    </tr>
  </table>`;
}


/**
 * 링크 아이템 한 줄
 */
function emailLinkItem_(title, url, meta) {
  meta = meta || "";
  const metaHtml = meta ? ` <span style="color:#999; font-size:11px;">${escapeHtml_(meta)}</span>` : "";
  return `
    <div style="margin-bottom:8px; padding:6px 0; border-bottom:1px solid #f0f0f0;">
      <a href="${escapeHtml_(url)}" style="color:#2e86c1; text-decoration:none; font-size:13px;">
        ${escapeHtml_(truncate_(title, 80))}
      </a>${metaHtml}
    </div>`;
}


/**
 * 통계 카드 (환율, 공고 수 등)
 */
function emailStatCard_(label, value, change, color) {
  color = color || "#2e86c1";
  const changeHtml = change ? `<span style="font-size:12px; color:${change.startsWith('+') ? '#27ae60' : change.startsWith('-') ? '#e74c3c' : '#999'};">${escapeHtml_(change)}</span>` : "";

  return `
    <td style="width:33%; text-align:center; padding:12px; background-color:#f8f9fa; border-radius:6px;">
      <div style="font-size:11px; color:#999; margin-bottom:4px;">${escapeHtml_(label)}</div>
      <div style="font-size:20px; font-weight:bold; color:${color};">${escapeHtml_(value)}</div>
      <div style="margin-top:2px;">${changeHtml}</div>
    </td>`;
}


/**
 * 빈 섹션 표시
 */
function emailEmpty_(message) {
  return `<p style="color:#aaa; font-size:12px; text-align:center; margin:8px 0;">— ${escapeHtml_(message)} —</p>`;
}


/**
 * 체크리스트 아이템
 */
function emailCheckItem_(text, checked) {
  const icon = checked ? "✅" : "☐";
  const style = checked ? "color:#27ae60;" : "color:#333;";
  return `<div style="margin-bottom:6px; font-size:13px; ${style}">${icon} ${escapeHtml_(text)}</div>`;
}


/**
 * 구분선
 */
function emailDivider_() {
  return `<hr style="border:none; border-top:1px solid #e9ecef; margin:20px 0;">`;
}


/**
 * 이모지를 HTML 엔터티로 변환 (이메일 호환성)
 * BMP 범위 밖(U+10000 이상) 이모지를 &#코드; 형태로 변환
 */
function convertEmojisToEntities_(html) {
  return html.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, function(pair) {
    var code = pair.codePointAt(0);
    return '&#' + code + ';';
  });
}


/**
 * TL;DR 요약 배너 (최상단)
 * @param {Array} insights — [{severity, icon, title, detail}, ...]
 */
function emailTldrBanner_(insights) {
  if (!insights || insights.length === 0) return "";

  const severityColors = {
    critical: { bg: "#fce4ec", border: "#e53935", text: "#b71c1c" },
    warning:  { bg: "#fff8e1", border: "#ffb300", text: "#e65100" },
    info:     { bg: "#e3f2fd", border: "#1e88e5", text: "#0d47a1" }
  };

  // 가장 높은 심각도로 배너 색 결정
  const hasCritical = insights.some(i => i.severity === "critical");
  const hasWarning = insights.some(i => i.severity === "warning");
  const colors = hasCritical ? severityColors.critical
    : hasWarning ? severityColors.warning : severityColors.info;

  let items = "";
  for (const ins of insights.slice(0, CONFIG.insightThresholds.maxInsights)) {
    items += `<tr>
      <td style="padding:4px 8px; font-size:13px; color:${colors.text}; border-bottom:1px solid ${colors.border}20;">
        ${ins.icon || ">"} <strong>${escapeHtml_(ins.title)}</strong>
        <span style="color:#666; font-size:12px;"> ${escapeHtml_(ins.detail || "")}</span>
      </td>
    </tr>`;
  }

  return `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:20px; border-radius:8px; overflow:hidden; border:2px solid ${colors.border};">
    <tr>
      <td style="background:${colors.bg}; padding:12px 16px;">
        <div style="font-size:14px; font-weight:bold; color:${colors.text}; margin-bottom:8px;">
          TL;DR &#8212; &#50724;&#45720;&#51032; &#54645;&#49900; &#50836;&#50557;
        </div>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          ${items}
        </table>
      </td>
    </tr>
  </table>`;
}


/**
 * D-day 카운트다운 카드
 * @param {Object} milestone — {name, date, daysLeft, category, icon}
 */
function emailDdayCard_(milestone) {
  const d = milestone.daysLeft;
  let color, urgency;
  if (d <= 0) { color = "#e53935"; urgency = "D-day" + (d < 0 ? " +" + Math.abs(d) : "!"); }
  else if (d <= 7) { color = "#ff6d00"; urgency = "D-" + d; }
  else if (d <= 30) { color = "#ffb300"; urgency = "D-" + d; }
  else { color = "#43a047"; urgency = "D-" + d; }

  const iconMap = {
    book: "&#128214;", graduation: "&#127891;", passport: "&#128706;",
    clipboard: "&#128203;", dollar: "&#128176;", calendar: "&#128197;"
  };
  const icon = iconMap[milestone.icon] || "&#128197;";

  return `
  <td style="width:50%; padding:8px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-radius:6px; border:1px solid ${color}30; overflow:hidden;">
      <tr>
        <td style="background:${color}; color:#fff; padding:6px 10px; font-size:16px; font-weight:bold; text-align:center; width:70px;">
          ${urgency}
        </td>
        <td style="padding:8px 12px; background:#fafafa;">
          <div style="font-size:13px; font-weight:bold; color:#333;">${icon} ${escapeHtml_(milestone.name)}</div>
          <div style="font-size:11px; color:#888;">${escapeHtml_(milestone.date)}</div>
        </td>
      </tr>
    </table>
  </td>`;
}


/**
 * 할 일 아이템 (우선순위 뱃지 포함)
 * @param {Object} todo — {text, priority(high/medium/low), link}
 */
function emailTodoItem_(todo) {
  const priorityStyles = {
    high:   { bg: "#e53935", label: "&#44596;&#44553;" },
    medium: { bg: "#fb8c00", label: "&#44428;&#51109;" },
    low:    { bg: "#43a047", label: "&#52280;&#44256;" }
  };
  const p = priorityStyles[todo.priority] || priorityStyles.low;
  const linkHtml = todo.link
    ? ` <a href="${escapeHtml_(todo.link)}" style="color:#2e86c1; font-size:11px;">[&#48148;&#47196;&#44032;&#44592;]</a>`
    : "";

  return `
  <div style="margin-bottom:8px; padding:8px 12px; background:#f8f9fa; border-radius:4px; border-left:3px solid ${p.bg};">
    <span style="display:inline-block; padding:1px 6px; background:${p.bg}; color:#fff; font-size:10px; border-radius:3px; margin-right:6px;">${p.label}</span>
    <span style="font-size:13px; color:#333;">${escapeHtml_(todo.text)}</span>${linkHtml}
  </div>`;
}


/**
 * 리스크/크리티컬 경고 배너
 * @param {string} title
 * @param {string} detail
 */
function emailRiskAlert_(title, detail) {
  return `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:16px; border-radius:6px; overflow:hidden; border:2px solid #e53935;">
    <tr>
      <td style="background:#e53935; padding:8px 14px; color:#fff; font-size:14px; font-weight:bold;">
        &#9888; ${escapeHtml_(title)}
      </td>
    </tr>
    <tr>
      <td style="background:#fce4ec; padding:10px 14px; font-size:13px; color:#b71c1c;">
        ${escapeHtml_(detail)}
      </td>
    </tr>
  </table>`;
}


/**
 * PR 포인트 프로그레스 바
 * @param {number} current — 현재 포인트
 * @param {number} target — 목표 컷오프
 */
function emailPrPointsBar_(current, target) {
  const pct = Math.min(Math.round((current / target) * 100), 100);
  const color = pct >= 100 ? "#43a047" : pct >= 80 ? "#ffb300" : "#e53935";
  const gap = target - current;

  return `
  <div style="margin:12px 0;">
    <div style="font-size:13px; margin-bottom:6px;">
      <strong>PR &#54252;&#51064;&#53944;:</strong> ${current}&#51216; / ${target}&#51216; &#47785;&#54364;
      ${gap > 0 ? `<span style="color:${color}; font-weight:bold;"> (${gap}&#51216; &#48512;&#51313;)</span>` : `<span style="color:#43a047; font-weight:bold;"> &#10004; &#47785;&#54364; &#52649;&#51313;!</span>`}
    </div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td style="background:#e0e0e0; border-radius:10px; overflow:hidden; height:20px;">
          <div style="background:${color}; width:${pct}%; height:20px; border-radius:10px; text-align:center; line-height:20px; color:#fff; font-size:11px; font-weight:bold;">
            ${pct}%
          </div>
        </td>
      </tr>
    </table>
  </div>`;
}


/**
 * 인라인 트렌드 표시기 (숫자 옆에 화살표)
 * @param {number} change — 변동값
 * @param {string} unit — 단위 (%, 건, 원 등)
 */
function emailTrendIndicator_(change, unit) {
  if (change === 0 || change === null || change === undefined) {
    return `<span style="color:#999; font-size:11px;">&#8212;</span>`;
  }
  const isUp = change > 0;
  const arrow = isUp ? "&#9650;" : "&#9660;";
  const color = isUp ? "#43a047" : "#e53935";
  const sign = isUp ? "+" : "";
  return `<span style="color:${color}; font-size:11px; font-weight:bold;">${arrow} ${sign}${change}${unit || ""}</span>`;
}


/**
 * 2~4열 대시보드 카드 행
 * @param {Array} cards — [{label, value, change, color}, ...]
 */
function emailDashboardRow_(cards) {
  const colWidth = Math.floor(100 / cards.length);
  let cells = "";
  for (const card of cards) {
    const trendHtml = card.change !== undefined ? emailTrendIndicator_(card.change, card.unit || "") : "";
    cells += `
    <td style="width:${colWidth}%; text-align:center; padding:10px 6px; background:#f8f9fa; border-radius:6px;">
      <div style="font-size:10px; color:#999; margin-bottom:2px;">${escapeHtml_(card.label)}</div>
      <div style="font-size:18px; font-weight:bold; color:${card.color || '#2e86c1'};">${escapeHtml_(String(card.value))}</div>
      <div style="margin-top:2px;">${trendHtml}</div>
    </td>`;
  }

  return `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="6" style="margin-bottom:16px;">
    <tr>${cells}</tr>
  </table>`;
}


/**
 * 배지 포함 섹션 헤더
 * @param {string} icon
 * @param {string} title
 * @param {string} badgeText — e.g. "15건 ↑"
 * @param {string} content
 * @param {string} bgColor
 */
function emailSectionWithBadge_(icon, title, badgeText, content, bgColor) {
  bgColor = bgColor || "#f8f9fa";
  const badgeHtml = badgeText
    ? ` <span style="display:inline-block; padding:2px 8px; background:#2e86c1; color:#fff; font-size:10px; border-radius:10px; vertical-align:middle;">${escapeHtml_(badgeText)}</span>`
    : "";

  return `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:20px;">
    <tr>
      <td style="background-color:${bgColor}; border-radius:6px; padding:16px; border-left:4px solid #2e86c1;">
        <h2 style="margin:0 0 12px 0; font-size:15px; color:#1a5276;">
          ${icon} ${escapeHtml_(title)}${badgeHtml}
        </h2>
        <div style="font-size:13px; color:#333333; line-height:1.8;">
          ${content}
        </div>
      </td>
    </tr>
  </table>`;
}


/**
 * 이메일 발송 공통 함수
 */
function sendEmail_(subject, htmlBody) {
  const recipient = getSetting_("recipient_email") || CONFIG.recipientEmail;

  // 이모지를 HTML 엔터티로 변환 (깨짐 방지)
  const safeBody = convertEmojisToEntities_(htmlBody);

  try {
    GmailApp.sendEmail(recipient, subject, "", {
      htmlBody: safeBody,
      name: CONFIG.senderName
    });
    logInfo_("Email", `발송 완료: ${subject} → ${recipient}`);
    return true;
  } catch (e) {
    logError_("Email", `발송 실패: ${e.message}`);
    return false;
  }
}
