import { useState, useRef, useEffect } from "react";

// ══════════════════════════════════════════════════════════════════════════════
// ALL CONSTANTS LIVE HERE. Yearly updates should only touch this top section.
//
// WHEN THE IRS ANNOUNCES NEXT YEAR'S LIMITS (usually November):
//   1. Update the Next-Year IRS Limits block (including the FICA threshold).
//   2. Replace the next-year payroll calendar and holiday list.
//   3. Set SHOW_NEXT_YEAR_SWITCH to true.
//
// ON JANUARY 1:
//   1. Copy the Next-Year IRS Limits into the Current-Year IRS Limits.
//   2. Update PLAN_YEAR.
//   3. Copy NEXT_FICA_CATCHUP_THRESHOLD into FICA_CATCHUP_THRESHOLD.
//   4. Copy the next-year payroll calendar and holidays into the current-year ones.
//   5. Set SHOW_NEXT_YEAR_SWITCH to false.
//   6. Leave the Next-Year block as is until the IRS announces the following year.
//   7. Update the "Last updated" line at the bottom of the page.
// ══════════════════════════════════════════════════════════════════════════════

// ── Current-Year IRS Limits (main calculator) ─────────────────────────────────
const PLAN_YEAR = 2026;
const LIMIT_402G         = 24500;
const LIMIT_CATCHUP_50   = 8000;
const LIMIT_CATCHUP_6063 = 11250;

// ── FICA Catch-Up Threshold ───────────────────────────────────────────────────
// Prior-year FICA wages above this amount require catch-up contributions to be Roth.
const FICA_CATCHUP_THRESHOLD = 150000;

// ── Next-Year IRS Limits (Next Year Projection only) ──────────────────────────
const NEXT_PLAN_YEAR          = 2027;
const NEXT_LIMIT_402G         = 25500;
const NEXT_LIMIT_CATCHUP_50   = 8500;
const NEXT_LIMIT_CATCHUP_6063 = 11750;
const NEXT_FICA_CATCHUP_THRESHOLD = 155000; // tested on this year's FICA wages

// ── Plan Year Switch ──────────────────────────────────────────────────────────
// Shows the "this year / next year" switch at the top of the page so users can
// run the full calculator on next year's limits. Turn on when next year's
// limits are announced; turn off on January 1.
const SHOW_NEXT_YEAR_SWITCH = true;

// ── TDI Plan Rules (HCE only) ─────────────────────────────────────────────────
const MAX_401K_PCT      = 10;
const MAX_ESOP_PCT      = 10;
const MAX_SSEP_PCT      = 10;
const MAX_TOTAL_PCT     = 20;

// ── TDI Payroll Calendar (current plan year) ──────────────────────────────────
// TDIndustries runs weekly payroll. Payday is every Friday.
// Cutoff for deferral changes is market close (3:00 PM CT) each Friday.
// Exception: when a Friday is a federal holiday, cutoff shifts to Thursday at 3:00 PM CT.
// Update PLAN_YEAR above and replace this array each January.
const TDI_PAYDAYS = [
  "2026-01-02", "2026-01-09", "2026-01-16", "2026-01-23", "2026-01-30",
  "2026-02-06", "2026-02-13", "2026-02-20", "2026-02-27",
  "2026-03-06", "2026-03-13", "2026-03-20", "2026-03-27",
  "2026-04-03", "2026-04-10", "2026-04-17", "2026-04-24",
  "2026-05-01", "2026-05-08", "2026-05-15", "2026-05-22", "2026-05-29",
  "2026-06-05", "2026-06-12",
  "2026-06-19", // Juneteenth — cutoff shifts to Thursday June 18
  "2026-06-26",
  "2026-07-03", // Independence Day observed — cutoff shifts to Thursday July 2
  "2026-07-10", "2026-07-17", "2026-07-24", "2026-07-31",
  "2026-08-07", "2026-08-14", "2026-08-21", "2026-08-28",
  "2026-09-04", "2026-09-11", "2026-09-18", "2026-09-25",
  "2026-10-02", "2026-10-09", "2026-10-16", "2026-10-23", "2026-10-30",
  "2026-11-06", "2026-11-13", "2026-11-20", "2026-11-27",
  "2026-12-04", "2026-12-11", "2026-12-18",
  "2026-12-25", // Christmas — cutoff shifts to Thursday December 24
];

// Fridays that are federal holidays — cutoff shifts to Thursday for these weeks
const TDI_FRIDAY_HOLIDAYS = new Set([
  "2026-06-19", // Juneteenth
  "2026-07-03", // Independence Day observed
  "2026-12-25", // Christmas
]);

// ── TDI Payroll Calendar (next plan year) ─────────────────────────────────────
// Used only when the Plan Year Switch is set to next year.
// PLACEHOLDER: every Friday in 2027 except New Year's Day (52 paydays). The
// January 1 paycheck is assumed to be paid before the holiday and count toward
// the prior year. Replace with TDIndustries' official 2027 payroll calendar once received.
const TDI_PAYDAYS_NEXT = [
  "2027-01-08", "2027-01-15", "2027-01-22", "2027-01-29",
  "2027-02-05", "2027-02-12", "2027-02-19", "2027-02-26",
  "2027-03-05", "2027-03-12", "2027-03-19", "2027-03-26",
  "2027-04-02", "2027-04-09", "2027-04-16", "2027-04-23", "2027-04-30",
  "2027-05-07", "2027-05-14", "2027-05-21", "2027-05-28",
  "2027-06-04", "2027-06-11",
  "2027-06-18", // Juneteenth observed
  "2027-06-25",
  "2027-07-02", "2027-07-09", "2027-07-16", "2027-07-23", "2027-07-30",
  "2027-08-06", "2027-08-13", "2027-08-20", "2027-08-27",
  "2027-09-03", "2027-09-10", "2027-09-17", "2027-09-24",
  "2027-10-01", "2027-10-08", "2027-10-15", "2027-10-22", "2027-10-29",
  "2027-11-05", "2027-11-12", "2027-11-19", "2027-11-26",
  "2027-12-03", "2027-12-10", "2027-12-17",
  "2027-12-24", // Christmas observed
  "2027-12-31", // New Year's Day 2028 observed
];

// Next year's Fridays that are federal holidays (cutoff shifts to Thursday)
const TDI_FRIDAY_HOLIDAYS_NEXT = new Set([
  "2027-01-01", // New Year's Day
  "2027-06-18", // Juneteenth observed
  "2027-12-24", // Christmas observed
  "2027-12-31", // New Year's Day 2028 observed
]);

const TDI_CUTOFF_HOUR_CT = 15; // 3:00 PM CT = NYSE market close

function getCentralOffset(date) {
  const year = date.getUTCFullYear();
  const march = new Date(Date.UTC(year, 2, 1));
  const dstStart = new Date(Date.UTC(year, 2, (14 - march.getUTCDay()) % 7 + 8));
  const nov = new Date(Date.UTC(year, 10, 1));
  const dstEnd = new Date(Date.UTC(year, 10, (7 - nov.getUTCDay()) % 7 + 1));
  const isDST = date >= dstStart && date < dstEnd;
  return isDST ? -5 * 60 : -6 * 60;
}

function getTDICutoffForPayday(payday) {
  // Cutoff is one week before the payday (the prior Friday at 3 PM CT).
  // Exception: if that prior Friday is a federal holiday, cutoff shifts to Thursday at 3 PM CT.
  const priorFriday = new Date(payday.getTime() - 7 * 24 * 60 * 60 * 1000);
  const priorFridayStr = `${priorFriday.getUTCFullYear()}-${String(priorFriday.getUTCMonth() + 1).padStart(2, "0")}-${String(priorFriday.getUTCDate()).padStart(2, "0")}`;
  const isHoliday = TDI_FRIDAY_HOLIDAYS.has(priorFridayStr) || TDI_FRIDAY_HOLIDAYS_NEXT.has(priorFridayStr);
  const cutoffDay = isHoliday
    ? new Date(priorFriday.getTime() - 24 * 60 * 60 * 1000) // Thursday before
    : priorFriday;
  const ctOffset = getCentralOffset(cutoffDay);
  const utcHour = TDI_CUTOFF_HOUR_CT - ctOffset / 60;
  return new Date(
    Date.UTC(cutoffDay.getUTCFullYear(), cutoffDay.getUTCMonth(), cutoffDay.getUTCDate()) +
    utcHour * 60 * 60 * 1000
  );
}

function computeTDIPeriods(paydays) {
  const nowUtcMs = Date.now();
  const nowDate = new Date(nowUtcMs);
  const nowDateStr = `${nowDate.getUTCFullYear()}-${String(nowDate.getUTCMonth() + 1).padStart(2, "0")}-${String(nowDate.getUTCDate()).padStart(2, "0")}`;
  const periodsTotal = paydays.length;
  let periodsCompleted = 0, nextPayday = null, nextPaydayStr = null, cutoffDate = null, cutoffPassed = false;

  for (let i = 0; i < paydays.length; i++) {
    const pdStr = paydays[i];
    if (pdStr <= nowDateStr) { periodsCompleted++; }
    else {
      nextPaydayStr = pdStr;
      nextPayday = new Date(`${pdStr}T12:00:00Z`);
      cutoffDate = getTDICutoffForPayday(nextPayday);
      cutoffPassed = nowUtcMs > cutoffDate.getTime();
      break;
    }
  }

  let firstEligiblePayday = cutoffPassed ? null : nextPayday;
  let firstEligiblePaydayStr = cutoffPassed ? null : nextPaydayStr;
  let firstEligibleCutoff = cutoffPassed ? null : cutoffDate;

  if (cutoffPassed && nextPayday) {
    const nextIdx = paydays.findIndex((s) => s === nextPaydayStr);
    if (nextIdx >= 0 && nextIdx + 1 < paydays.length) {
      firstEligiblePaydayStr = paydays[nextIdx + 1];
      firstEligiblePayday = new Date(`${firstEligiblePaydayStr}T12:00:00Z`);
      firstEligibleCutoff = getTDICutoffForPayday(firstEligiblePayday);
    }
  }

  return {
    periodsLeft: Math.max(periodsTotal - periodsCompleted - (cutoffPassed ? 1 : 0), 0),
    periodsTotal, nextPayday, cutoffDate, cutoffPassed, firstEligiblePayday, firstEligibleCutoff,
    firstEligiblePaydayStr,
  };
}

function ordinalSup(n) {
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return <>{n}<sup style={{ fontSize: "0.6em", verticalAlign: "super", lineHeight: 0 }}>{s[(v - 20) % 10] || s[v] || s[0]}</sup></>;
}

function fmtPayday(date) {
  const d = date.toLocaleDateString("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric" });
  const [month, day] = d.split(" ");
  return <>{month} {ordinalSup(parseInt(day))}</>;
}

