import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chase } from '../api/chase.js';

const base = { id: 'x', content: 'Clip', pipelineStatus: 'Editing', editType: null, expectedDate: null, editingStartDate: null, shootDoneDate: null, completionDate: null, postingDate: null, lastEdited: '2026-11-23T05:00:00.000Z', createdTime: null };
const row = (o) => ({ ...base, ...o });

test('afternoon chase DMs editors still-open due work, skips anyone on leave and tells the admin', async () => {
  const sent = [];
  const send = async (person, text) => { sent.push({ person, text }); return true; };
  const rows = [
    row({ id: 'a', content: 'Look What I Found', editType: 'Jishnu Only', expectedDate: '2026-11-23' }),
    row({ id: 'b', content: 'Rappais', editType: 'Fazil Only', expectedDate: '2026-11-22' }),
    row({ id: 'c', content: 'Later', editType: 'Jishnu Only', expectedDate: '2026-11-30' }),
  ];
  const report = await chase({ rows, leaves: [{ person: 'Fazil', type: 'Full Day' }], today: '2026-11-23', send });
  const toJishnu = sent.filter((m) => m.person === 'Jishnu');
  assert.equal(toJishnu.length, 1);
  assert.match(toJishnu[0].text, /still open this afternoon/);
  assert.match(toJishnu[0].text, /Look What I Found/);
  assert.doesNotMatch(toJishnu[0].text, /Later/);
  assert.equal(sent.filter((m) => m.person === 'Fazil').length, 0); // on leave: not chased
  assert.equal(report.clashes, 1);
  assert.ok(sent.some((m) => m.person === 'Ajay' && /editor is on leave/.test(m.text) && /Rappais/.test(m.text)));
});

test('nothing due: nobody is messaged', async () => {
  const sent = [];
  await chase({ rows: [row({ editType: 'Jishnu Only', expectedDate: '2026-12-10' })], leaves: [], today: '2026-11-23', send: async (p, t) => sent.push({ p, t }) });
  assert.equal(sent.filter((m) => m.p !== 'Ajay').length, 0);
});
