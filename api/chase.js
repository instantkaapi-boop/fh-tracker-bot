import { cronHandler } from '../lib/cron.js';
import { dmPerson } from '../lib/telegram.js';
import { fetchOpenRows } from '../lib/notion.js';
import { leavesForDate } from '../lib/leave.js';
import { classifyRows, rowsFor, todayIST } from '../lib/logic.js';
import { formatAfternoonDm, formatRisks, formatLeaveClash } from '../lib/format.js';
import { riskList } from '../lib/schedule.js';
import { ADMIN_PERSON } from '../lib/roster.js';

export const config = { maxDuration: 60 };

const EDITORS = ['Fazil', 'Jishnu'];

// 15:00 IST, Mon–Sat. Follow-up to the 09:30 nudge: re-checks Notion and chases only what is still open.
//  1. each editor (not on full-day leave): DM of their due/overdue pieces that still aren't done
//  2. admin: risks that are still not fixed since the morning
//  3. admin: due work whose editor is on full-day leave today
export async function chase({ rows, leaves, today, send }) {
  const classified = classifyRows(rows, today);
  const offToday = new Set(leaves.filter((l) => l.type === 'Full Day').map((l) => l.person));
  const report = { dms: {}, risks: 0, clashes: 0 };
  const clashes = [];
  for (const person of EDITORS) {
    const hot = rowsFor(person, classified).filter((r) => r.due);
    if (!hot.length) continue;
    if (offToday.has(person)) {
      for (const row of hot) clashes.push({ row, person });
      continue;
    }
    report.dms[person] = await send(person, formatAfternoonDm(person, hot));
  }
  const risks = riskList(rows, today);
  const riskText = formatRisks(risks, '⚠️ <b>Still not fixed since this morning</b>');
  if (riskText) {
    report.risks = risks.length;
    await send(ADMIN_PERSON, riskText);
  }
  const clashText = formatLeaveClash(clashes);
  if (clashText) {
    report.clashes = clashes.length;
    await send(ADMIN_PERSON, clashText);
  }
  return report;
}

export default cronHandler('Afternoon chase (/api/chase)', { skipSunday: true }, async () => {
  const today = todayIST();
  const [rows, leaves] = await Promise.all([fetchOpenRows(), leavesForDate(today).catch(() => [])]);
  return chase({ rows, leaves, today, send: dmPerson });
});