function fmtCutoff(date) {
  const day = date.toLocaleDateString("en-US", { timeZone: "America/Chicago", weekday: "short", month: "short", day: "numeric" });
  const parts = day.split(" ");
  // parts: ["Mon,", "Jan", "2"] or similar — extract month and day
  const month = parts[1];
  const dayNum = parseInt(parts[2]);
  return <>{month} {ordinalSup(dayNum)} at 3 PM CT</>;
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function getCatchUp(age) {
  if (age >= 60 && age <= 63) return LIMIT_CATCHUP_6063;
  if (age >= 50) return LIMIT_CATCHUP_50;
  return 0;
}
function getNextCatchUp(age) {
  if (age >= 60 && age <= 63) return NEXT_LIMIT_CATCHUP_6063;
  if (age >= 50) return NEXT_LIMIT_CATCHUP_50;
  return 0;
}
// Limits and payroll calendar for each position of the Plan Year Switch
const YEAR_SETTINGS = {
  current: {
    planYear: PLAN_YEAR, limit402g: LIMIT_402G,
    catchUp50: LIMIT_CATCHUP_50, catchUp6063: LIMIT_CATCHUP_6063,
    ficaThreshold: FICA_CATCHUP_THRESHOLD, paydays: TDI_PAYDAYS,
  },
  next: {
    planYear: NEXT_PLAN_YEAR, limit402g: NEXT_LIMIT_402G,
    catchUp50: NEXT_LIMIT_CATCHUP_50, catchUp6063: NEXT_LIMIT_CATCHUP_6063,
    ficaThreshold: NEXT_FICA_CATCHUP_THRESHOLD, paydays: TDI_PAYDAYS_NEXT,
  },
};
function catchUpFor(age, Y) {
  if (age >= 60 && age <= 63) return Y.catchUp6063;
  if (age >= 50) return Y.catchUp50;
  return 0;
}
function ceilPct(val) { return Math.ceil(val); }

// ── Next-year projection ──────────────────────────────────────────────────────
// Projects whole-percent rates and per-paycheck dollars to max out the
// 401(k)/ESOP plan over a full year of next-year paychecks at the user's next age, using
// next year's IRS limits. Always recommends pre-tax unless Roth catch-up applies.
//
// Roth catch-up test: uses this year's FICA answer as a stand-in for next year.
// Anyone becoming catch-up eligible next year is assumed to be above the FICA
// threshold, since this calculator is for highly compensated employees.
//
// Plan caps: 401(k) elections max out at 10% and ESOP elections at 10%. When
// the 401(k) alone cannot reach the limit, the rest is recommended to the ESOP.

function computeNextYearProjection(totalComp, age, fica) {
  if (!(totalComp > 0)) return null;
  const nextAge = age + 1;
  const nextCatchUp = getNextCatchUp(nextAge);
  const nextIs6063 = nextAge >= 60 && nextAge <= 63;
  const nextMax = NEXT_LIMIT_402G + nextCatchUp;
  const firstCatchUpYear = getCatchUp(age) === 0 && nextCatchUp > 0;
  const rothRequired = nextCatchUp > 0 && (fica === true || firstCatchUpYear);

  // Whole percent needed to cover a dollar amount (rounding guards against float noise)
  const pctFor = (dollars) => ceilPct(Math.round((dollars / totalComp) * 100 * 1e6) / 1e6);
  const dollarsAt = (pct) => (totalComp * pct) / 100;

  const preNeeded  = rothRequired ? NEXT_LIMIT_402G : nextMax;
  const rothNeeded = rothRequired ? nextCatchUp : 0;

  // Pre-tax: fill the 401(k) first, then the ESOP
  const k401Pre = Math.min(pctFor(preNeeded), MAX_401K_PCT);
  const preLeft = Math.max(preNeeded - dollarsAt(k401Pre), 0);
  const esopPre = preLeft > 0 ? Math.min(pctFor(preLeft), MAX_ESOP_PCT) : 0;

  // Roth catch-up placement:
  //  - fits whole in the 401(k): 401(k) Roth
  //  - partly fits in the 401(k) and fits whole in the ESOP: the user chooses
  //    (split between 401(k) Roth and ESOP Roth, or all ESOP Roth), so the
  //    row stays plan-neutral and both options are listed
  //  - 401(k) is full: ESOP Roth
  //  - otherwise: fill the 401(k), remainder to the ESOP
  let k401Roth = 0;
  let esopRoth = 0;
  let rothChoice = null;
  if (rothNeeded > 0) {
    const room401k = MAX_401K_PCT - k401Pre;
    const roomEsop = MAX_ESOP_PCT - esopPre;
    const rothPct = pctFor(rothNeeded);
    if (rothPct <= room401k) {
      k401Roth = rothPct;
    } else if (rothPct <= roomEsop) {
      esopRoth = rothPct;
      if (room401k > 0) {
        const splitEsop = pctFor(Math.max(rothNeeded - dollarsAt(room401k), 0));
        rothChoice = { total: rothPct, split401k: room401k, splitEsop };
      }
    } else {
      k401Roth = room401k;
      const rothLeft = Math.max(rothNeeded - dollarsAt(room401k), 0);
      esopRoth = rothLeft > 0 ? Math.min(pctFor(rothLeft), roomEsop) : 0;
    }
  }

  const reachable =
    Math.min(preNeeded, dollarsAt(k401Pre + esopPre)) +
    Math.min(rothNeeded, dollarsAt(k401Roth + esopRoth));
  const shortfall = Math.max(nextMax - reachable, 0);

  const catchUpLabel = nextIs6063 ? "Ages 60\u201363" : "Age 50+";
  const rows = (rothChoice
    ? [
        { label: "401(k) Pre-Tax", pct: k401Pre },
        { label: "ESOP Pre-Tax", pct: esopPre },
        { label: `Roth Catch-Up (${catchUpLabel})`, pct: rothChoice.total },
      ]
    : [
        { label: "401(k) Pre-Tax", pct: k401Pre },
        { label: `401(k) Roth Catch-Up (${catchUpLabel})`, pct: k401Roth },
        { label: "ESOP Pre-Tax", pct: esopPre },
        { label: `ESOP Roth Catch-Up (${catchUpLabel})`, pct: esopRoth },
      ])
    .filter((r) => r.pct > 0)
    .map((r) => ({ ...r, perCheck: dollarsAt(r.pct) / TDI_PAYDAYS_NEXT.length }));

  return {
    nextAge, nextMax, nextCatchUp, nextIs6063, rows, rothChoice, k401Pre,
    // The "Why the ESOP" note covers ESOP amounts the user has no choice about
    usesEsop: esopPre > 0 || (esopRoth > 0 && !rothChoice),
    reachable, shortfall,
  };
}

function ProjectionRow({ label, pct, perCheck }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 52px 84px", alignItems: "baseline", padding: "4px 0", borderBottom: `1px solid ${T.border}` }}>
      <span style={{ fontSize: "0.78rem", fontFamily: T.font, color: T.textSub, paddingLeft: 12, fontWeight: 600 }}>{label}</span>
      <span style={{ fontSize: "0.84rem", fontFamily: T.font, fontWeight: 700, color: T.text, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{pct}%</span>
      <span style={{ fontSize: "0.8rem", fontFamily: T.font, color: T.textSub, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{fc(perCheck)}</span>
    </div>
  );
}

function ProjectionBlock({ totalComp, age, fica }) {
  const proj = computeNextYearProjection(totalComp, parseInt(age), fica);
  if (!proj) return null;

  const limitBreakdown = proj.nextCatchUp > 0
    ? ` (${fc(NEXT_LIMIT_402G)} base plus ${fc(proj.nextCatchUp)} ${proj.nextIs6063 ? "enhanced catch-up" : "catch-up"})`
    : "";

  let ageMessage = null;
  if (proj.nextAge === 50) {
    ageMessage = { color: T.green, text: "Your annual limit increases next year because you become eligible for catch-up contributions at age 50." };
  } else if (proj.nextAge === 60) {
    ageMessage = { color: T.green, text: "Your annual limit increases next year because the enhanced catch-up for ages 60–63 begins at age 60." };
  } else if (proj.nextAge === 64) {
    ageMessage = { color: T.amberText, text: "Your annual limit decreases next year because the enhanced catch-up for ages 60–63 ends after age 63." };
  }

  const noteStyle = { fontSize: "0.72rem", color: T.textSub, fontFamily: T.font, lineHeight: 1.5, marginTop: 8, paddingLeft: 12 };

  return (
    <>
      <Divider label="Next Year Projection" />
      {proj.rows.map((r) => (
        <ProjectionRow key={r.label} label={r.label} pct={r.pct} perCheck={r.perCheck} />
      ))}
      <div style={noteStyle}>
        Estimated rates at age {proj.nextAge} over a full {TDI_PAYDAYS_NEXT.length}-period year, based on your current compensation and your {NEXT_PLAN_YEAR} IRS limit of {fc(proj.nextMax)}{limitBreakdown}. Dollar amounts are estimated per paycheck.
        {ageMessage && (
          <span style={{ color: ageMessage.color, fontWeight: 600 }}>{" "}{ageMessage.text}</span>
        )}
      </div>
      {proj.rothChoice && (
        <div style={noteStyle}>
          <strong style={{ color: T.text }}>Choosing where the Roth catch-up goes:</strong> You need {proj.rothChoice.total}% in Roth catch-up contributions. 401(k) elections are limited to {MAX_401K_PCT}% of pay, and {proj.k401Pre}% is already going to 401(k) Pre-Tax, so the 401(k) only has room for {proj.rothChoice.split401k}% more. Either of these reaches your {NEXT_PLAN_YEAR} limit:
          <div style={{ marginTop: 4, paddingLeft: 10 }}>
            <div>{"\u2022"} {proj.rothChoice.split401k}% to 401(k) Roth and {proj.rothChoice.splitEsop}% to ESOP Roth</div>
            <div>{"\u2022"} {proj.rothChoice.total}% to ESOP Roth</div>
          </div>
          <div style={{ marginTop: 4 }}>ESOP contributions count toward the same annual limit and are invested in TDIndustries company stock.</div>
        </div>
      )}
      {proj.usesEsop && (
        <div style={noteStyle}>
          <strong style={{ color: T.text }}>Why the ESOP:</strong> 401(k) elections are limited to {MAX_401K_PCT}% of pay, which is not enough to reach your {NEXT_PLAN_YEAR} limit on its own, so the rest of the recommended rate goes to the ESOP. ESOP contributions count toward the same annual limit and are invested in TDIndustries company stock.
        </div>
      )}
      {proj.shortfall >= 1 && (
        <div style={{ ...noteStyle, color: T.amberText, fontWeight: 600 }}>
          Even at the plan maximum of {MAX_401K_PCT + MAX_ESOP_PCT}% ({MAX_401K_PCT}% to the 401(k) and {MAX_ESOP_PCT}% to the ESOP), you would contribute an estimated {fc(proj.reachable)}, which is {fc(proj.shortfall)} below your {NEXT_PLAN_YEAR} limit.
        </div>
      )}
    </>
  );
}

function fc(val, decimals = 0) {
  return val.toLocaleString("en-US", {
    style: "currency", currency: "USD",
    maximumFractionDigits: decimals, minimumFractionDigits: decimals,
  });
}
function parse(str) {
  const v = parseFloat((str || "").replace(/,/g, ""));
  return isNaN(v) ? 0 : v;
}
function parsePct(str) {
  const v = parseFloat((str || "").replace(/[^0-9.]/g, ""));
  return isNaN(v) ? 0 : v;
}

// ── TDIndustries Brand Theme ──────────────────────────────────────────────────
// Colors sourced from TDIndustries 2025 Partner Ownership Results presentation
const T = {
  // Base
  bg: "#F0F5FB", surface: "#FFFFFF", surfaceAlt: "#EAF2FB",
  border: "#C8D8EC", borderStrong: "#9BB5D4",
  text: "#1B3A6B", textSub: "#4A5568", textMuted: "#8A9BB5",

  // TDI Navy — primary brand color; used for Qualified ESOP plan
  navy: "#1B3A6B", navyLight: "#EAF2FB", navyBorder: "#B8D4F0",

  // TDI Sky Blue — FICA NoteBox only
  sky: "#07A3DA", skyLight: "#DBF4FF", skyBorder: "#7DD3F0",

  // TDI Amber/Gold — warnings, spillover
  amber: "#E8A020", amberLight: "#FFF8E6", amberBorder: "#F5CE80",
  amberText: "#A05C00", // darker amber for readable text on light backgrounds

  // Available state — used in stat cards only
  green: "#1A7F4B", greenLight: "#EDFAF3", greenBorder: "#A8E6C4",

  // Button — TDI navy
  btn: "#1B3A6B", btnHover: "#152D55", btnLight: "#EAF2FB", btnBorder: "#B8D4F0",

  red: "#DC2626", redLight: "#FEF2F2",

  shadow: "0 1px 3px rgba(27,58,107,0.08)",
  shadowMd: "0 4px 12px rgba(27,58,107,0.10)",
  radius: "10px", radiusLg: "16px",
  font: "'Instrument Sans', 'DM Sans', system-ui, sans-serif",
};

// ── UI Components ─────────────────────────────────────────────────────────────
function InfoTooltip({ text }) {
  const [show, setShow] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const buttonRef = useRef(null);

  useEffect(() => {
    setIsMobile(window.innerWidth < 768);
    const h = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", h);
    return () => window.removeEventListener("resize", h);
  }, []);

  const handleShow = () => {
    if (buttonRef.current) {
      const br = buttonRef.current.getBoundingClientRect();
      const tooltipWidth = 240;
      let left = br.left + br.width / 2 - tooltipWidth / 2;
      if (left < 10) left = 10;
      if (left + tooltipWidth > window.innerWidth - 10) left = window.innerWidth - tooltipWidth - 10;
      setCoords({ top: br.bottom + 8, left });
    }
    setShow(true);
  };

  return (
    <div style={{ position: "relative", display: "inline-block", marginLeft: 4 }}>
      <button type="button" ref={buttonRef} aria-label="More information"
        onMouseEnter={() => !isMobile && handleShow()}
        onMouseLeave={() => !isMobile && setShow(false)}
        onClick={() => isMobile && (show ? setShow(false) : handleShow())}
        style={{ background: "transparent", border: "none", cursor: "pointer", padding: 0, display: "inline-flex", alignItems: "center", width: 16, height: 16 }}>
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
          <circle cx="7" cy="7" r="6" stroke={T.textMuted} strokeWidth="1.2" />
          <path d="M7 6v3.5M7 4.5v.5" stroke={T.textMuted} strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      </button>
      {show && (
        <>
          {isMobile && <div style={{ position: "fixed", inset: 0, zIndex: 998 }} onClick={() => setShow(false)} />}
          <div style={{
            position: "fixed", zIndex: 9999,
            top: isMobile ? "50%" : coords.top,
            left: isMobile ? "50%" : coords.left,
            transform: isMobile ? "translate(-50%, -50%)" : "none",
            background: T.navy, color: T.surface, padding: "9px 11px",
            borderRadius: T.radius, fontSize: "0.72rem", fontFamily: T.font,
            lineHeight: 1.55, width: isMobile ? "calc(100vw - 48px)" : "240px",
            boxShadow: "0 4px 16px rgba(0,0,0,0.25)",
          }}>{text}</div>
        </>
      )}
    </div>
  );
}

function Label({ children, tooltip }) {
  return (
    <div style={{ marginBottom: 4, display: "flex", alignItems: "center" }}>
      <span style={{ fontSize: "0.82rem", fontWeight: 600, color: T.text, fontFamily: T.font, letterSpacing: "-0.01em" }}>
        {children}{tooltip && <InfoTooltip text={tooltip} />}
      </span>
    </div>
  );
}

function FieldErr({ msg }) {
  if (!msg) return null;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 4, marginTop: 4, fontSize: "0.74rem", color: T.red, fontFamily: T.font }}>
      <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
        <circle cx="6" cy="6" r="5.5" stroke={T.red} />
        <path d="M6 3.5v3M6 8v.5" stroke={T.red} strokeWidth="1.2" strokeLinecap="round" />
      </svg>
      {msg}
    </div>
  );
}

function formatWithCommas(str) {
  const digits = str.replace(/[^0-9]/g, "");
  if (!digits) return "";
  return parseInt(digits, 10).toLocaleString("en-US");
}

function Input({ value, onChange, placeholder, type = "text", prefix, suffix, err, inputRef, disabled, integersOnly = false, commas = false }) {
  const handleChange = (e) => {
    if (disabled) return;
    const v = e.target.value;
    if (type === "number") {
      if (v === "") { onChange(""); return; }
      if (commas) {
        // Strip commas, allow digits only
        const stripped = v.replace(/,/g, "");
        if (!/^\d*$/.test(stripped)) return;
        onChange(formatWithCommas(stripped));
        return;
      }
      if (integersOnly && !/^\d*$/.test(v)) return;
      if (!integersOnly && !/^\d*\.?\d*$/.test(v)) return;
    }
    onChange(v);
  };
  return (
    <div style={{ position: "relative" }} className={err ? "field-shake" : ""}>
      {prefix && <span style={{ position: "absolute", left: 11, top: "50%", transform: "translateY(-50%)", fontSize: "0.85rem", color: disabled ? T.textMuted : err ? T.red : T.textSub, fontFamily: T.font, pointerEvents: "none" }}>{prefix}</span>}
      {suffix && <span style={{ position: "absolute", right: 11, top: "50%", transform: "translateY(-50%)", fontSize: "0.85rem", color: disabled ? T.textMuted : T.textSub, fontFamily: T.font, pointerEvents: "none" }}>{suffix}</span>}
      <input ref={inputRef} type="text" inputMode={type === "number" ? "numeric" : "text"}
        value={disabled ? "0" : value} placeholder={disabled ? "" : placeholder}
        onChange={handleChange} readOnly={disabled}
        onFocus={(e) => { if (!disabled) e.target.style.boxShadow = `0 0 0 3px ${err ? "#FCA5A544" : "#07A3DA33"}`; }}
        onBlur={(e) => (e.target.style.boxShadow = "none")}
        style={{
          width: "100%", boxSizing: "border-box",
          padding: prefix ? "9px 12px 9px 22px" : suffix ? "9px 28px 9px 12px" : "9px 12px",
          fontSize: "0.875rem", fontFamily: T.font,
          color: disabled ? T.textMuted : T.text,
          background: disabled ? T.surfaceAlt : err ? T.redLight : T.surface,
          border: `1.5px solid ${err ? T.red : T.border}`,
          borderRadius: T.radius, outline: "none",
          cursor: disabled ? "not-allowed" : "text",
          transition: "border-color 0.15s, box-shadow 0.15s",
        }} />
    </div>
  );
}

function Divider({ label, tight }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, margin: `${tight ? 8 : 14}px 0 10px` }}>
      {label && <span style={{ fontSize: "0.68rem", fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: T.textMuted, fontFamily: T.font, whiteSpace: "nowrap" }}>{label}</span>}
      <div style={{ flex: 1, height: 1, background: T.border }} />
    </div>
  );
}

function SummaryLine({ label, value, color, bold, indent, dimmed, tooltip }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", padding: "4px 0", borderBottom: `1px solid ${T.border}` }}>
      <span style={{ fontSize: "0.78rem", fontFamily: T.font, color: dimmed ? T.textMuted : T.textSub, paddingLeft: indent ? 12 : 0, fontWeight: bold ? 600 : 400, display: "flex", alignItems: "center" }}>
        {label}{tooltip && <InfoTooltip text={tooltip} />}
      </span>
      <span style={{ fontSize: bold ? "0.84rem" : "0.8rem", fontFamily: T.font, fontWeight: bold ? 600 : 400, color: color || T.text, fontVariantNumeric: "tabular-nums" }}>
        {value}
      </span>
    </div>
  );
}

function NoteBox({ color, bg, border, children }) {
  return (
    <div style={{ background: bg, border: `1px solid ${border}`, borderRadius: T.radius, padding: "10px 12px", fontSize: "0.78rem", color, lineHeight: 1.55, fontFamily: T.font }}>
      {children}
    </div>
  );
}

function EmptyResults({ isCalculating }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: 180, padding: 16 }}>
      <div style={{ background: T.surface, borderRadius: T.radiusLg, border: `1px solid ${T.border}`, boxShadow: "0 4px 20px rgba(27,58,107,0.08)", padding: "20px 28px", display: "flex", flexDirection: "column", alignItems: "center", gap: 10, maxWidth: 300 }}>
        <div style={{ width: 52, height: 52, borderRadius: "50%", background: T.skyLight, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
            <style>{`
              @keyframes bar1{0%,100%{transform:scaleY(1)}50%{transform:scaleY(0.4)}}
              @keyframes bar2{0%,100%{transform:scaleY(1)}33%{transform:scaleY(1.25)}66%{transform:scaleY(0.6)}}
              @keyframes bar3{0%,100%{transform:scaleY(1)}25%{transform:scaleY(0.5)}75%{transform:scaleY(1.2)}}
              @keyframes fieldShake{0%,100%{transform:translateX(0)}20%{transform:translateX(-5px)}40%{transform:translateX(5px)}60%{transform:translateX(-4px)}80%{transform:translateX(4px)}}
              .field-shake{animation:fieldShake 0.35s ease-in-out;}
              @keyframes doublePulse{0%{transform:scale(1)}20%{transform:scale(1.18)}40%{transform:scale(1)}60%{transform:scale(1.18)}80%,100%{transform:scale(1)}}
            `}</style>
            <rect x="2" y="12" width="4" height="10" rx="1" fill={T.sky} opacity="0.5"
              style={isCalculating ? { transformOrigin: "center bottom", animation: "bar1 0.9s ease-in-out infinite" } : {}} />
            <rect x="9" y="7" width="4" height="15" rx="1" fill={T.sky} opacity="0.75"
              style={isCalculating ? { transformOrigin: "center bottom", animation: "bar2 0.9s ease-in-out infinite 0.15s" } : {}} />
            <rect x="16" y="3" width="4" height="19" rx="1" fill={T.sky}
              style={isCalculating ? { transformOrigin: "center bottom", animation: "bar3 0.9s ease-in-out infinite 0.3s" } : {}} />
          </svg>
        </div>
        <div style={{ fontSize: "0.9rem", fontWeight: 700, color: T.text, fontFamily: T.font, textAlign: "center" }}>
          {isCalculating ? "Calculating…" : "Calculate Your Path to the Limit"}
        </div>
        {!isCalculating && (
          <div style={{ fontSize: "0.78rem", color: T.textSub, fontFamily: T.font, textAlign: "center", lineHeight: 1.55 }}>
            Enter your compensation and age to see your contribution limits and next-year projections.
          </div>
        )}
      </div>
    </div>
  );
}

// ── Percentage Input ───────────────────────────────────────────────────────────
function PctInput({ value, onChange, label, tooltip, disabled, disabledReason, err, accentColor, inputRef }) {
  const color = accentColor || T.text;
  return (
    <div>
      <div style={{ marginBottom: 4, display: "flex", alignItems: "center" }}>
        <span style={{ fontSize: "0.78rem", fontWeight: 600, color: disabled ? T.textMuted : color, fontFamily: T.font, display: "flex", alignItems: "center" }}>
          {label}{tooltip && <InfoTooltip text={tooltip} />}
        </span>
      </div>
      <div style={{ position: "relative" }} className={err ? "field-shake" : ""}>
        <input
          ref={inputRef}
          type="text" inputMode="decimal"
          value={disabled ? "0" : value}
          placeholder={disabled ? "" : "0"}
          readOnly={disabled}
          onChange={(e) => {
            if (disabled) return;
            const v = e.target.value;
            if (v === "" || /^\d*\.?\d{0,2}$/.test(v)) onChange(v);
          }}
          onFocus={(e) => { if (!disabled) e.target.style.boxShadow = `0 0 0 3px ${err ? "#FCA5A544" : "#07A3DA33"}`; }}
          onBlur={(e) => (e.target.style.boxShadow = "none")}
          style={{
            width: "100%", boxSizing: "border-box",
            padding: "9px 26px 9px 12px",
            fontSize: "0.875rem", fontFamily: T.font,
            color: disabled ? T.textMuted : T.text,
            background: disabled ? T.surfaceAlt : err ? T.redLight : T.surface,
            border: `1.5px solid ${err ? T.red : T.border}`,
            borderRadius: T.radius, outline: "none",
            cursor: disabled ? "not-allowed" : "text",
            transition: "border-color 0.15s, box-shadow 0.15s",
          }}
        />
        <span style={{ position: "absolute", right: 11, top: "50%", transform: "translateY(-50%)", fontSize: "0.85rem", color: disabled ? T.textMuted : T.textSub, fontFamily: T.font, pointerEvents: "none" }}>%</span>
      </div>
      {disabled && disabledReason && (
        <div style={{ fontSize: "0.67rem", color: T.textMuted, fontFamily: T.font, marginTop: 3, lineHeight: 1.4 }}>
          {disabledReason}
        </div>
      )}
      {err && !disabled && (
        <div style={{ display: "flex", alignItems: "center", gap: 4, marginTop: 4, fontSize: "0.74rem", color: T.red, fontFamily: T.font }}>
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <circle cx="6" cy="6" r="5.5" stroke={T.red} />
            <path d="M6 3.5v3M6 8v.5" stroke={T.red} strokeWidth="1.2" strokeLinecap="round" />
          </svg>
          {err}
        </div>
      )}
    </div>
  );
}

// ── Expand Row (accordion toggle with hasData indicator) ──────────────────────
function ExpandRow({ label, hint, tooltip, isOpen, onToggle, colors, hasData, onClear, alwaysColor }) {
  const c = colors || { active: T.btn, activeBg: T.btnLight, activeBorder: T.btn };
  const showActive = isOpen || hasData || alwaysColor;
  return (
    <button
      type="button"
      onClick={onToggle}
      style={{
        width: "100%", boxSizing: "border-box",
        padding: "9px 12px", fontSize: "0.8rem", fontFamily: T.font,
        color: showActive ? c.active : T.text,
        fontWeight: showActive ? 600 : 400,
        background: showActive ? c.activeBg : T.surface,
        border: `1.5px solid ${showActive ? c.activeBorder : T.border}`,
        borderRadius: T.radius, outline: "none", cursor: "pointer",
        textAlign: "left", display: "flex", alignItems: "center",
        justifyContent: "space-between", transition: "all 0.15s",
        boxShadow: isOpen ? `0 0 0 3px ${c.activeBg}` : "none",
      }}
      onMouseEnter={(e) => { if (!showActive) e.currentTarget.style.background = T.surfaceAlt; }}
      onMouseLeave={(e) => { e.currentTarget.style.background = showActive ? c.activeBg : T.surface; }}
    >
      <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <span>{label}</span>
        {tooltip && (
          <span onClick={(e) => e.stopPropagation()}>
            <InfoTooltip text={tooltip} />
          </span>
        )}
        {!isOpen && hint && (
          <span style={{ fontSize: "0.72rem", color: c.active, fontWeight: 400, opacity: 0.8 }}>{hint}</span>
        )}
      </span>
      <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
        {!isOpen && hasData && onClear && (
          <span
            role="button"
            onClick={(e) => { e.stopPropagation(); onClear(); }}
            style={{ fontSize: "0.68rem", color: c.active, fontWeight: 600, opacity: 0.7, textDecoration: "underline", cursor: "pointer", lineHeight: 1 }}
          >
            Clear
          </span>
        )}
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none"
          style={{ flexShrink: 0, transform: isOpen ? "rotate(180deg)" : "none", transition: "transform 0.15s" }}>
          <path d="M2 4l4 4 4-4" stroke={showActive ? c.active : T.textSub} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    </button>
  );
}

// ── Toggle Pair ───────────────────────────────────────────────────────────────
function TogglePair({ options, value, onChange, err }) {
  return (
    <div style={{ display: "flex", gap: 6 }}>
      {options.map((opt) => {
        const sel = value === opt.val;
        return (
          <button
            key={String(opt.val)}
            type="button"
            aria-pressed={sel}
            onClick={() => onChange(opt.val)}
            style={{
              flex: 1,
              padding: "9px 8px",
              cursor: "pointer",
              fontSize: "0.8rem",
              fontWeight: sel ? 600 : 400,
              fontFamily: T.font,
              border: `1.5px solid ${sel ? T.btn : err ? T.red : T.border}`,
              borderRadius: T.radius,
              background: sel ? T.btnLight : err ? T.redLight : T.surface,
              color: sel ? T.btn : err ? T.red : T.textSub,
              transition: "all 0.15s",
              lineHeight: 1.4,
            }}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

// ── Detail Panel (expandable) ─────────────────────────────────────────────────
function DetailPanel({ label, isOpen, onToggle, hoverBg, restBg, borderColor, children }) {
  const rest  = restBg  || T.surfaceAlt;
  const hover = hoverBg || T.border;
  const border = borderColor || T.border;
  return (
    <div style={{ borderTop: `1px solid ${border}`, marginTop: 0 }}>
      <button type="button" onClick={onToggle} aria-expanded={isOpen} aria-label={label}
        style={{
          width: "100%", boxSizing: "border-box", padding: "10px 14px",
          fontSize: "0.75rem", fontFamily: T.font, fontWeight: 700,
          color: T.navy, background: rest, border: "none",
          outline: "none", cursor: "pointer", textAlign: "left",
          display: "flex", alignItems: "center", justifyContent: "space-between",
          letterSpacing: "-0.01em",
          transition: "background 0.15s",
        }}
        onMouseEnter={(e) => (e.currentTarget.style.background = hover)}
        onMouseLeave={(e) => (e.currentTarget.style.background = rest)}
      >
        <span>{label}</span>
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none"
          style={{ flexShrink: 0, transform: isOpen ? "rotate(180deg)" : "none", transition: "transform 0.15s" }}>
          <path d="M2 4l4 4 4-4" stroke={T.navy} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {isOpen && (
        <div style={{
          background: "#F9FAFB", borderTop: `1px solid ${T.border}`,
          padding: "12px 14px",
        }}>
          {children}
        </div>
      )}
    </div>
  );
}



// ── Expandable Summary Panel ──────────────────────────────────────────────────
function SummaryPanel({ isOpen, onToggle, children }) {
  return (
    <div style={{ borderTop: `1px solid ${T.border}`, marginTop: 0 }}>
      <button type="button" onClick={onToggle} aria-expanded={isOpen} aria-label="Total contributions summary"
        style={{
          width: "100%", boxSizing: "border-box", padding: "10px 14px",
          fontSize: "0.75rem", fontFamily: T.font, fontWeight: 700,
          color: T.navy, background: T.surfaceAlt, border: "none",
          outline: "none", cursor: "pointer", textAlign: "left",
          display: "flex", alignItems: "center", justifyContent: "space-between",
          letterSpacing: "-0.01em",
          transition: "background 0.15s",
        }}
        onMouseEnter={(e) => (e.currentTarget.style.background = T.border)}
        onMouseLeave={(e) => (e.currentTarget.style.background = T.surfaceAlt)}
      >
        <span>Total Employee Contributions</span>
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none"
          style={{ flexShrink: 0, transform: isOpen ? "rotate(180deg)" : "none", transition: "transform 0.15s" }}>
          <path d="M2 4l4 4 4-4" stroke={T.navy} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {isOpen && (
        <div style={{ background: "#F9FAFB", borderTop: `1px solid ${T.border}`, padding: "12px 14px" }}>
          {children}
        </div>
      )}
    </div>
  );
}

// ── Plan Cell ─────────────────────────────────────────────────────────────────
function PlanCell({ label, pct, borderRight, borderColor }) {
  return (
    <div style={{ background: T.surface, padding: "8px 12px", borderRight: borderRight ? `1px solid ${borderColor || T.amberBorder}` : "none", textAlign: "center" }}>
      <div style={{ fontSize: "0.68rem", fontWeight: 600, color: T.textSub, fontFamily: T.font, marginBottom: 3 }}>{label}</div>
      {pct === 0
        ? <div style={{ fontSize: "0.82rem", fontWeight: 600, color: T.textMuted, fontFamily: T.font }}>-</div>
        : <div style={{ fontSize: "1.35rem", fontWeight: 700, color: T.navy, fontFamily: T.font, letterSpacing: "-0.02em", lineHeight: 1 }}>{pct}%</div>
      }
    </div>
  );
}

// ── Live Matrix ───────────────────────────────────────────────────────────────
// Renders after calculation. Same structure as the static matrix but cells
// show the person's actual elections and remaining availability.
function LiveMatrix({ result, isMobile, calcCount, staticMode = false, exampleMode = false }) {

  // ── Hooks ────────────────────────────────────────────────────────────────────
  const [pulseKey, setPulseKey] = useState(0);

  // Elected percentages — fixed at example figures in exampleMode, neutral 0 in staticMode
  const el401kPre  = staticMode ? 0 : exampleMode ? 10 : result.disp401kPre;
  const el401kRoth = staticMode ? 0 : exampleMode ? 0  : result.disp401kRoth;
  const elEsopPre  = staticMode ? 0 : exampleMode ? 5  : result.dispEsopPre;
  const elEsopRoth = staticMode ? 0 : exampleMode ? 0  : result.dispEsopRoth;
  const elSsepPre  = staticMode ? 0 : exampleMode ? 0  : result.elSsepPre;
  const elSsepEsop = staticMode ? 0 : exampleMode ? 5  : result.elSsepEsop;

  const el401kTotal  = el401kPre + el401kRoth;
  const elEsopTotal  = elEsopPre + elEsopRoth;
  const elQualTotal  = el401kTotal + elEsopTotal;
  const elSsepTotal  = elSsepPre + elSsepEsop;
  const elNonEsopCol = el401kPre + el401kRoth + elSsepPre;
  const elEsopCol    = elEsopPre + elEsopRoth + elSsepEsop;

  const nonEsopColAvail = Math.max(MAX_401K_PCT     - elNonEsopCol, 0);
  const esopColAvail    = Math.max(MAX_ESOP_PCT      - elEsopCol,    0);
  const qualRowAvail    = Math.max(MAX_TOTAL_PCT     - elQualTotal,  0);
  const ssepRowAvail    = Math.max(MAX_SSEP_PCT      - elSsepTotal,  0);
  const qual401kAvail   = Math.max(MAX_401K_PCT      - el401kTotal,  0);
  const qualEsopAvail   = Math.max(MAX_ESOP_PCT      - elEsopTotal,  0);

  const qualFull     = qualRowAvail    < 0.05;
  const ssepFull     = ssepRowAvail    < 0.05;
  const nonEsopFull  = nonEsopColAvail < 0.05;
  const esopFull     = esopColAvail    < 0.05;
  const qual401kFull = qual401kAvail   < 0.05;
  const qualEsopFull = qualEsopAvail   < 0.05;

  // Pulse animated elements on new calculation when a limit is reached
  useEffect(() => {
    if (staticMode || exampleMode) return;
    if (calcCount === 0) return;
    const anyFull = qualFull || ssepFull || nonEsopFull || esopFull;
    if (!anyFull) return;
    setPulseKey(k => k + 1);
  }, [calcCount]); // eslint-disable-line

  // ── Render helpers ───────────────────────────────────────────────────────────

  const fillBar = (elected, max, color, bgColor) => {
    const pct = Math.min((elected / max) * 100, 100);
    return (
      <div style={{ height: 5, borderRadius: 3, background: bgColor, overflow: "hidden", marginTop: 5 }}>
        <div style={{ height: "100%", width: `${pct}%`, background: color, borderRadius: 3, transition: "width 0.4s ease" }} />
      </div>
    );
  };

  // locked = blocked by a higher-level limit but nothing elected here
  const bucket = (label, elected, max, color, dimColor, barBg, atLimit) => {
    if (staticMode) {
      return (
        <div style={{ background: "transparent", border: "1px solid rgba(0,0,0,0.06)", borderRadius: 6, padding: "8px 8px 7px", textAlign: "center" }}>
          <div style={{ fontSize: "0.68rem", fontFamily: T.font, marginBottom: 2, lineHeight: 1.3, color: dimColor }}>{label}</div>
          <div style={{ fontSize: "0.72rem", fontWeight: 600, fontFamily: T.font, lineHeight: 1, color: T.textMuted }}>Up to 10%</div>
          {fillBar(0, max, color, barBg)}
        </div>
      );
    }
    const locked = atLimit && elected === 0;
    return (
      <div style={{
        background: locked ? "rgba(100,116,139,0.07)" : atLimit ? "rgba(26,127,75,0.04)" : "transparent",
        border: `1px solid ${locked ? "rgba(100,116,139,0.18)" : atLimit ? "rgba(26,127,75,0.15)" : "rgba(0,0,0,0.06)"}`,
        borderRadius: 6, padding: "8px 8px 7px", textAlign: "center",
      }}>
        <div style={{ fontSize: "0.68rem", fontFamily: T.font, marginBottom: 2, lineHeight: 1.3,
          color: locked ? T.textMuted : atLimit ? "#1A6640" : dimColor }}>{label}</div>
        <div style={{ fontSize: "1.05rem", fontWeight: 800, fontFamily: T.font, lineHeight: 1,
          color: locked ? "rgba(100,116,139,0.45)" : elected > 0 ? color : T.textMuted }}>
          {locked
            ? <span style={{ fontSize: "0.65rem", fontWeight: 700, letterSpacing: "0.04em" }}>Unavailable</span>
            : elected > 0 ? `${elected}%` : "—"
          }
        </div>
        {fillBar(elected, max, color, locked ? "rgba(100,116,139,0.1)" : barBg, false)}
      </div>
    );
  };

  const zoneStatus = (avail, full, label, color, max = 10, staticLabel = "overall plan limit") => {
    if (staticMode) return (
      <div style={{ fontSize: "0.63rem", fontFamily: T.font, color: T.textMuted, marginTop: 3, lineHeight: 1.3 }}>
        {staticLabel}
      </div>
    );
    return (
      <div
        key={full ? `status-${pulseKey}` : "status"}
        style={{ fontSize: "0.63rem", fontFamily: T.font, fontWeight: full ? 700 : 400,
        color: full ? T.green : color, marginTop: 3, lineHeight: 1.3,
        animation: full ? "doublePulse 0.65s ease-in-out" : "none" }}>
        {full ? `${label} limit reached` : `${Math.floor(avail)}% of ${max}% left`}
      </div>
    );
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
      <style>{`@keyframes doublePulse{0%{transform:scale(1)}20%{transform:scale(1.18)}40%{transform:scale(1)}60%{transform:scale(1.18)}80%,100%{transform:scale(1)}}`}</style>

      {/* Column headers */}
      <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "152px 1fr 1fr", margin: "0 8px", columnGap: 0 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: "7px 14px", minHeight: "100%", borderRadius: exampleMode ? "7px 0 0 0" : 0, background: exampleMode ? "#F3F4F6" : "transparent", border: exampleMode ? "1px solid #D1D5DB" : "none", borderRight: "none", marginRight: exampleMode ? 6 : 0, boxShadow: exampleMode ? "0 4px 10px rgba(27,58,107,0.10)" : "none", transition: "all 0.2s" }}>
          {exampleMode && (
            <div style={{ textAlign: "center" }}>
              <div style={{ fontSize: "0.72rem", fontWeight: 700, color: "#6B7280", fontFamily: T.font, letterSpacing: "0.05em", textTransform: "uppercase", marginBottom: 2 }}>Example</div>
              <div style={{ fontSize: "0.63rem", color: "#9CA3AF", fontFamily: T.font, lineHeight: 1.3 }}>For illustration only</div>
            </div>
          )}
        </div>
        <div style={{ padding: "7px 14px", textAlign: "center", background: "#DCEEFF",
          borderRadius: "7px 7px 0 0", marginRight: 3, boxShadow: "inset 0 0 0 1.5px rgba(0,0,0,0.08), 0 4px 10px rgba(27,58,107,0.13)" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 4, marginBottom: 0 }}>
            <span style={{ fontSize: "0.72rem", fontWeight: 700, color: T.navy, fontFamily: T.font, letterSpacing: "0.05em", textTransform: "uppercase" }}>Non-ESOP</span>
            <InfoTooltip text="Includes 401(k) Pre-tax, 401(k) Roth, and SSEP Pre-tax. All three count toward a single combined limit of 10% — regardless of how elections are split across them." />
          </div>
          <div>
            <span key={nonEsopFull ? `pct-${pulseKey}` : "pct"}
              style={{ fontSize: "1.15rem", fontWeight: 800, color: staticMode ? T.navy : nonEsopFull ? T.green : T.navy, fontFamily: T.font, letterSpacing: "-0.02em", lineHeight: 1,
              display: "inline-block", animation: (!staticMode && nonEsopFull) ? "doublePulse 0.65s ease-in-out" : "none" }}>{staticMode ? "10" : elNonEsopCol}%</span>
          </div>
          {zoneStatus(nonEsopColAvail, nonEsopFull, "Non-ESOP", T.textSub, 10, "overall plans limit")}
        </div>
        <div style={{ padding: "7px 14px", textAlign: "center", background: "#D4F5E4",
          borderRadius: "7px 7px 0 0", marginLeft: 3, boxShadow: "inset 0 0 0 1.5px rgba(0,0,0,0.08), 0 4px 10px rgba(27,58,107,0.13)" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 4, marginBottom: 0 }}>
            <span style={{ fontSize: "0.72rem", fontWeight: 700, color: "#1A6640", fontFamily: T.font, letterSpacing: "0.05em", textTransform: "uppercase" }}>ESOP</span>
            <InfoTooltip text="ESOP contributions are invested in TDIndustries company stock. Includes ESOP Pre-tax, ESOP Roth, and SSEP ESOP. All three count toward a single combined limit of 10% across both plans." />
          </div>
          <div>
            <span key={esopFull ? `pct-${pulseKey}` : "pct"}
              style={{ fontSize: "1.15rem", fontWeight: 800, color: staticMode ? "#1A6640" : esopFull ? T.green : "#1A6640", fontFamily: T.font, letterSpacing: "-0.02em", lineHeight: 1,
              display: "inline-block", animation: (!staticMode && esopFull) ? "doublePulse 0.65s ease-in-out" : "none" }}>{staticMode ? "10" : elEsopCol}%</span>
          </div>
          {zoneStatus(esopColAvail, esopFull, "ESOP", "#4A9968", 10, "overall plans limit")}
        </div>
      </div>

      {/* Row 1: 401(k)/ESOP Plan */}
      <div style={{ margin: "6px 8px 3px", border: `2px solid ${T.amberBorder}`, borderRadius: 7, overflow: "hidden", boxShadow: "0 4px 12px rgba(232,160,32,0.35)" }}>
        <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "152px 1fr 1fr" }}>
          <div style={{ padding: "12px 10px", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", textAlign: "center", borderRight: `1px solid ${T.border}`, background: T.amberLight }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 4, marginBottom: 4 }}>
              <span style={{ fontSize: "0.75rem", fontWeight: 700, color: T.navy, fontFamily: T.font }}>401(k)/ESOP Plan</span>
              <InfoTooltip text="A qualified plan subject to IRS dollar limits. 401(k) elections cannot exceed 10% and ESOP elections cannot exceed 10% — each independently. The combined total across all four buckets can reach up to 20%, subject to the overall 20% plan maximum." />
            </div>
            <div key={qualFull ? `pct-${pulseKey}` : "pct"}
              style={{ fontSize: "1.15rem", fontWeight: 800, color: staticMode ? T.navy : qualFull ? T.green : T.navy, fontFamily: T.font, letterSpacing: "-0.02em", lineHeight: 1,
              animation: (!staticMode && qualFull) ? "doublePulse 0.65s ease-in-out" : "none" }}>{staticMode ? "20" : elQualTotal}%</div>
            {zoneStatus(qualRowAvail, qualFull, "Plan", T.textMuted, 20)}
          </div>
          <div style={{ padding: "10px 10px", borderRight: `1px solid ${T.border}`, background: "#EEF6FF" }}>
            <div style={{ fontSize: "0.68rem", fontWeight: 600, color: staticMode ? T.navy : qual401kFull ? T.green : T.navy, fontFamily: T.font, textAlign: "center", marginBottom: 6 }}>
              {staticMode ? "401(k): up to 10%" : `401(k): ${el401kTotal}% of 10%${qual401kFull ? " — limit reached" : ""}`}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
              {bucket("401(k) Pre-tax", el401kPre,  10, T.navy, T.navy, "#B8D8F8", qualFull || qual401kFull || nonEsopFull)}
              {bucket("401(k) Roth",    el401kRoth, 10, T.navy, T.navy, "#B8D8F8", qualFull || qual401kFull || nonEsopFull)}
            </div>
          </div>
          <div style={{ padding: "10px 10px", background: "#EDFAF3" }}>
            <div style={{ fontSize: "0.68rem", fontWeight: 600, color: staticMode ? "#1A6640" : qualEsopFull ? T.green : "#1A6640", fontFamily: T.font, textAlign: "center", marginBottom: 6 }}>
              {staticMode ? "ESOP: up to 10%" : `ESOP: ${elEsopTotal}% of 10%${qualEsopFull ? " — limit reached" : ""}`}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
              {bucket("ESOP Pre-tax", elEsopPre,  10, "#1A6640", "#1A6640", "#A8E6C4", qualFull || qualEsopFull || esopFull)}
              {bucket("ESOP Roth",    elEsopRoth, 10, "#1A6640", "#1A6640", "#A8E6C4", qualFull || qualEsopFull || esopFull)}
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: SSEP */}
      <div style={{ margin: "3px 8px 6px", border: `2px solid ${T.skyBorder}`, borderRadius: 7, overflow: "hidden", boxShadow: "0 4px 12px rgba(7,163,218,0.35)" }}>
        <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "152px 1fr 1fr" }}>
          <div style={{ padding: "12px 10px", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", textAlign: "center", borderRight: `1px solid ${T.border}`, background: T.skyLight }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 4, marginBottom: 4 }}>
              <span style={{ fontSize: "0.75rem", fontWeight: 700, color: T.navy, fontFamily: T.font }}>SSEP</span>
              <InfoTooltip text="The Supplemental Savings and ESOP Plan (SSEP) has no IRS dollar limits. However, the plan limits you to an aggregate of 10% combined with the Non-ESOP component and the ESOP component." />
            </div>
            <div key={ssepFull ? `pct-${pulseKey}` : "pct"}
              style={{ fontSize: "1.15rem", fontWeight: 800, color: staticMode ? T.navy : ssepFull ? T.green : T.navy, fontFamily: T.font, letterSpacing: "-0.02em", lineHeight: 1,
              animation: (!staticMode && ssepFull) ? "doublePulse 0.65s ease-in-out" : "none" }}>{staticMode ? "20" : elSsepTotal}%</div>
            {zoneStatus(Math.max(MAX_TOTAL_PCT - elSsepTotal, 0), ssepFull, "Plan", T.textMuted, 20)}
          </div>
          <div style={{ padding: "10px 10px", borderRight: `1px solid ${T.border}`, background: "#EEF6FF", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ width: "100%" }}>
              {bucket("SSEP Pre-tax", elSsepPre, 10, T.navy, T.navy, "#B8D8F8", ssepFull || nonEsopFull)}
            </div>
          </div>
          <div style={{ padding: "10px 10px", background: "#EDFAF3", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ width: "100%" }}>
              {bucket("SSEP ESOP", elSsepEsop, 10, "#1A6640", "#1A6640", "#A8E6C4", ssepFull || esopFull)}
            </div>
          </div>
        </div>
      </div>

      {/* Overall 20% bar */}
      {(() => {
        const grandTotal  = staticMode ? 0 : exampleMode ? 20 : result.dispGrandTotal;
        const remaining   = staticMode ? 20 : exampleMode ? 0 : result.dispOverallRemaining;
        const isStatic    = staticMode;
        return (
          <div style={{ margin: "6px 8px 0", background: T.navy, borderRadius: "0 0 8px 8px", padding: "10px 16px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: "0.75rem", fontWeight: 600, color: "rgba(255,255,255,0.55)", fontFamily: T.font, letterSpacing: "0.04em", marginBottom: 5 }}>
                401(k)/ESOP Plan + SSEP Combined
              </div>
              <div style={{ height: 5, borderRadius: 3, background: "rgba(255,255,255,0.15)", overflow: "hidden" }}>
                <div style={{ height: "100%", width: `${Math.min((grandTotal / 20) * 100, 100)}%`, background: "#FFFFFF", borderRadius: 3, transition: "width 0.4s ease" }} />
              </div>
            </div>
            <div style={{ textAlign: "right", flexShrink: 0 }}>
              <div style={{ fontSize: "0.95rem", fontWeight: 800, color: "#FFFFFF", fontFamily: T.font, letterSpacing: "-0.02em", lineHeight: 1 }}>
                {isStatic ? "Up to 20% available" : `${grandTotal}% of 20% used`}
              </div>
              {!isStatic && (remaining < 0.05
                ? <div style={{ fontSize: "0.63rem", color: "rgba(255,255,255,0.7)", fontFamily: T.font, marginTop: 4, fontWeight: 700 }}>Overall maximum reached</div>
                : <div style={{ fontSize: "0.63rem", color: "rgba(255,255,255,0.6)", fontFamily: T.font, marginTop: 4 }}>{Math.floor(remaining)}% remaining</div>
              )}
              {isStatic && <div style={{ fontSize: "0.63rem", color: "rgba(255,255,255,0.5)", fontFamily: T.font, marginTop: 4 }}>across both plans combined</div>}
            </div>
          </div>
        );
      })()}

    </div>
  );
}

// ── End LiveMatrix ────────────────────────────────────────────────────────────


export default function App() {
  // Plan Year Switch: "current" = this year's limits and remaining paychecks,
  // "next" = next year's limits with every paycheck still ahead
  const [planMode, setPlanMode] = useState("current");
  const isNextYear = SHOW_NEXT_YEAR_SWITCH && planMode === "next";
  const Y = isNextYear ? YEAR_SETTINGS.next : YEAR_SETTINGS.current;
  const ficaThresholdDisplay = fc(Y.ficaThreshold);

  const { periodsLeft, periodsTotal, nextPayday, cutoffDate, cutoffPassed, firstEligiblePayday, firstEligibleCutoff, firstEligiblePaydayStr } = computeTDIPeriods(Y.paydays);

  const [baseSalary, setBaseSalary] = useState("");
  const [age, setAge]               = useState("");

  const [r401kPre,  setR401kPre]   = useState("");
  const [r401kRoth, setR401kRoth]  = useState("");
  const [rEsopPre,  setREsopPre]   = useState("");
  const [rEsopRoth, setREsopRoth]  = useState("");
  const [rSsepPre,  setRSsepPre]   = useState("");
  const [rSsepEsop, setRSsepEsop]  = useState("");

  const [ytd401kPre,  setYtd401kPre]  = useState("");
  const [ytd401kRoth, setYtd401kRoth] = useState("");
  const [ytdEsopPre,  setYtdEsopPre]  = useState("");
  const [ytdEsopRoth, setYtdEsopRoth] = useState("");
  const [ytdSsepPre,  setYtdSsepPre]  = useState("");
  const [ytdSsepEsop, setYtdSsepEsop] = useState("");
  const [show401k, setShow401k]       = useState(false);
  const [showEsop, setShowEsop]       = useState(false);
  const [showSsep, setShowSsep]       = useState(false);

  const [fica, setFica]                   = useState(null);

  const [result, setResult]               = useState(null);
  const [calcCount, setCalcCount]         = useState(0);
  const [errors, setErrors]               = useState({ base: "", age: "", fica: "" });
  const [isCalculating, setIsCalculating] = useState(false);
  const [calculated, setCalculated]       = useState(false);
  const [isDirty, setIsDirty]             = useState(false);
  const [isMobile, setIsMobile]           = useState(false);
  const [showQualDetail, setShowQualDetail]   = useState(false);
  const [showSsepDetail, setShowSsepDetail]   = useState(false);
  const [showTotalSummary, setShowTotalSummary] = useState(false);
  const [showLimitsGuide, setShowLimitsGuide] = useState(false);
  const [showExample, setShowExample] = useState(false);
  const [exampleInChart, setExampleInChart] = useState(false);
  const [showMatrix, setShowMatrix] = useState(true);

  const baseRef    = useRef(null);
  const ageRef     = useRef(null);
  const resultsRef = useRef(null);
  const ytd401kPreRef  = useRef(null);
  const ytd401kRothRef = useRef(null);
  const ytdEsopPreRef  = useRef(null);
  const ytdEsopRothRef = useRef(null);
  const r401kPreRef  = useRef(null);
  const r401kRothRef = useRef(null);
  const rEsopPreRef  = useRef(null);
  const rEsopRothRef = useRef(null);
  const rSsepPreRef  = useRef(null);
  const rSsepEsopRef = useRef(null);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 1024);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  useEffect(() => {
    function onKey(e) { if (e.key === "Enter" && !e.shiftKey) calculate(); }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function markDirty() { if (calculated) setIsDirty(true); }

  function changePlanMode(mode) {
    if (mode === planMode) return;
    setPlanMode(mode);
    // The FICA question asks about a different year in each mode, so it must be answered again
    setFica(null);
    setErrors((e) => ({ ...e, fica: "" }));
    markDirty();
  }

  // ── FICA question visibility ──────────────────────────────────────────────
  const parsedAge  = parseInt(age) || 0;
  const parsedBase = parse(baseSalary);
  const catchUpAge = parsedAge >= 50;
  const ficaVisible = catchUpAge && parsedBase >= Y.ficaThreshold;

  // Reset fica if it no longer applies
  useEffect(() => {
    if (!ficaVisible && fica !== null) {
      setFica(null);
      setErrors((e) => ({ ...e, fica: "" }));
    }
  }, [ficaVisible, fica]);

  // ── Live budget values ────────────────────────────────────────────────────
  const p401kPre  = parsePct(r401kPre);
  const pEsopPre  = parsePct(rEsopPre);
  const pSsepPre  = parsePct(rSsepPre);
  const pSsepEsop = parsePct(rSsepEsop);


  const p401kRoth = parsePct(r401kRoth);
  const pEsopRoth = parsePct(rEsopRoth);

  const used401k    = p401kPre + p401kRoth;
  const usedEsop    = pEsopPre + pEsopRoth;
  const usedQual    = used401k + usedEsop;
  const usedSsep    = pSsepPre + pSsepEsop;
  const usedTotal   = usedQual + usedSsep;
  // Column totals — shared across both plans
  const usedNonEsop = p401kPre + p401kRoth + pSsepPre;   // Non-ESOP column
  const usedEsopCol = pEsopPre + pEsopRoth + pSsepEsop;  // ESOP column

  // Lock conditions — each field checks every ceiling that applies to it
  const lock401kPre  = (used401k >= MAX_401K_PCT) || (usedNonEsop >= MAX_401K_PCT) || (usedTotal >= MAX_TOTAL_PCT);
  const lock401kRoth = (used401k >= MAX_401K_PCT) || (usedNonEsop >= MAX_401K_PCT) || (usedTotal >= MAX_TOTAL_PCT);
  const lockEsopPre  = (usedEsop >= MAX_ESOP_PCT) || (usedEsopCol >= MAX_ESOP_PCT) || (usedTotal >= MAX_TOTAL_PCT);
  const lockEsopRoth = (usedEsop >= MAX_ESOP_PCT) || (usedEsopCol >= MAX_ESOP_PCT) || (usedTotal >= MAX_TOTAL_PCT);
  const lockSsepPre  = (pSsepPre  >= MAX_SSEP_PCT) || (usedNonEsop >= MAX_401K_PCT)   || (usedTotal >= MAX_TOTAL_PCT);
  const lockSsepEsop = (pSsepEsop >= MAX_SSEP_PCT) || (usedEsopCol >= MAX_ESOP_PCT)   || (usedTotal >= MAX_TOTAL_PCT);

  // ── Live dollar preview ─────────────────────────────────────────────────

  // YTD parsed amounts (next-year planning assumes nothing contributed yet;
  // entries are kept so switching back to this year restores them)
  const ytd401kPreAmt  = isNextYear ? 0 : parse(ytd401kPre);
  const ytd401kRothAmt = isNextYear ? 0 : parse(ytd401kRoth);
  const ytdEsopPreAmt  = isNextYear ? 0 : parse(ytdEsopPre);
  const ytdEsopRothAmt = isNextYear ? 0 : parse(ytdEsopRoth);
  const ytdSsepPreAmtLive  = isNextYear ? 0 : parse(ytdSsepPre);
  const ytdSsepEsopAmtLive = isNextYear ? 0 : parse(ytdSsepEsop);
  const ytdQualTotal   = ytd401kPreAmt + ytd401kRothAmt + ytdEsopPreAmt + ytdEsopRothAmt;

  function handleRateChange(setter, fieldUsed, bucketChecks, newVal, ref) {
    const raw = newVal === "" ? 0 : parsePct(newVal);
    // Check every limit that applies to this field (its own row, the shared
    // column it belongs to, and the overall plan max), and find whichever one
    // leaves the LEAST room. Checking only the first limit reached and stopping
    // there can miss a stricter limit further down the list.
    let strictestAllowed = Infinity;
    for (const [bucketUsed, bucketMax] of bucketChecks) {
      const otherContrib = bucketUsed - fieldUsed;
      const allowedForThisBucket = Math.max(bucketMax - otherContrib, 0);
      if (allowedForThisBucket < strictestAllowed) strictestAllowed = allowedForThisBucket;
    }
    if (raw > strictestAllowed) {
      // Round up to next whole integer so the plan system can accept the value
      const rounded = strictestAllowed === 0 ? 0 : Math.ceil(strictestAllowed);
      const corrected = rounded === 0 ? "" : String(rounded);
      setter(corrected);
      // Force the visible box itself to match the corrected number right now.
      // Without this, re-entering an already-corrected field with a number that
      // corrects back down to that same value leaves the just-typed (wrong)
      // number sitting on screen, since nothing about the stored value changed.
      if (ref && ref.current) ref.current.value = corrected;
      return;
    }
    setter(newVal);
    markDirty();
  }

  // ── FICA pre-tax sub-cap ─────────────────────────────────────────────────
  // When FICA is Yes and catch-up applies, combined qualified pre-tax dollars
  // (401k pre-tax + ESOP pre-tax) cannot exceed the standard $24,500 limit.
  // Catch-up dollars above $24,500 must be Roth. No restriction when FICA is No.

  function handlePreTaxWithFicaCap(setter, fieldUsed, bucketChecks, newVal, ref) {
    handleRateChange(setter, fieldUsed, bucketChecks, newVal, ref);
  }

  // ── Calculate ─────────────────────────────────────────────────────────────
  function calculate() {
    const errs = { base: "", age: "", fica: "", ytd401kPre: "", ytd401kRoth: "", ytdEsopPre: "", ytdEsopRoth: "" };
    let bad = false;
    const base = parse(baseSalary);
    const a    = parseInt(age);

    if (!base || base <= 0) { errs.base = "Enter your base compensation."; bad = true; }
    if (base > 0 && base < 10000) { errs.base = "This looks low — did you mean to enter an hourly rate?"; bad = true; }
    if (!a || a < 18 || a > 100) { errs.age = "Enter a valid age (18–100)."; bad = true; }
    if (ficaVisible && fica === null) { errs.fica = "Please select one."; bad = true; }
    if (ytd401kPreAmt < 0)  { errs.ytd401kPre  = "Cannot be negative."; bad = true; }
    if (ytd401kRothAmt < 0) { errs.ytd401kRoth = "Cannot be negative."; bad = true; }
    if (ytdEsopPreAmt < 0)  { errs.ytdEsopPre  = "Cannot be negative."; bad = true; }
    if (ytdEsopRothAmt < 0) { errs.ytdEsopRoth = "Cannot be negative."; bad = true; }

    setErrors(errs);
    setCalculated(true);
    setIsDirty(false);

    if (bad) {
      setResult(null);
      setTimeout(() => {
        if (errs.base)       { baseRef.current?.focus(); return; }
        if (errs.age)        { ageRef.current?.focus(); return; }
        if (errs.ytd401kPre) { ytd401kPreRef.current?.focus(); return; }
        if (errs.ytd401kRoth){ ytd401kRothRef.current?.focus(); return; }
        if (errs.ytdEsopPre) { ytdEsopPreRef.current?.focus(); return; }
        if (errs.ytdEsopRoth){ ytdEsopRothRef.current?.focus(); return; }
      }, 50);
      return;
    }

    setResult(null);
    setIsCalculating(true);

    setTimeout(() => {
      setIsCalculating(false);

      const totalComp     = base;
      const catchUp       = catchUpFor(a, Y);
      const is6063        = a >= 60 && a <= 63;
      const electiveLimit = Y.limit402g + catchUp;

      // When FICA requires Roth catch-up the 401(k) percentage cap is raised to
      // accommodate both the base limit and catch-up portion — the IRS dollar limit
      // governs what actually counts, not the plan percentage guardrail.
      const ficaRothRequired = catchUp > 0 && fica === true;
      // Under FICA, pre-tax and Roth catch-up are independent buckets with separate ceilings.
      // Pre-tax cap: Y.limit402g only. Roth catch-up cap: catchUp only.
      // Without FICA, both share the combined electiveLimit under the plan % cap.
      const effective401kPreCap = ficaRothRequired
        ? Math.ceil((Y.limit402g / totalComp) * 100)
        : MAX_401K_PCT;
      const effective401kRothCap = ficaRothRequired
        ? Math.ceil((catchUp / totalComp) * 100)
        : MAX_401K_PCT;
      const effectiveEsopPreCap = ficaRothRequired
        ? Math.ceil((Y.limit402g / totalComp) * 100)
        : MAX_ESOP_PCT;
      const effectiveEsopRothCap = ficaRothRequired
        ? Math.ceil((catchUp / totalComp) * 100)
        : MAX_ESOP_PCT;

      const el401kPre  = Math.min(p401kPre,  effective401kPreCap);
      const el401kRoth = ficaRothRequired
        ? Math.min(p401kRoth, effective401kRothCap)
        : Math.min(p401kRoth, Math.max(MAX_401K_PCT - el401kPre, 0));
      const elEsopPre  = Math.min(pEsopPre,  effectiveEsopPreCap);
      const elEsopRoth = ficaRothRequired
        ? Math.min(pEsopRoth, effectiveEsopRothCap)
        : Math.min(pEsopRoth, Math.max(MAX_ESOP_PCT - elEsopPre, 0));
      const el401kCombined = el401kPre + el401kRoth;
      const elEsopCombined = elEsopPre + elEsopRoth;
      const elQualTotal    = el401kCombined + elEsopCombined;

      // Display percentages — what the user entered, capped only by plan % rules (not IRS dollar ceiling)
      const disp401kPre  = Math.min(p401kPre,  MAX_401K_PCT);
      const disp401kRoth = Math.min(p401kRoth, Math.max(MAX_401K_PCT - disp401kPre, 0));
      const dispEsopPre  = Math.min(pEsopPre,  MAX_ESOP_PCT);
      const dispEsopRoth = Math.min(pEsopRoth, Math.max(MAX_ESOP_PCT - dispEsopPre, 0));

      // SSEP elections are capped by the SSEP row AND the column limits
      // Non-ESOP column: 401k pre + 401k roth + SSEP pre cannot exceed 10%
      const nonEsopUsedByQual = el401kPre + el401kRoth;
      const nonEsopColRoomForSsep = Math.max(MAX_401K_PCT - nonEsopUsedByQual, 0);
      // ESOP column: ESOP pre + ESOP roth + SSEP ESOP cannot exceed 10%
      const esopUsedByQual = elEsopPre + elEsopRoth;
      const esopColRoomForSsep = Math.max(MAX_ESOP_PCT - esopUsedByQual, 0);

      const elSsepPre  = Math.min(pSsepPre,  MAX_SSEP_PCT, nonEsopColRoomForSsep);
      const elSsepEsop = Math.min(pSsepEsop, MAX_SSEP_PCT, esopColRoomForSsep);
      const elSsepTotal    = elSsepPre + elSsepEsop;
      const elGrandTotal   = elQualTotal + elSsepTotal;
      // Display grand total uses plan-%-capped display rates (not dollar-ceiling-clipped values)
      // so the 20% bar reflects what the user elected, not the IRS dollar conversion artifact
      const dispQualTotal   = disp401kPre + disp401kRoth + dispEsopPre + dispEsopRoth;
      const dispGrandTotal  = dispQualTotal + elSsepTotal;
      const dispOverallRemaining = Math.max(MAX_TOTAL_PCT - dispGrandTotal, 0);

      const d401kPre      = totalComp * (el401kPre  / 100);
      const d401kRoth     = totalComp * (el401kRoth / 100);
      const dEsopPre      = totalComp * (elEsopPre  / 100);
      const dEsopRoth     = totalComp * (elEsopRoth / 100);
      const dQualRaw      = d401kPre + d401kRoth + dEsopPre + dEsopRoth;
      // Remaining room under 402(g) after YTD already contributed
      const effectiveQualLimit = Math.max(electiveLimit - ytdQualTotal, 0);
      const dQualEmployee = Math.min(dQualRaw, effectiveQualLimit);

      // Per-paycheck dollar amounts — based on raw plan-percentage-capped rates only.
      // The dollar ceiling governs when deductions stop, not how much comes out per check.
      // For FICA scenario: pre-tax per-paycheck uses the display rate (capped at 10% plan max),
      // not the FICA dollar-ceiling-derived rate, so the per-check figure is accurate.
      const ppCheck401kPre  = totalComp * (disp401kPre  / 100) / Y.paydays.length;
      const ppCheck401kRoth = totalComp * (disp401kRoth / 100) / Y.paydays.length;
      const ppCheckEsopPre  = totalComp * (dispEsopPre  / 100) / Y.paydays.length;
      const ppCheckEsopRoth = totalComp * (dispEsopRoth / 100) / Y.paydays.length;

      // When FICA requires Roth catch-up, pre-tax is hard-capped at Y.limit402g
      let d401kPreFinal, d401kRothFinal, dEsopPreFinal, dEsopRothFinal;
      if (ficaRothRequired && dQualRaw > effectiveQualLimit) {
        const preTaxCap = Math.max(Y.limit402g - (ytdQualTotal - ytd401kRothAmt - ytdEsopRothAmt), 0);
        const preTaxRaw = d401kPre + dEsopPre;
        const preTaxActual = Math.min(preTaxRaw, preTaxCap);
        const preTaxScale = preTaxRaw > 0 ? preTaxActual / preTaxRaw : 1;
        d401kPreFinal  = d401kPre  * preTaxScale;
        dEsopPreFinal  = dEsopPre  * preTaxScale;
        const rothActual = dQualEmployee - preTaxActual;
        const rothRaw  = d401kRoth + dEsopRoth;
        const rothScale = rothRaw > 0 ? rothActual / rothRaw : 1;
        d401kRothFinal = d401kRoth * rothScale;
        dEsopRothFinal = dEsopRoth * rothScale;
      } else {
        const qualScale = dQualRaw > 0 ? dQualEmployee / dQualRaw : 1;
        d401kPreFinal  = d401kPre  * qualScale;
        d401kRothFinal = d401kRoth * qualScale;
        dEsopPreFinal  = dEsopPre  * qualScale;
        dEsopRothFinal = dEsopRoth * qualScale;
      }
      const dSsepPre      = totalComp * (elSsepPre  / 100);
      const dSsepEsop     = totalComp * (elSsepEsop / 100);
      const dSsepTotal    = dSsepPre + dSsepEsop;
      const dEmployeeTotal = dQualEmployee + dSsepTotal;

      // SSEP YTD — informational only
      const ytdSsepPreAmt  = ytdSsepPreAmtLive;
      const ytdSsepEsopAmt = ytdSsepEsopAmtLive;
      const ytdSsepTotal   = ytdSsepPreAmt + ytdSsepEsopAmt;

      const electiveEmployee = dQualEmployee;
      const electiveOver402g = Math.max(electiveEmployee + ytdQualTotal - electiveLimit, 0);

      // ── Availability calculations for stat cards ─────────────────────────
      const overallRemaining = Math.max(MAX_TOTAL_PCT - elGrandTotal, 0);

      // Column totals derived from elected values
      const elNonEsopCol = el401kPre + el401kRoth + elSsepPre;
      const elEsopCol    = elEsopPre + elEsopRoth + elSsepEsop;
      const nonEsopColRemaining = Math.max(MAX_401K_PCT - elNonEsopCol, 0);
      const esopColRemaining    = Math.max(MAX_ESOP_PCT - elEsopCol, 0);

      // 401(k)/ESOP plan row remaining — plan % rules only, not IRS dollar ceiling
      const qualRowRemaining = Math.max(MAX_TOTAL_PCT     - elQualTotal, 0);
      // 401(k) sub-cap remaining
      const qual401kSubRemaining = Math.max(MAX_401K_PCT - el401kCombined, 0);
      // ESOP sub-cap remaining
      const qualEsopSubRemaining = Math.max(MAX_ESOP_PCT - elEsopCombined, 0);

      // Each of the four qualified buckets: min of (plan row, sub-cap, column, overall)
      const avail401kPre  = Math.min(qualRowRemaining, qual401kSubRemaining, nonEsopColRemaining, overallRemaining);
      const avail401kRoth = Math.min(qualRowRemaining, qual401kSubRemaining, nonEsopColRemaining, overallRemaining);
      const availEsopPre  = Math.min(qualRowRemaining, qualEsopSubRemaining, esopColRemaining, overallRemaining);
      const availEsopRoth = Math.min(qualRowRemaining, qualEsopSubRemaining, esopColRemaining, overallRemaining);

      // SSEP: each bucket is the min of (SSEP row remaining, column remaining, overall remaining)
      const ssepRowRemaining = Math.max(MAX_SSEP_PCT - elSsepTotal, 0);
      const availSsepPre  = Math.min(ssepRowRemaining, nonEsopColRemaining, overallRemaining);
      const availSsepEsop = Math.min(ssepRowRemaining, esopColRemaining, overallRemaining);

      // Overall
      const availOverall = overallRemaining;

      // ── FICA / Roth catch-up note ────────────────────────────────────────
      const catchUpInPlay     = ficaRothRequired; // show whenever restriction applies, regardless of elected amounts

      // ── On-track projections ─────────────────────────────────────────────
      const ppCheckSsepPre  = dSsepPre  / Y.paydays.length;
      const ppCheckSsepEsop = dSsepEsop / Y.paydays.length;

      // Project each bucket forward over remaining paychecks, then cap at its
      // independent ceiling. FICA-constrained pre-tax caps at Y.limit402g minus
      // pre-tax YTD only. Roth catch-up caps at catchUp minus Roth YTD only.
      // Non-FICA-constrained pre-tax uses the full electiveLimit minus all qual YTD.
      const ytdPreTaxQual = ytd401kPreAmt + ytdEsopPreAmt;
      const ytdRothQual   = ytd401kRothAmt + ytdEsopRothAmt;

      let onTrack401kPre, onTrack401kRoth, onTrackEsopPre, onTrackEsopRoth;

      if (ficaRothRequired) {
        // Pre-tax bucket: capped independently at Y.limit402g
        const preTaxRoomLeft = Math.max(Y.limit402g - ytdPreTaxQual, 0);
        const preTaxProjected = ppCheck401kPre * periodsLeft + ppCheckEsopPre * periodsLeft;
        const preTaxScale = preTaxProjected > preTaxRoomLeft && preTaxProjected > 0
          ? preTaxRoomLeft / preTaxProjected : 1;
        onTrack401kPre  = ytd401kPreAmt  + Math.min(ppCheck401kPre  * periodsLeft, ppCheck401kPre  * periodsLeft * preTaxScale);
        onTrackEsopPre  = ytdEsopPreAmt  + Math.min(ppCheckEsopPre  * periodsLeft, ppCheckEsopPre  * periodsLeft * preTaxScale);

        // Roth catch-up bucket: capped independently at catchUp
        const rothRoomLeft = Math.max(catchUp - ytdRothQual, 0);
        onTrack401kRoth = ytd401kRothAmt + Math.min(ppCheck401kRoth * periodsLeft, rothRoomLeft);
        onTrackEsopRoth = ytdEsopRothAmt + Math.min(ppCheckEsopRoth * periodsLeft, Math.max(rothRoomLeft - Math.min(ppCheck401kRoth * periodsLeft, rothRoomLeft), 0));
      } else {
        // Single combined pre-tax pool (no FICA restriction): cap at full electiveLimit
        const qualRoomLeft = Math.max(electiveLimit - ytdQualTotal, 0);
        const qualProjected = (ppCheck401kPre + ppCheck401kRoth + ppCheckEsopPre + ppCheckEsopRoth) * periodsLeft;
        const qualScale = qualProjected > qualRoomLeft && qualProjected > 0
          ? qualRoomLeft / qualProjected : 1;
        onTrack401kPre  = ytd401kPreAmt  + Math.min(ppCheck401kPre  * periodsLeft, ppCheck401kPre  * periodsLeft * qualScale);
        onTrack401kRoth = ytd401kRothAmt + Math.min(ppCheck401kRoth * periodsLeft, ppCheck401kRoth * periodsLeft * qualScale);
        onTrackEsopPre  = ytdEsopPreAmt  + Math.min(ppCheckEsopPre  * periodsLeft, ppCheckEsopPre  * periodsLeft * qualScale);
        onTrackEsopRoth = ytdEsopRothAmt + Math.min(ppCheckEsopRoth * periodsLeft, ppCheckEsopRoth * periodsLeft * qualScale);
      }

      // SSEP has no IRS dollar ceiling — project straight forward
      const onTrackSsepPre  = ytdSsepPreAmt  + ppCheckSsepPre  * periodsLeft;
      const onTrackSsepEsop = ytdSsepEsopAmt + ppCheckSsepEsop * periodsLeft;

      const onTrackQualTotal = onTrack401kPre + onTrack401kRoth + onTrackEsopPre + onTrackEsopRoth;
      const onTrackSsepTotal = onTrackSsepPre + onTrackSsepEsop;

      // Below maximum by — how much of the IRS limit won't be used at current rates
      const unusedQual = Math.max(electiveLimit - onTrackQualTotal, 0);

      // ── Paycheck countdown to limit ───────────────────────────────────────
      // How many paychecks until the qual plan limit is reached at the current rate.
      // Uses Math.ceil so the partial final paycheck is counted (user reaches the
      // limit on or before that check). Only computed when a qual rate is elected.
      const ppCheckQualRaw = ppCheck401kPre + ppCheck401kRoth + ppCheckEsopPre + ppCheckEsopRoth;
      let paychecksToLimit = null;
      let limitReachedPayday = null;
      let rothLimitReachedPayday = null;
      if (ppCheckQualRaw > 0 && periodsLeft > 0) {
        const roomRemaining = Math.max(electiveLimit - ytdQualTotal, 0);
        const checksNeeded = Math.ceil(roomRemaining / ppCheckQualRaw);
        paychecksToLimit = Math.min(checksNeeded, periodsLeft);
        // Find the actual payday N checks forward from the first eligible paycheck
        if (firstEligiblePaydayStr) {
          const startIdx = Y.paydays.indexOf(firstEligiblePaydayStr);
          if (startIdx >= 0) {
            const targetIdx = startIdx + paychecksToLimit - 1;
            if (targetIdx < Y.paydays.length) {
              limitReachedPayday = new Date(`${Y.paydays[targetIdx]}T12:00:00Z`);
            }
            // Roth catch-up limit date — computed independently from Roth room and Roth per-paycheck
            if (ficaRothRequired) {
              const ppRoth = ppCheck401kRoth + ppCheckEsopRoth;
              if (ppRoth > 0) {
                const rothRoom = Math.max(catchUp - ytdRothQual, 0);
                const rothChecksNeeded = Math.min(Math.ceil(rothRoom / ppRoth), periodsLeft);
                const rothTargetIdx = startIdx + rothChecksNeeded - 1;
                if (rothTargetIdx < Y.paydays.length) {
                  rothLimitReachedPayday = new Date(`${Y.paydays[rothTargetIdx]}T12:00:00Z`);
                }
              }
            }
          }
        }
      }

      // FICA-split figures — only meaningful when ficaRothRequired
      const preTaxRoomLeft  = Math.max(Y.limit402g - ytdPreTaxQual, 0);
      const rothRoomLeft    = Math.max(catchUp - ytdRothQual, 0);
      const onTrackPreTax   = (onTrack401kPre  - ytd401kPreAmt)  + (onTrackEsopPre  - ytdEsopPreAmt);
      const onTrackRoth     = (onTrack401kRoth - ytd401kRothAmt) + (onTrackEsopRoth - ytdEsopRothAmt);
      const unusedPreTax    = Math.max(preTaxRoomLeft  - onTrackPreTax,  0);
      const unusedRoth      = Math.max(rothRoomLeft    - onTrackRoth,    0);

      // Effective display percentages — derived from final dollars, not raw input
      // These keep plan card % consistent with dollar amounts after FICA scaling
      const eff401kPre  = totalComp > 0 ? Math.round(d401kPreFinal  / totalComp * 100) : 0;
      const eff401kRoth = totalComp > 0 ? Math.round(d401kRothFinal / totalComp * 100) : 0;
      const effEsopPre  = totalComp > 0 ? Math.round(dEsopPreFinal  / totalComp * 100) : 0;
      const effEsopRoth = totalComp > 0 ? Math.round(dEsopRothFinal / totalComp * 100) : 0;

      setResult({
        base, totalComp, age: a, catchUp, is6063, electiveLimit,
        el401kPre, el401kRoth, elEsopPre, elEsopRoth,
        disp401kPre, disp401kRoth, dispEsopPre, dispEsopRoth,
        eff401kPre, eff401kRoth, effEsopPre, effEsopRoth,
        el401kCombined, elEsopCombined, elQualTotal,
        elSsepPre, elSsepEsop, elSsepTotal, elGrandTotal, dispGrandTotal, dispOverallRemaining,
        d401kPre: d401kPreFinal, d401kRoth: d401kRothFinal,
        dEsopPre: dEsopPreFinal, dEsopRoth: dEsopRothFinal,
        dQualEmployee, dSsepPre, dSsepEsop, dSsepTotal, dEmployeeTotal,
        electiveEmployee, electiveOver402g,
        // YTD values passed through for results display
        ytd401kPre: ytd401kPreAmt, ytd401kRoth: ytd401kRothAmt,
        ytdEsopPre: ytdEsopPreAmt, ytdEsopRoth: ytdEsopRothAmt,
        ytdQualTotal, ytdSsepPre: ytdSsepPreAmt, ytdSsepEsop: ytdSsepEsopAmt, ytdSsepTotal,
        effectiveQualLimit,
        hasQualContribs: dQualEmployee > 0,
        hasSsepContribs: dSsepTotal > 0,
        fica,
        catchUpInPlay,
        // On-track projections (YTD + remaining paychecks at current rate, capped per bucket)
        onTrack401kPre, onTrack401kRoth, onTrackEsopPre, onTrackEsopRoth,
        onTrackSsepPre, onTrackSsepEsop, onTrackQualTotal, onTrackSsepTotal,
        unusedQual,
        paychecksToLimit, limitReachedPayday, rothLimitReachedPayday,
        ficaRothRequired,
        ytdPreTaxQual, ytdRothQual,
        preTaxRoomLeft, rothRoomLeft,
        unusedPreTax, unusedRoth,
        ppCheck401kPre, ppCheck401kRoth, ppCheckEsopPre, ppCheckEsopRoth,
        ppCheckSsepPre, ppCheckSsepEsop,
        ppCheckQualTotal: ppCheck401kPre + ppCheck401kRoth + ppCheckEsopPre + ppCheckEsopRoth,
        ppCheckSsepTotal: ppCheckSsepPre + ppCheckSsepEsop,
        // Availability for stat cards
        avail401kPre, avail401kRoth, availEsopPre, availEsopRoth,
        availSsepPre, availSsepEsop, availOverall,
      });
      setCalcCount(n => n + 1);

      if (isMobile && resultsRef.current) {
        setTimeout(() => resultsRef.current.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
      }
    }, 650);
  }

  function clearAll() {
    setBaseSalary(""); setAge("");
    setFica(null);
    setR401kPre(""); setR401kRoth(""); setREsopPre(""); setREsopRoth("");
    setRSsepPre(""); setRSsepEsop("");
    setYtd401kPre(""); setYtd401kRoth(""); setYtdEsopPre(""); setYtdEsopRoth("");
    setYtdSsepPre(""); setYtdSsepEsop("");
    setResult(null); setErrors({ base: "", age: "", fica: "", ytd401kPre: "", ytd401kRoth: "", ytdEsopPre: "", ytdEsopRoth: "" });
    setCalculated(false); setIsDirty(false); setIsCalculating(false);
    setShowQualDetail(false); setShowSsepDetail(false);
    setShowTotalSummary(false);
    setShowLimitsGuide(false);
    setShow401k(false); setShowEsop(false); setShowSsep(false);
    setShowMatrix(true);
  }


  const has401kData  = p401kPre > 0 || p401kRoth > 0 || ytd401kPreAmt > 0 || ytd401kRothAmt > 0;
  const hasEsopData  = pEsopPre > 0 || pEsopRoth > 0 || ytdEsopPreAmt > 0 || ytdEsopRothAmt > 0;
  const hasSsepData  = pSsepPre > 0 || pSsepEsop > 0 || ytdSsepPreAmtLive > 0 || ytdSsepEsopAmtLive > 0;

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: T.bg, fontFamily: T.font, overflow: "auto", position: "relative" }}>
      <link href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
      <style>{`
        input::-webkit-inner-spin-button,input::-webkit-outer-spin-button{-webkit-appearance:none;margin:0;}
        input[type=number]{-moz-appearance:textfield;appearance:textfield;}
        @media(max-width:1023px){.mobile-stack{grid-template-columns:1fr!important}}
      `}</style>

      {/* Subtle noise */}
      <div style={{ position: "fixed", inset: 0, opacity: 0.02, pointerEvents: "none", zIndex: 0, backgroundImage: "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 512 512' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.75' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")" }} />

      {/* Header */}
      <div style={{ position: "relative", zIndex: 1, flexShrink: 0, padding: "10px 20px 8px", borderBottom: `1px solid ${isNextYear ? T.navy : T.border}`, background: isNextYear ? T.surface : T.navy,
        // Next year: navy outline on all four sides (2px), drawn inside so the header height never changes
        boxShadow: isNextYear ? `inset 2px 2px 0 ${T.navy}, inset -2px -1px 0 ${T.navy}` : "none", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, transition: "background 0.2s" }}>
        <h1 style={{ margin: 0, fontSize: isMobile ? "1rem" : "1.1rem", fontWeight: 800, color: isNextYear ? T.navy : "#FFFFFF", letterSpacing: "-0.02em", transition: "color 0.2s" }}>
          TDIndustries Contribution Assistant
        </h1>
        {isNextYear && (
          <span style={{ fontSize: "0.72rem", fontWeight: 700, color: "#FFFFFF", background: T.navy, borderRadius: 999, padding: "3px 10px", fontFamily: T.font, whiteSpace: "nowrap" }}>
            Planning for {Y.planYear}
          </span>
        )}
      </div>

      {/* ── How the Limits Work — collapsible guide ── */}
      <div style={{ position: "relative", zIndex: 1, padding: "8px 16px 0", maxWidth: 1200, width: "100%", margin: "0 auto", boxSizing: "border-box" }}>
        <button
          type="button"
          onClick={() => setShowLimitsGuide(v => !v)}
          aria-expanded={showLimitsGuide}
          aria-label="How the Contribution Limits Work"
          style={{
            width: "100%", padding: "10px 14px",
            display: "flex", alignItems: "center", justifyContent: "space-between",
            background: T.surface,
            border: `1px solid ${T.border}`,
            borderRadius: showLimitsGuide ? `${T.radius} ${T.radius} 0 0` : T.radius,
            cursor: "pointer", fontFamily: T.font, outline: "none",
            transition: "all 0.15s",
            boxShadow: showLimitsGuide ? "none" : T.shadow,
          }}
          onMouseEnter={(e) => { e.currentTarget.style.background = T.surfaceAlt; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = T.surface; }}
        >
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <rect x="1" y="4" width="4" height="8" rx="1" fill={T.navyBorder} />
              <rect x="6" y="4" width="4" height="8" rx="1" fill={T.borderStrong} />
              <rect x="11" y="4" width="4" height="8" rx="1" fill={T.navy} />
            </svg>
            <span style={{ fontSize: "0.82rem", fontWeight: 700, color: T.navy, letterSpacing: "-0.01em" }}>
              How the Contribution Limits Work
            </span>
          </span>
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none"
            style={{ flexShrink: 0, transform: showLimitsGuide ? "rotate(180deg)" : "none", transition: "transform 0.2s" }}>
            <path d="M2 4l4 4 4-4" stroke={T.textSub} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>

        {showLimitsGuide && (
          <div style={{
            background: T.surface,
            border: `1px solid ${T.border}`,
            borderTop: "none",
            borderRadius: `0 0 ${T.radiusLg} ${T.radiusLg}`,
            padding: isMobile ? "16px 14px 20px" : "20px 24px 24px",
            boxShadow: T.shadowMd,
          }}>

            {/* Title */}
            <div style={{ textAlign: "center", marginBottom: 16 }}>
              <div style={{ fontSize: isMobile ? "0.95rem" : "1.05rem", fontWeight: 800, color: T.navy, fontFamily: T.font, letterSpacing: "-0.02em" }}>
                Maximum Contribution Rates: Highly Compensated Employees
              </div>
              <div style={{ fontSize: "0.72rem", color: T.textMuted, fontFamily: T.font, marginTop: 4 }}>
                Read by row for plan limits, by column for category limits, then confirm the overall total.
              </div>
            </div>

            {/* Matrix — shares the same component as the live chart */}
            <LiveMatrix staticMode={!exampleInChart} exampleMode={exampleInChart} isMobile={isMobile} result={null} calcCount={0} />

            {/* Collapsible example */}
            <div style={{ margin: "20px 8px 0" }}>
              <button
                type="button"
                onClick={() => setShowExample(v => !v)}
                style={{
                  width: "100%", padding: "10px 14px",
                  display: "flex", alignItems: "center", justifyContent: "space-between",
                  background: T.surfaceAlt,
                  border: `1px solid ${T.border}`,
                  borderRadius: showExample ? `${T.radius} ${T.radius} 0 0` : T.radius,
                  cursor: "pointer", fontFamily: T.font, outline: "none",
                  transition: "all 0.15s",
                }}
                onMouseEnter={(e) => { e.currentTarget.style.background = T.border; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = T.surfaceAlt; }}
              >
                <span style={{ fontSize: "0.78rem", fontWeight: 700, color: T.textSub, fontFamily: T.font }}>
                  See an Example
                </span>
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none"
                  style={{ flexShrink: 0, transform: showExample ? "rotate(180deg)" : "none", transition: "transform 0.15s" }}>
                  <path d="M2 4l4 4 4-4" stroke={T.textSub} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>

              {showExample && (
                <div style={{ background: "#F9FAFB", border: `1px solid ${T.border}`, borderTop: "none", borderRadius: `0 0 ${T.radius} ${T.radius}`, padding: "14px 16px" }}>

                  {/* Scenario */}
                  <div style={{ fontSize: "0.74rem", color: T.textSub, fontFamily: T.font, lineHeight: 1.65, marginBottom: 14 }}>
                    In this example, an employee elects <strong style={{ color: T.text }}>10% to 401(k) Pre-tax</strong>, <strong style={{ color: T.text }}>5% to ESOP Pre-tax</strong>, and <strong style={{ color: T.text }}>5% to SSEP ESOP</strong>. Each limit is then checked independently.
                  </div>

                  {/* Check rows */}
                  <div style={{ display: "flex", flexDirection: "column" }}>
                    {[
                      { label: "401(k)/ESOP Plan row", used: 15, limit: 20, detail: "401(k) Pre-tax (10%) + ESOP Pre-tax (5%)", pass: true },
                      { label: "SSEP row", used: 5, limit: 20, detail: "SSEP ESOP only", pass: true },
                      { label: "Non-ESOP column", used: 10, limit: 10, detail: "401(k) Pre-tax only", pass: false },
                      { label: "ESOP column", used: 10, limit: 10, detail: "ESOP Pre-tax (5%) + SSEP ESOP (5%)", pass: false },
                      { label: "Overall total", used: 20, limit: 20, detail: "All elections combined", pass: true },
                    ].map((row, i, arr) => (
                      <div key={row.label} style={{
                        display: "flex", alignItems: "flex-start", gap: 10,
                        padding: "9px 0",
                        borderBottom: i < arr.length - 1 ? `1px solid ${T.border}` : "none",
                      }}>
                        <div style={{ flexShrink: 0, marginTop: 2, width: 14, height: 14, borderRadius: "50%", background: row.pass ? "rgba(26,102,64,0.1)" : "rgba(232,160,32,0.15)", border: `1.5px solid ${row.pass ? "#4A9968" : T.amber}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                          {row.pass
                            ? <svg width="7" height="7" viewBox="0 0 8 8" fill="none"><path d="M1.5 4L3.5 6L6.5 2" stroke="#1A6640" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                            : <svg width="7" height="7" viewBox="0 0 8 8" fill="none"><path d="M2 2L6 6M6 2L2 6" stroke={T.amber} strokeWidth="1.5" strokeLinecap="round"/></svg>
                          }
                        </div>
                        <div style={{ fontSize: "0.72rem", color: T.textSub, fontFamily: T.font, lineHeight: 1.6 }}>
                          <strong style={{ color: T.text }}>{row.label}:</strong>{" "}
                          {row.detail} — {row.used}% used of {row.limit}% allowed.{" "}
                          {row.pass
                            ? <span style={{ color: "#1A6640", fontWeight: 600 }}>{row.limit - row.used}% availability remains.</span>
                            : <span style={{ color: T.amber, fontWeight: 600 }}>Limit reached.</span>
                          }
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Conclusion callout */}
                  <div style={{ marginTop: 12, padding: "11px 13px", background: T.amberLight, border: `1px solid ${T.amberBorder}`, borderRadius: T.radius }}>
                    <div style={{ fontSize: "0.72rem", color: T.textSub, fontFamily: T.font, lineHeight: 1.65 }}>
                      Even though the 401(k)/ESOP Plan row still has 5% of availability remaining, no additional elections are possible — both column limits and the overall 20% maximum have all been reached.{" "}
                      <strong style={{ color: T.text }}>Column limits and the overall maximum apply across both plans simultaneously, regardless of how much room a single row appears to have.</strong>
                    </div>
                  </div>

                  {/* Full-width banner toggle */}
                  <button
                    type="button"
                    onClick={() => setExampleInChart(v => !v)}
                    style={{
                      width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between",
                      padding: "12px 14px", marginTop: 14,
                      borderRadius: T.radius, cursor: "pointer", fontFamily: T.font,
                      background: "#EEF5FB",
                      border: "1.5px solid #C8D8EE",
                      transition: "all 0.2s",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <div style={{ width: 32, height: 32, borderRadius: 8, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(27,58,107,0.10)" }}>
                        <svg width="14" height="14" viewBox="0 0 12 12" fill="none">
                          <rect x="1" y="3" width="3" height="6" rx="0.5" fill={T.navy} />
                          <rect x="5" y="3" width="3" height="6" rx="0.5" fill={T.navy} opacity="0.6" />
                          <rect x="9" y="3" width="2" height="6" rx="0.5" fill={T.navy} opacity="0.3" />
                        </svg>
                      </div>
                      <div style={{ textAlign: "left" }}>
                        <div style={{ fontSize: "0.78rem", fontWeight: 700, color: T.navy, fontFamily: T.font }}>
                          {exampleInChart ? "Example loaded in chart above" : "Load this example into the chart above"}
                        </div>
                        <div style={{ fontSize: "0.68rem", color: "#4A6FA5", fontFamily: T.font, marginTop: 2 }}>
                          {exampleInChart ? "Clear to restore your own inputs" : "See the elections above reflected in the live chart"}
                        </div>
                      </div>
                    </div>
                    <div
                      onMouseEnter={(e) => { e.currentTarget.style.background = T.navyBorder; }}
                      onMouseLeave={(e) => { e.currentTarget.style.background = exampleInChart ? T.navyBorder : T.btnLight; }}
                      style={{ fontSize: "0.72rem", fontWeight: 700, padding: "7px 14px", borderRadius: T.radius, flexShrink: 0, fontFamily: T.font, background: exampleInChart ? T.navyBorder : T.btnLight, border: `1.5px solid ${T.navyBorder}`, color: T.navy, transition: "background 0.15s", cursor: "pointer" }}>
                      {exampleInChart ? "Clear example" : "Load example"}
                    </div>
                  </button>

                </div>
              )}
            </div>

            {/* IRS dollar limit note */}
            <div style={{ margin: "8px 8px 0", padding: "9px 13px", background: T.skyLight, border: `1px solid ${T.skyBorder}`, borderRadius: T.radius }}>
              <div style={{ fontSize: "0.71rem", color: T.sky, fontFamily: T.font, lineHeight: 1.6 }}>
                <strong>Note:</strong> The 401(k)/ESOP Plan is also subject to IRS dollar limits — <strong>{fc(Y.limit402g)} in elective deferrals</strong> for {Y.planYear}{parseInt(age) >= 50 ? `, plus a ${parseInt(age) >= 60 && parseInt(age) <= 63 ? fc(Y.catchUp6063) + " enhanced catch-up (ages 60\u201363)" : fc(Y.catchUp50) + " catch-up contribution"}` : " (a catch-up contribution is available after age 50)"}. The SSEP has no IRS dollar limits.
              </div>
            </div>

          </div>
        )}
      </div>

      {/* Layout */}
      <div style={{
        position: "relative", zIndex: 1,
        display: isMobile ? "flex" : "grid",
        flexDirection: isMobile ? "column" : undefined,
        gridTemplateColumns: isMobile ? undefined : "minmax(0, 440px) minmax(0, 1fr)",
        gap: 12, padding: "12px 16px", maxWidth: 1200, width: "100%",
        margin: "0 auto", boxSizing: "border-box", alignItems: "start",
      }}>

        {/* ── LEFT: Inputs ─────────────────────────────────────────────────── */}
        <div style={{ background: T.surface, borderRadius: T.radiusLg, border: `1px solid ${T.border}`, boxShadow: T.shadowMd, display: "flex", flexDirection: "column", overflow: "hidden" }}>
          <div style={{ flex: 1, overflowY: isMobile ? "visible" : "auto", padding: "12px 16px 12px" }}>

            {/* Plan Year */}
            {SHOW_NEXT_YEAR_SWITCH && (
              <div style={{ marginBottom: 12 }}>
                <Label tooltip={`Choose Next year to plan for ${NEXT_PLAN_YEAR}. Results use ${NEXT_PLAN_YEAR} IRS limits and assume all ${TDI_PAYDAYS_NEXT.length} of your ${NEXT_PLAN_YEAR} paychecks are still ahead, with nothing contributed for ${NEXT_PLAN_YEAR} yet.`}>Plan Year</Label>
                <TogglePair
                  options={[
                    { label: "Current year", val: "current" },
                    { label: "Next year", val: "next" },
                  ]}
                  value={planMode}
                  onChange={changePlanMode}
                />
              </div>
            )}

            {/* Compensation */}
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
              <span style={{ fontSize: "0.68rem", fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: T.textMuted, fontFamily: T.font, whiteSpace: "nowrap" }}>Compensation</span>
              <div style={{ flex: 1, height: 1, background: T.border }} />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 10 }} className="mobile-stack">
              <div>
                <Label tooltip={`Your total annual compensation, including base salary and any incentive pay or bonuses you expect to receive in ${Y.planYear}.`}>Total Compensation</Label>
                <Input value={baseSalary} onChange={(v) => { setBaseSalary(v); markDirty(); }} prefix="$" type="number" commas err={errors.base} inputRef={baseRef} />
                <FieldErr msg={errors.base} />
              </div>
              <div>
                <Label tooltip={`Your age as of December 31, ${Y.planYear}. Ages 50–59 and 64+ are eligible for a ${fc(Y.catchUp50)} catch-up contribution. Ages 60–63 are eligible for a ${fc(Y.catchUp6063)} enhanced catch-up.`}>Age</Label>
                <Input value={age} onChange={(v) => { setAge(v); markDirty(); }} type="number" integersOnly err={errors.age} inputRef={ageRef} placeholder="e.g. 45" />
                <FieldErr msg={errors.age} />
              </div>
            </div>

            {/* FICA question — 50+ and salary at or above $150,000 only */}
            {ficaVisible && (
              <div style={{ marginBottom: 10 }}>
                <Label tooltip={isNextYear
                  ? `Your ${Y.planYear - 1} FICA wages determine whether your ${Y.planYear} catch-up contributions must be Roth after-tax under IRS rules. Your ${Y.planYear - 1} W-2 won't be available until January, so check the year-to-date Social Security (FICA) wages on your most recent paystub.`
                  : `Your prior-year FICA wages determine whether catch-up contributions must be Roth after-tax under IRS rules. You can find this amount in Box 3 of your ${Y.planYear - 1} W-2.`}>
                  {isNextYear
                    ? <>Do you expect your {Y.planYear - 1} FICA wages to be more than {ficaThresholdDisplay}?</>
                    : <>Were your {Y.planYear - 1} FICA wages more than {ficaThresholdDisplay}?</>}
                </Label>
                <TogglePair
                  options={[
                    { label: `Yes — more than ${ficaThresholdDisplay}`, val: true },
                    { label: `No — ${ficaThresholdDisplay} or less`, val: false },
                  ]}
                  value={fica}
                  onChange={(v) => { setFica(v); markDirty(); }}
                  err={!!errors.fica}
                />
                <FieldErr msg={errors.fica} />
              </div>
            )}

            {/* ── Plan Accordions ── */}
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>

              {/* 401(k) accordion */}
              <div>
                <ExpandRow
                  label="401(k) Savings"
                  tooltip="Your 401(k)/ESOP Plan is a qualified plan subject to IRS limits. Your 401(k) pre-tax and Roth after-tax contributions combined cannot exceed 10% of your compensation."
                  isOpen={show401k}
                  onToggle={() => setShow401k(v => !v)}
                  hasData={has401kData && !show401k}
                  hint={!show401k && (ytd401kPreAmt + ytd401kRothAmt) > 0 ? `${fc(ytd401kPreAmt + ytd401kRothAmt)} entered` : undefined}
                  onClear={() => {
                    setR401kPre(""); setR401kRoth("");
                    setYtd401kPre(""); setYtd401kRoth("");
                    markDirty();
                  }}
                  colors={{ active: T.navy, activeBg: T.amberLight, activeBorder: T.amberBorder }}
                  alwaysColor={true}
                />
                {show401k && (
                  <div style={{ border: `1.5px solid ${T.amberBorder}`, borderTop: "none", borderRadius: `0 0 ${T.radius} ${T.radius}`, padding: "10px 12px", background: T.surface }}>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 10 }} className="mobile-stack">
                      <PctInput label="Pre-tax" value={r401kPre} accentColor={T.navy}
                        inputRef={r401kPreRef}
                        disabled={lock401kPre && p401kPre === 0}
                        disabledReason={usedNonEsop >= MAX_401K_PCT ? "Non-ESOP column limit reached" : usedTotal >= MAX_TOTAL_PCT ? "Overall 20% limit reached" : "401(k) 10% limit reached"}
                        onChange={(v) => handlePreTaxWithFicaCap(setR401kPre, p401kPre, [[used401k, MAX_401K_PCT], [usedNonEsop, MAX_401K_PCT], [usedTotal, MAX_TOTAL_PCT]], v, r401kPreRef)}
                        tooltip="Reduces your taxable income now; pay taxes later when withdrawn as ordinary income."
                      />
                      <PctInput label="Roth after-tax" value={r401kRoth} accentColor={T.navy}
                        inputRef={r401kRothRef}
                        disabled={lock401kRoth && p401kRoth === 0}
                        disabledReason={usedNonEsop >= MAX_401K_PCT ? "Non-ESOP column limit reached" : usedTotal >= MAX_TOTAL_PCT ? "Overall 20% limit reached" : "401(k) 10% limit reached"}
                        onChange={(v) => handleRateChange(setR401kRoth, p401kRoth, [[used401k, MAX_401K_PCT], [usedNonEsop, MAX_401K_PCT], [usedTotal, MAX_TOTAL_PCT]], v, r401kRothRef)}
                        tooltip="Pay taxes now; earnings are tax-free if Roth account open for at least 5 years AND withdrawn after age 59½ or due to death or disability."
                      />
                    </div>
                    {!isNextYear && (
                      <>
                      <Divider label="Year-to-date contributed" tight />
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }} className="mobile-stack">
                        <div>
                          <div style={{ marginBottom: 4, fontSize: "0.78rem", fontWeight: 600, color: T.navy, fontFamily: T.font }}>Pre-tax</div>
                          <Input value={ytd401kPre} onChange={(v) => { setYtd401kPre(v); markDirty(); }} prefix="$" type="number" commas err={errors.ytd401kPre} inputRef={ytd401kPreRef} placeholder="0" />
                          <FieldErr msg={errors.ytd401kPre} />
                        </div>
                        <div>
                          <div style={{ marginBottom: 4, fontSize: "0.78rem", fontWeight: 600, color: T.navy, fontFamily: T.font }}>Roth after-tax</div>
                          <Input value={ytd401kRoth} onChange={(v) => { setYtd401kRoth(v); markDirty(); }} prefix="$" type="number" commas err={errors.ytd401kRoth} inputRef={ytd401kRothRef} placeholder="0" />
                          <FieldErr msg={errors.ytd401kRoth} />
                        </div>
                      </div>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* ESOP accordion */}
              <div>
                <ExpandRow
                  label="ESOP Savings"
                  tooltip="Your ESOP pre-tax and Roth after-tax contributions combined cannot exceed 10% of your compensation. ESOP elections are independent of 401(k) elections — both can reach 10% simultaneously, subject to the overall 20% plan maximum."
                  isOpen={showEsop}
                  onToggle={() => setShowEsop(v => !v)}
                  hasData={hasEsopData && !showEsop}
                  hint={!showEsop && (ytdEsopPreAmt + ytdEsopRothAmt) > 0 ? `${fc(ytdEsopPreAmt + ytdEsopRothAmt)} entered` : undefined}
                  onClear={() => {
                    setREsopPre(""); setREsopRoth("");
                    setYtdEsopPre(""); setYtdEsopRoth("");
                    markDirty();
                  }}
                  colors={{ active: T.navy, activeBg: T.amberLight, activeBorder: T.amberBorder }}
                  alwaysColor={true}
                />
                {showEsop && (
                  <div style={{ border: `1.5px solid ${T.amberBorder}`, borderTop: "none", borderRadius: `0 0 ${T.radius} ${T.radius}`, padding: "10px 12px", background: T.surface }}>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 10 }} className="mobile-stack">
                      <PctInput label="Pre-tax" value={rEsopPre} accentColor={T.navy}
                        inputRef={rEsopPreRef}
                        disabled={lockEsopPre && pEsopPre === 0}
                        disabledReason={usedEsopCol >= MAX_ESOP_PCT ? "ESOP column limit reached" : usedTotal >= MAX_TOTAL_PCT ? "Overall 20% limit reached" : "ESOP 10% limit reached"}
                        onChange={(v) => handlePreTaxWithFicaCap(setREsopPre, pEsopPre, [[usedEsop, MAX_ESOP_PCT], [usedEsopCol, MAX_ESOP_PCT], [usedTotal, MAX_TOTAL_PCT]], v, rEsopPreRef)}
                        tooltip="Reduces your taxable income now; pay taxes later when withdrawn as ordinary income."
                      />
                      <PctInput label="Roth after-tax" value={rEsopRoth} accentColor={T.navy}
                        inputRef={rEsopRothRef}
                        disabled={lockEsopRoth && pEsopRoth === 0}
                        disabledReason={usedEsopCol >= MAX_ESOP_PCT ? "ESOP column limit reached" : usedTotal >= MAX_TOTAL_PCT ? "Overall 20% limit reached" : "ESOP 10% limit reached"}
                        onChange={(v) => handleRateChange(setREsopRoth, pEsopRoth, [[usedEsop, MAX_ESOP_PCT], [usedEsopCol, MAX_ESOP_PCT], [usedTotal, MAX_TOTAL_PCT]], v, rEsopRothRef)}
                        tooltip="Pay taxes now; earnings are tax-free if Roth account open for at least 5 years AND withdrawn after age 59½ or due to death or disability."
                      />
                    </div>
                    {!isNextYear && (
                      <>
                      <Divider label="Year-to-date contributed" tight />
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }} className="mobile-stack">
                        <div>
                          <div style={{ marginBottom: 4, fontSize: "0.78rem", fontWeight: 600, color: T.navy, fontFamily: T.font }}>Pre-tax</div>
                          <Input value={ytdEsopPre} onChange={(v) => { setYtdEsopPre(v); markDirty(); }} prefix="$" type="number" commas err={errors.ytdEsopPre} inputRef={ytdEsopPreRef} placeholder="0" />
                          <FieldErr msg={errors.ytdEsopPre} />
                        </div>
                        <div>
                          <div style={{ marginBottom: 4, fontSize: "0.78rem", fontWeight: 600, color: T.navy, fontFamily: T.font }}>Roth after-tax</div>
                          <Input value={ytdEsopRoth} onChange={(v) => { setYtdEsopRoth(v); markDirty(); }} prefix="$" type="number" commas err={errors.ytdEsopRoth} inputRef={ytdEsopRothRef} placeholder="0" />
                          <FieldErr msg={errors.ytdEsopRoth} />
                        </div>
                      </div>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* SSEP accordion */}
              <div>
                <ExpandRow
                  label="SSEP"
                  tooltip="The Supplemental Savings and ESOP Plan (SSEP) has no IRS dollar limits. However, the plan limits you to an aggregate of 10% combined with the Non-ESOP component and the ESOP component."
                  isOpen={showSsep}
                  onToggle={() => setShowSsep(v => !v)}
                  hasData={hasSsepData && !showSsep}
                  hint={!showSsep && (ytdSsepPreAmtLive + ytdSsepEsopAmtLive) > 0 ? `${fc(ytdSsepPreAmtLive + ytdSsepEsopAmtLive)} entered` : undefined}
                  onClear={() => {
                    setRSsepPre(""); setRSsepEsop("");
                    setYtdSsepPre(""); setYtdSsepEsop("");
                    markDirty();
                  }}
                  colors={{ active: T.navy, activeBg: T.skyLight, activeBorder: T.skyBorder }}
                  alwaysColor={true}
                />
                {showSsep && (
                  <div style={{ border: `1.5px solid ${T.skyBorder}`, borderTop: "none", borderRadius: `0 0 ${T.radius} ${T.radius}`, padding: "10px 12px", background: T.surface }}>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 10 }} className="mobile-stack">
                      <PctInput label="Pre-tax" value={rSsepPre} accentColor={T.navy}
                        inputRef={rSsepPreRef}
                        disabled={lockSsepPre && pSsepPre === 0}
                        disabledReason={pSsepPre >= MAX_SSEP_PCT ? "SSEP pre-tax 10% limit reached" : usedNonEsop >= MAX_401K_PCT ? "Non-ESOP column limit reached" : "Overall 20% limit reached"}
                        onChange={(v) => handleRateChange(setRSsepPre, pSsepPre, [[pSsepPre, MAX_SSEP_PCT], [usedNonEsop, MAX_401K_PCT], [usedTotal, MAX_TOTAL_PCT]], v, rSsepPreRef)}
                        tooltip="Reduces your taxable income now; pay taxes later when withdrawn as ordinary income."
                      />
                      <PctInput label="ESOP" value={rSsepEsop} accentColor={T.navy}
                        inputRef={rSsepEsopRef}
                        disabled={lockSsepEsop && pSsepEsop === 0}
                        disabledReason={pSsepEsop >= MAX_SSEP_PCT ? "SSEP ESOP 10% limit reached" : usedEsopCol >= MAX_ESOP_PCT ? "ESOP column limit reached" : "Overall 20% limit reached"}
                        onChange={(v) => handleRateChange(setRSsepEsop, pSsepEsop, [[pSsepEsop, MAX_SSEP_PCT], [usedEsopCol, MAX_ESOP_PCT], [usedTotal, MAX_TOTAL_PCT]], v, rSsepEsopRef)}
                        tooltip="Reduces your taxable income now; pay taxes later when withdrawn as ordinary income."
                      />
                    </div>
                    {!isNextYear && (
                      <>
                      <Divider label="Year-to-date contributed" tight />
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }} className="mobile-stack">
                        <div>
                          <div style={{ marginBottom: 4, fontSize: "0.78rem", fontWeight: 600, color: T.navy, fontFamily: T.font }}>Pre-tax</div>
                          <Input value={ytdSsepPre} onChange={(v) => { setYtdSsepPre(v); markDirty(); }} prefix="$" type="number" commas placeholder="0" />
                        </div>
                        <div>
                          <div style={{ marginBottom: 4, fontSize: "0.78rem", fontWeight: 600, color: T.navy, fontFamily: T.font }}>ESOP</div>
                          <Input value={ytdSsepEsop} onChange={(v) => { setYtdSsepEsop(v); markDirty(); }} prefix="$" type="number" commas placeholder="0" />
                        </div>
                      </div>
                      </>
                    )}
                  </div>
                )}
              </div>

            </div>

          </div>{/* end scrollable padding div */}

          {/* Sticky Actions Footer */}
          <div style={{ flexShrink: 0, padding: "12px 16px", borderTop: `1px solid ${T.border}`, background: T.surface, display: "flex", gap: 6 }}>
            <button
              type="button" onClick={calculate}
              style={{
                flex: 1, padding: "10px 14px",
                background: isDirty ? "#6B7280" : T.btn, color: "#FFF",
                border: "none", borderRadius: T.radius, fontSize: "0.85rem",
                fontWeight: 700, fontFamily: T.font, cursor: "pointer",
                transition: "background 0.2s",
                display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = isDirty ? "#4B5563" : T.btnHover)}
              onMouseLeave={(e) => (e.currentTarget.style.background = isDirty ? "#6B7280" : T.btn)}
            >
              {isDirty
                ? (<><svg width="13" height="13" viewBox="0 0 13 13" fill="none"><circle cx="6.5" cy="6.5" r="5.5" stroke="rgba(255,255,255,0.7)" strokeWidth="1.2" /><path d="M6.5 3.5v3.2l2 1.2" stroke="rgba(255,255,255,0.7)" strokeWidth="1.2" strokeLinecap="round" /></svg> Recalculate</>)
                : "Calculate →"}
            </button>
            {calculated && (
              <button
                type="button" onClick={clearAll}
                style={{ padding: "10px 16px", background: T.surfaceAlt, color: T.textSub, border: `1.5px solid ${T.border}`, borderRadius: T.radius, fontSize: "0.8rem", fontWeight: 600, fontFamily: T.font, cursor: "pointer", transition: "all 0.15s" }}
                onMouseEnter={(e) => { e.currentTarget.style.background = T.border; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = T.surfaceAlt; }}
              >Clear</button>
            )}
          </div>
        </div>

        {/* ── RIGHT: Results ────────────────────────────────────────────────── */}
        <div ref={resultsRef} style={{ position: "relative" }}>

          {/* Dirty overlay */}
          {isDirty && result && (
            <div style={{
              position: "absolute", inset: 0, zIndex: 10,
              background: "rgba(240,245,251,0.88)", backdropFilter: "blur(3px)",
              borderRadius: T.radiusLg, display: "flex", alignItems: "center", justifyContent: "center",
            }}>
              <div style={{
                background: T.surface, borderRadius: T.radiusLg, border: `1px solid ${T.border}`,
                boxShadow: T.shadowMd, padding: "20px 28px", textAlign: "center", maxWidth: 280,
              }}>
                <div style={{ fontSize: "0.9rem", fontWeight: 700, color: T.text, fontFamily: T.font, marginBottom: 8 }}>
                  Your information has changed
                </div>
                <div style={{ fontSize: "0.78rem", color: T.textSub, fontFamily: T.font, marginBottom: 14, lineHeight: 1.5 }}>
                  Recalculate to update your results.
                </div>
                <button type="button" onClick={calculate}
                  style={{ padding: "9px 20px", fontSize: "0.85rem", fontWeight: 700, fontFamily: T.font, color: "#FFFFFF", background: T.btn, border: "none", borderRadius: T.radius, cursor: "pointer" }}>
                  Recalculate
                </button>
              </div>
            </div>
          )}

          <div style={{ background: T.surface, borderRadius: T.radiusLg, border: `1px solid ${T.border}`, boxShadow: T.shadowMd, padding: "12px 16px" }}>

            {!result || isCalculating ? (
              <EmptyResults isCalculating={isCalculating} />
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>

                {/* Live matrix — elections against plan limits, collapsible */}
                <div style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: T.radius, overflow: "hidden" }}>
                  <button
                    type="button"
                    onClick={() => setShowMatrix(v => !v)}
                    style={{
                      width: "100%", padding: "8px 14px", display: "flex", alignItems: "center",
                      justifyContent: "space-between", background: T.surfaceAlt,
                      border: "none", borderBottom: showMatrix ? `1px solid ${T.border}` : "none",
                      cursor: "pointer", fontFamily: T.font, outline: "none", transition: "background 0.15s",
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = T.border; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = T.surfaceAlt; }}
                  >
                    <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                        <rect x="1" y="4" width="4" height="8" rx="1" fill={T.navyBorder} />
                        <rect x="6" y="4" width="4" height="8" rx="1" fill={T.borderStrong} />
                        <rect x="11" y="4" width="4" height="8" rx="1" fill={T.navy} />
                      </svg>
                      <span style={{ fontSize: "0.78rem", fontWeight: 700, color: T.navy, fontFamily: T.font, letterSpacing: "-0.01em" }}>
                        Elections vs. Plan Limits
                      </span>
                    </span>
                    <svg width="12" height="12" viewBox="0 0 12 12" fill="none"
                      style={{ flexShrink: 0, transform: showMatrix ? "rotate(180deg)" : "none", transition: "transform 0.15s" }}>
                      <path d="M2 4l4 4 4-4" stroke={T.textSub} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                  {showMatrix && (
                    <div style={{ padding: "10px 6px 12px" }}>
                      <LiveMatrix result={result} isMobile={isMobile} calcCount={calcCount} />
                    </div>
                  )}
                </div>

                {/* 402(g) warning */}
                {result.electiveOver402g > 0 && (
                  <NoteBox color={T.amber} bg={T.amberLight} border={T.amberBorder}>
                    <strong>Annual contribution limit exceeded:</strong> Your elected qualified plan contributions of {fc(result.electiveEmployee + result.ytdQualTotal)} exceed the {result.catchUp > 0 ? `${fc(result.electiveLimit)} limit (${fc(Y.limit402g)} base + ${fc(result.catchUp)} catch-up)` : `${fc(Y.limit402g)} annual limit`} for {Y.planYear} by {fc(result.electiveOver402g)}. Please adjust your rates to stay within the limit.
                  </NoteBox>
                )}

                {/* Qualified ESOP card — always shown after calculation */}
                <div style={{ border: `1px solid ${T.amberBorder}`, borderRadius: T.radius, overflow: "hidden" }}>
                  <div style={{ padding: "8px 14px 6px", background: T.amberLight, borderBottom: `1px solid ${T.amberBorder}`, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span style={{ fontSize: "0.82rem", fontWeight: 700, color: T.navy, fontFamily: T.font, display: "flex", alignItems: "center", gap: 8 }}>
                      401(k)/ESOP Plan
                      {isNextYear && (
                        <span style={{ fontSize: "0.66rem", fontWeight: 700, color: T.navy, background: T.navyLight, border: `1px solid ${T.navyBorder}`, borderRadius: 999, padding: "1px 8px" }}>{Y.planYear}</span>
                      )}
                    </span>
                    {result.hasQualContribs && (() => {
                      const onTrack = result.ficaRothRequired
                        ? (result.unusedPreTax < 1 && result.unusedRoth < 1)
                        : result.unusedQual < 1;
                      if (!onTrack) return null;
                      return (
                        <span style={{ fontSize: "0.72rem", fontWeight: 700, color: T.green, fontFamily: T.font }}>
                          On track to reach limit
                        </span>
                      );
                    })()}
                  </div>

                  {result.hasQualContribs && (
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", background: T.surface }}>
                      {[
                        { label: "401(k) Pre-tax",        pct: result.disp401kPre  },
                        { label: "401(k) Roth after-tax",  pct: result.disp401kRoth },
                        { label: "ESOP Pre-tax",           pct: result.dispEsopPre  },
                        { label: "ESOP Roth after-tax",    pct: result.dispEsopRoth },
                      ].map((cell, i, arr) => (
                        <PlanCell key={cell.label} label={cell.label} pct={cell.pct} borderRight={i < arr.length - 1} />
                      ))}
                    </div>
                  )}

                  {/* Visible summary strip — key numbers without expanding */}
                  {result.hasQualContribs && periodsLeft > 0 && (() => {
                    const showUnused = result.ficaRothRequired
                      ? (result.unusedPreTax >= 1 || result.unusedRoth >= 1)
                      : result.unusedQual >= 1;

                    // Build the stat cells to display
                    const cells = [
                      { label: "Per paycheck", value: fc(result.ppCheckQualTotal) },
                      { label: "Est. year-end total", value: fc(result.onTrackQualTotal) },
                    ];
                    if (showUnused) {
                      if (result.ficaRothRequired) {
                        if (result.unusedPreTax >= 1) cells.push({ label: "Pre-tax unused", value: fc(result.unusedPreTax), highlight: true });
                        if (result.unusedRoth   > 0) cells.push({ label: "Roth catch-up unused", value: fc(result.unusedRoth), highlight: true });
                      } else {
                        cells.push({ label: "Below maximum by", value: fc(result.unusedQual), highlight: true });
                      }
                    }

                    return (
                      <div style={{
                        display: "grid",
                        gridTemplateColumns: `repeat(${cells.length}, 1fr)`,
                        borderTop: `1px solid ${T.amberBorder}`,
                        background: T.amberLight,
                      }}>
                        {cells.map((cell, i) => (
                          <div key={cell.label} style={{
                            padding: "9px 12px",
                            borderRight: i < cells.length - 1 ? `1px solid ${T.amberBorder}` : "none",
                            textAlign: "center",
                          }}>
                            <div style={{ fontSize: "0.65rem", fontWeight: 600, color: T.textSub, fontFamily: T.font, marginBottom: 3 }}>
                              {cell.label}
                            </div>
                            <div style={{ fontSize: "0.95rem", fontWeight: 700, color: cell.highlight ? "#A05C00" : T.navy, fontFamily: T.font, letterSpacing: "-0.01em", lineHeight: 1 }}>
                              {cell.value}
                            </div>
                          </div>
                        ))}
                      </div>
                    );
                  })()}

                  <DetailPanel
                    label="View Calculation Details"
                    isOpen={showQualDetail} onToggle={() => setShowQualDetail(v => !v)}
                    restBg={T.amberLight}
                    hoverBg="#F5E0A8"
                    borderColor={T.amberBorder}
                  >
                      {/* 1. Contribution Limits */}
                      <Divider label="Contribution Limits" />
                      <SummaryLine label="Annual limit" value={fc(Y.limit402g)} indent />
                      {result.catchUp > 0 && (
                        <SummaryLine label={`Catch-up (${result.is6063 ? "ages 60–63" : "age 50+"})`} value={fc(result.catchUp)} indent />
                      )}
                      {result.catchUp > 0 && (
                        <SummaryLine label="Total limit" value={fc(result.electiveLimit)} indent bold />
                      )}

                      {/* 2. Contributed Year-to-Date — omitted entirely when nothing has been contributed yet */}
                      {result.ytdQualTotal > 0 && (
                        <>
                          <Divider label="Contributed Year-to-Date" />
                          {result.ytd401kPre  > 0 && <SummaryLine label="401(k) pre-tax"        value={fc(result.ytd401kPre)}  indent />}
                          {result.ytd401kRoth > 0 && <SummaryLine label="401(k) Roth after-tax" value={fc(result.ytd401kRoth)} indent />}
                          {result.ytdEsopPre  > 0 && <SummaryLine label="ESOP pre-tax"          value={fc(result.ytdEsopPre)}  indent />}
                          {result.ytdEsopRoth > 0 && <SummaryLine label="ESOP Roth after-tax"   value={fc(result.ytdEsopRoth)} indent />}
                        </>
                      )}

                      {/* 3. Available to Contribute — omitted when nothing has been entered for year-to-date contributions, since it would otherwise just repeat the limits already shown above. A savings rate has no bearing on this figure. */}
                      {result.ytdQualTotal > 0 && (
                        <>
                          <Divider label="Available to Contribute" />
                          {result.ficaRothRequired ? (
                            <>
                              <SummaryLine label="Pre-tax"        value={fc(result.preTaxRoomLeft)} indent />
                              <SummaryLine label="Roth catch-up"  value={fc(result.rothRoomLeft)}   indent />
                            </>
                          ) : (
                            <SummaryLine label="Remaining this year" value={fc(result.effectiveQualLimit)} indent bold />
                          )}
                        </>
                      )}

                      {/* 4. On Track to Contribute — per-paycheck figures folded into the math */}
                      {periodsLeft > 0 && result.dQualEmployee > 0 && (
                        <>
                          <Divider label="On Track to Contribute" />
                          {result.ficaRothRequired ? (
                            <>
                              {/* FICA pre-tax track */}
                              {result.ppCheck401kPre + result.ppCheckEsopPre > 0 && (() => {
                                const ppPre = result.ppCheck401kPre + result.ppCheckEsopPre;
                                const roomPre = result.preTaxRoomLeft;
                                const exceedsPre = ppPre * periodsLeft > roomPre;
                                return (
                                  <>
                                    <div style={{ fontSize: "0.68rem", fontWeight: 700, color: T.textSub, fontFamily: T.font, textTransform: "uppercase", letterSpacing: "0.04em", padding: "8px 0 2px", borderBottom: `1px solid ${T.border}`, marginBottom: 2 }}>Pre-tax</div>
                                    {result.ppCheck401kPre  > 0 && <SummaryLine label="401(k) pre-tax per paycheck"  value={fc(result.ppCheck401kPre)}  indent />}
                                    {result.ppCheckEsopPre  > 0 && <SummaryLine label="ESOP pre-tax per paycheck"    value={fc(result.ppCheckEsopPre)}  indent />}
                                    {exceedsPre ? (
                                      <>
                                        <SummaryLine label="Paychecks until pre-tax limit" value={`${result.paychecksToLimit}`} indent />
                                        {result.limitReachedPayday && <SummaryLine label="Limit reached by" value={fmtPayday(result.limitReachedPayday)} indent />}
                                      </>
                                    ) : (
                                      <>
                                        <SummaryLine label={`Per paycheck × ${periodsLeft} paychecks`} value={fc(ppPre * periodsLeft)} indent />
                                        {result.ytdPreTaxQual > 0 && <SummaryLine label="Contributed (YTD)" value={fc(result.ytdPreTaxQual)} indent />}
                                      </>
                                    )}
                                    <SummaryLine label="Estimated year-end" value={fc(result.onTrack401kPre + result.onTrackEsopPre)} indent bold />
                                  </>
                                );
                              })()}
                              {/* FICA Roth catch-up track */}
                              {result.ppCheck401kRoth + result.ppCheckEsopRoth > 0 && (() => {
                                const ppRoth = result.ppCheck401kRoth + result.ppCheckEsopRoth;
                                const roomRoth = result.rothRoomLeft;
                                const exceedsRoth = ppRoth * periodsLeft > roomRoth;
                                const rothChecks = Math.min(Math.ceil(roomRoth / ppRoth), periodsLeft);
                                return (
                                  <>
                                    <div style={{ fontSize: "0.68rem", fontWeight: 700, color: T.textSub, fontFamily: T.font, textTransform: "uppercase", letterSpacing: "0.04em", padding: "10px 0 2px", borderBottom: `1px solid ${T.border}`, marginBottom: 2 }}>Roth catch-up</div>
                                    {result.ppCheck401kRoth > 0 && <SummaryLine label="401(k) Roth per paycheck"     value={fc(result.ppCheck401kRoth)} indent />}
                                    {result.ppCheckEsopRoth > 0 && <SummaryLine label="ESOP Roth per paycheck"       value={fc(result.ppCheckEsopRoth)} indent />}
                                    {exceedsRoth ? (
                                      <>
                                        <SummaryLine label="Paychecks until Roth catch-up limit" value={`${rothChecks}`} indent />
                                        {result.rothLimitReachedPayday && <SummaryLine label="Limit reached by" value={fmtPayday(result.rothLimitReachedPayday)} indent />}
                                      </>
                                    ) : (
                                      <>
                                        <SummaryLine label={`Per paycheck × ${periodsLeft} paychecks`} value={fc(ppRoth * periodsLeft)} indent />
                                        {result.ytdRothQual > 0 && <SummaryLine label="Contributed (YTD)" value={fc(result.ytdRothQual)} indent />}
                                      </>
                                    )}
                                    <SummaryLine label="Estimated year-end" value={fc(result.onTrack401kRoth + result.onTrackEsopRoth)} indent bold />
                                  </>
                                );
                              })()}
                            </>
                          ) : (() => {
                            const exceedsLimit = result.ppCheckQualTotal * periodsLeft > (result.effectiveQualLimit);
                            return exceedsLimit ? (
                              <>
                                {result.ppCheck401kPre  > 0 && <SummaryLine label="401(k) pre-tax per paycheck"  value={fc(result.ppCheck401kPre)}  indent />}
                                {result.ppCheck401kRoth > 0 && <SummaryLine label="401(k) Roth per paycheck"     value={fc(result.ppCheck401kRoth)} indent />}
                                {result.ppCheckEsopPre  > 0 && <SummaryLine label="ESOP pre-tax per paycheck"   value={fc(result.ppCheckEsopPre)}  indent />}
                                {result.ppCheckEsopRoth > 0 && <SummaryLine label="ESOP Roth per paycheck"      value={fc(result.ppCheckEsopRoth)} indent />}
                                <SummaryLine label="Paychecks until limit" value={`${result.paychecksToLimit}`} indent />
                                {result.limitReachedPayday && <SummaryLine label="Limit reached by" value={fmtPayday(result.limitReachedPayday)} indent />}
                                {result.ytdQualTotal > 0 && <SummaryLine label="Contributed (YTD)" value={fc(result.ytdQualTotal)} indent />}
                                <SummaryLine label="Estimated year-end total" value={fc(result.onTrackQualTotal)} indent bold />
                              </>
                            ) : (
                              <>
                                {result.ppCheck401kPre  > 0 && <SummaryLine label="401(k) pre-tax per paycheck"  value={fc(result.ppCheck401kPre)}  indent />}
                                {result.ppCheck401kRoth > 0 && <SummaryLine label="401(k) Roth per paycheck"     value={fc(result.ppCheck401kRoth)} indent />}
                                {result.ppCheckEsopPre  > 0 && <SummaryLine label="ESOP pre-tax per paycheck"   value={fc(result.ppCheckEsopPre)}  indent />}
                                {result.ppCheckEsopRoth > 0 && <SummaryLine label="ESOP Roth per paycheck"      value={fc(result.ppCheckEsopRoth)} indent />}
                                <SummaryLine label={`Per paycheck × ${periodsLeft} paychecks`} value={fc(result.ppCheckQualTotal * periodsLeft)} indent />
                                {result.ytdQualTotal > 0 && <SummaryLine label="Contributed (YTD)" value={fc(result.ytdQualTotal)} indent />}
                                <SummaryLine label="Estimated year-end total" value={fc(result.onTrackQualTotal)} indent bold />
                              </>
                            );
                          })()}
                        </>
                      )}

                      {/* 6. Available to Contribute — only relevant once there's an actual projection to report leftover room against */}
                      {periodsLeft > 0 && result.dQualEmployee > 0 && (result.unusedQual >= 1 || result.unusedPreTax >= 1 || result.unusedRoth >= 1) && (
                        <>
                          <Divider label="Available to Contribute" />
                          {result.ficaRothRequired ? (
                            <>
                              {result.unusedPreTax >= 1 && <SummaryLine label="Pre-tax below maximum by"       value={fc(result.unusedPreTax)} indent />}
                              {result.unusedRoth   >= 1 && <SummaryLine label="Roth catch-up below maximum by" value={fc(result.unusedRoth)}   indent />}
                            </>
                          ) : (
                            <SummaryLine label="Below maximum by" value={fc(result.unusedQual)} indent bold />
                          )}
                        </>
                      )}

                      {!isNextYear && <ProjectionBlock totalComp={result.totalComp} age={result.age} fica={fica} />}
                    </DetailPanel>
                </div>

                {/* SSEP card */}
                <div style={{ border: `1px solid ${T.skyBorder}`, borderRadius: T.radius, overflow: "hidden" }}>
                    <div style={{ padding: "8px 14px 6px", background: T.skyLight, borderBottom: `1px solid ${T.skyBorder}` }}>
                      <span style={{ fontSize: "0.82rem", fontWeight: 700, color: T.navy, fontFamily: T.font }}>SSEP</span>
                    </div>
                    {result.hasSsepContribs && (
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", background: T.surface }}>
                        {[
                          { label: "SSEP Pre-tax", pct: result.elSsepPre },
                          { label: "SSEP ESOP",    pct: result.elSsepEsop },
                        ].map((cell, i, arr) => (
                          <PlanCell key={cell.label} label={cell.label} pct={cell.pct} borderRight={i < arr.length - 1} borderColor={T.skyBorder} />
                        ))}
                      </div>
                    )}

                    {/* Visible summary strip — key numbers without expanding */}
                    {result.hasSsepContribs && periodsLeft > 0 && (
                      <div style={{
                        display: "grid",
                        gridTemplateColumns: "1fr 1fr",
                        borderTop: `1px solid ${T.skyBorder}`,
                        background: T.skyLight,
                      }}>
                        {[
                          { label: "Per paycheck",        value: fc(result.ppCheckSsepTotal) },
                          { label: "Est. year-end total",  value: fc(result.onTrackSsepTotal) },
                        ].map((cell, i) => (
                          <div key={cell.label} style={{
                            padding: "9px 12px",
                            borderRight: i === 0 ? `1px solid ${T.skyBorder}` : "none",
                            textAlign: "center",
                          }}>
                            <div style={{ fontSize: "0.65rem", fontWeight: 600, color: T.textSub, fontFamily: T.font, marginBottom: 3 }}>
                              {cell.label}
                            </div>
                            <div style={{ fontSize: "0.95rem", fontWeight: 700, color: T.navy, fontFamily: T.font, letterSpacing: "-0.01em", lineHeight: 1 }}>
                              {cell.value}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <DetailPanel
                      label="View Calculation Details"
                      isOpen={showSsepDetail} onToggle={() => setShowSsepDetail(v => !v)}
                      restBg={T.skyLight}
                      hoverBg="#A8E4F5"
                      borderColor={T.skyBorder}
                    >
                      {/* Empty state — no rates and no YTD entered */}
                      {result.ytdSsepTotal === 0 && result.dSsepTotal === 0 && (
                        <div style={{ fontSize: "0.75rem", color: T.textMuted, fontFamily: T.font, lineHeight: 1.4 }}>
                          Enter contribution rates or year-to-date amounts on the left to see a summary here.
                        </div>
                      )}

                      {/* 1. Contributed Year-to-Date (SSEP has no IRS dollar limit) — omitted entirely when nothing has been contributed yet */}
                      {result.ytdSsepTotal > 0 && (
                        <>
                          <Divider label="Contributed Year-to-Date" />
                          {result.ytdSsepPre  > 0 && <SummaryLine label="SSEP pre-tax" value={fc(result.ytdSsepPre)}  indent />}
                          {result.ytdSsepEsop > 0 && <SummaryLine label="SSEP ESOP"    value={fc(result.ytdSsepEsop)} indent />}
                        </>
                      )}

                      {/* 2. On Track to Contribute — per-paycheck figures folded into the math */}
                      {periodsLeft > 0 && result.dSsepTotal > 0 && (
                        <>
                          <Divider label="On Track to Contribute" />
                          {result.ppCheckSsepPre  > 0 && <SummaryLine label="SSEP pre-tax per paycheck" value={fc(result.ppCheckSsepPre)}  indent />}
                          {result.ppCheckSsepEsop > 0 && <SummaryLine label="SSEP ESOP per paycheck"    value={fc(result.ppCheckSsepEsop)} indent />}
                          <SummaryLine label={`Per paycheck × ${periodsLeft} paychecks`} value={fc(result.ppCheckSsepTotal * periodsLeft)} indent />
                          {result.ytdSsepTotal > 0 && <SummaryLine label="Contributed (YTD)" value={fc(result.ytdSsepTotal)} indent />}
                          <SummaryLine label="Estimated year-end total" value={fc(result.onTrackSsepTotal)} indent bold />
                        </>
                      )}
                    </DetailPanel>
                </div>

                {/* Collapsible total summary */}
                <div style={{ border: `1px solid ${T.border}`, borderRadius: T.radius, overflow: "hidden", background: T.surfaceAlt }}>
                  <SummaryPanel isOpen={showTotalSummary} onToggle={() => setShowTotalSummary(v => !v)}>
                  {(result.hasQualContribs || result.hasSsepContribs) && (
                    <>
                      <Divider label="On Track to Contribute" />
                      {result.hasQualContribs && <SummaryLine label="401(k)/ESOP" value={fc(result.onTrackQualTotal)} indent />}
                      {result.hasSsepContribs && <SummaryLine label="SSEP" value={fc(result.onTrackSsepTotal)} indent />}
                    </>
                  )}
                  {(result.ytdQualTotal > 0 || result.ytdSsepTotal > 0) && (
                    <>
                      <Divider label="Contributed Year-to-Date" />
                      {result.ytdQualTotal > 0 && <SummaryLine label="401(k)/ESOP (YTD)" value={fc(result.ytdQualTotal)} indent />}
                      {result.ytdSsepTotal > 0 && <SummaryLine label="SSEP (YTD)" value={fc(result.ytdSsepTotal)} indent />}
                    </>
                  )}
                  {(result.onTrackQualTotal + result.onTrackSsepTotal > 0) && (
                    <>
                      <SummaryLine label="Total employee contributions" value={fc(result.onTrackQualTotal + result.onTrackSsepTotal)} bold />
                      <div style={{ marginTop: 8, fontSize: "0.68rem", color: T.textMuted, fontFamily: T.font, lineHeight: 1.5 }}>
                        Annual estimates based on {fc(result.base)} base compensation. Actual contributions may vary.
                      </div>
                    </>
                  )}
                  {result.onTrackQualTotal + result.onTrackSsepTotal === 0 && result.ytdQualTotal === 0 && result.ytdSsepTotal === 0 && (
                    <div style={{ fontSize: "0.75rem", color: T.textMuted, fontFamily: T.font, lineHeight: 1.4 }}>
                      Enter contribution rates or year-to-date amounts on the left to see a summary here.
                    </div>
                  )}
                </SummaryPanel>
                </div>

                {/* Roth catch-up required NoteBox - below Total Employee Contributions */}
                {result.catchUpInPlay && (
                  <NoteBox color="#3D4A5C" bg="#F1F3F6" border="#C4CDD9">
                    <strong>Roth catch-up required:</strong> Because {isNextYear ? <>you expect your {Y.planYear - 1} FICA wages to be more than {ficaThresholdDisplay}</> : <>your prior-year FICA wages exceeded {ficaThresholdDisplay}</>}, your {Y.planYear} catch-up contributions of {fc(result.catchUp)} must be Roth after-tax. Your {fc(Y.limit402g)} base limit may be any mix of pre-tax and Roth.
                  </NoteBox>
                )}

              </div>
            )}
          </div>

          {/* Pay Schedule — at the bottom, logistics close */}
          <div style={{ marginTop: 12, background: T.surface, borderRadius: T.radius, border: `1px solid ${T.border}`, boxShadow: T.shadow, overflow: "hidden" }}>
            <div style={{ fontSize: "0.68rem", fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: T.textSub, fontFamily: T.font, padding: "7px 16px 6px", borderBottom: `1px solid ${T.border}` }}>
              Pay Schedule{isNextYear ? ` (${Y.planYear})` : ""}
            </div>
            <div style={{ padding: "7px 16px 8px", display: "flex", flexDirection: "column", gap: 4 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", fontFamily: T.font }}>
                <span style={{ fontSize: "0.78rem", color: T.textSub }}>Paychecks remaining</span>
                <span style={{ fontSize: "0.78rem", fontWeight: 700, color: T.text }}>{periodsLeft} of {periodsTotal}</span>
              </div>
              {nextPayday && (
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", fontFamily: T.font }}>
                  <span style={{ fontSize: "0.78rem", color: T.textSub }}>{isNextYear ? `First ${Y.planYear} payday` : "Next payday"}</span>
                  <span style={{ fontSize: "0.78rem", fontWeight: cutoffPassed ? 400 : 600, color: cutoffPassed ? T.textMuted : T.text }}>
                    {cutoffPassed
                      ? <>{fmtPayday(nextPayday)} <span style={{ fontWeight: 400, color: T.textMuted }}>{" — deadline passed"}</span></>
                      : fmtPayday(nextPayday)}
                  </span>
                </div>
              )}
              {cutoffPassed && firstEligiblePayday && (
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", fontFamily: T.font }}>
                  <span style={{ fontSize: "0.78rem", color: T.textSub }}>{isNextYear ? `First available ${Y.planYear} payday` : "Next available payday"}</span>
                  <span style={{ fontSize: "0.78rem", fontWeight: 700, color: T.text }}>{fmtPayday(firstEligiblePayday)}</span>
                </div>
              )}
              {(cutoffPassed ? firstEligibleCutoff : cutoffDate) && (
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", fontFamily: T.font }}>
                  <span style={{ fontSize: "0.78rem", color: T.textSub }}>Change deadline</span>
                  <span style={{ fontSize: "0.78rem", fontWeight: 600, color: T.text }}>{fmtCutoff(cutoffPassed ? firstEligibleCutoff : cutoffDate)}</span>
                </div>
              )}
            </div>
          </div>

          {/* Disclaimer footer */}
          <div style={{ padding: "8px 4px" }}>
            <div style={{ fontSize: "0.64rem", color: T.textMuted, lineHeight: 1.55, fontFamily: T.font }}>
              {isNextYear ? `Pay schedule assumes weekly Friday paydays in ${Y.planYear}.` : `Pay schedule from the TDIndustries ${Y.planYear} weekly payroll calendar.`} Contribution amounts rounded to the nearest dollar. Rates rounded up to nearest whole %. Based on {Y.planYear} IRS limits. For educational use only — not financial or tax advice.
            </div>
            <div style={{ fontSize: "0.64rem", color: T.textMuted, fontFamily: T.font, marginTop: 3 }}>
              Last updated: December 2026
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}
