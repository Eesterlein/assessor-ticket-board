const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../logic.js');
const Demo = require('../demo-data.js');

const t = (title, created, team = 'Data Analyst') => ({ title, created, team, status: 'Finished' });
const find = (tickets, today, series = [], answers = {}) => L.findPatterns(tickets, series, answers, today);

test('month ends: a 31st repeat returns to the 31st after February', () => {
  assert.equal(L.nextDate('2027-01-31', 'month', 31), '2027-02-28');
  assert.equal(L.nextDate('2027-02-28', 'month', 31), '2027-03-31');
  assert.equal(L.nextDate('2028-02-29', 'year', 29), '2029-02-28');
});

test('same job two Julys in a row prompts the next July, with dates in the title ignored', () => {
  const h = [t('Export new construction list 2025', '2025-07-08'), t('Export new construction list 2026', '2026-07-12')];
  assert.equal(find(h, '2027-05-01').length, 0, 'too early');
  const [p] = find(h, '2027-07-01');
  assert.equal(p.every, 'year');
  assert.ok(p.expected >= '2027-07-08' && p.expected <= '2027-07-12');
  assert.equal(find(h, '2027-09-01').length, 0, 'too late');
});

test('yearly pattern works across New Year', () => {
  const h = [t('Order labels', '2024-12-29'), t('Order labels', '2026-01-04')];
  assert.equal(find(h, '2026-12-28').length, 1);
});

test('one year, different teams or unrelated titles are not patterns', () => {
  assert.equal(find([t('Order labels', '2026-07-01')], '2027-07-01').length, 0);
  assert.equal(find([t('Order labels', '2025-07-01'), t('Order labels', '2026-07-01', 'Appraisers')], '2027-07-01').length, 0);
  assert.equal(find([t('Order labels', '2025-07-01'), t('Measure cabin', '2026-07-01')], '2027-07-01').length, 0);
});

test('weekly and monthly rhythms are spotted', () => {
  const weekly = ['2026-06-01', '2026-06-08', '2026-06-15', '2026-06-22'].map(d => t('Enter deeds', d));
  assert.equal(find(weekly, '2026-06-27')[0].every, 'week');
  const monthly = ['2026-03-05', '2026-04-05', '2026-05-06'].map(d => t('Send sales file', d));
  assert.equal(find(monthly, '2026-06-02')[0].every, 'month');
});

test('no prompt once answered, muted, already created, or already repeating', () => {
  const h = [t('Order labels', '2025-07-08'), t('Order labels', '2026-07-08')];
  const [p] = find(h, '2027-07-01');
  assert.equal(find(h, '2027-07-01', [], { [p.key]: p.expected }).length, 0);
  assert.equal(find(h, '2028-07-01', [], { [p.key]: 'muted' }).length, 0);
  assert.equal(find([...h, t('Order labels', '2027-06-30')], '2027-07-01').length, 0);
  const s = { active: true, every: 'year', template: { title: 'Order labels', team: 'Data Analyst' } };
  assert.equal(find(h, '2027-07-01', [s]).length, 0);
});

test('repeats appear ahead of time and a long gap makes one ticket, not many', () => {
  const s = { id: 1, active: true, every: 'week', nextDue: '2026-06-10' };
  assert.equal(L.dueRepeats([s], '2026-06-06').made.length, 0);
  assert.equal(L.dueRepeats([s], '2026-06-07').made[0].due, '2026-06-10');
  const late = L.dueRepeats([s], '2026-12-01');
  assert.equal(late.made.length, 1);
  assert.equal(L.dueRepeats(late.series, '2026-12-01').made.length, 0);
  assert.equal(L.dueRepeats([{ ...s, active: false }], '2026-12-01').made.length, 0);
});

test('approval rules', () => {
  const k = { status: 'Under Review', needsApproval: true };
  assert.match(L.blockedReason(k, 'Finished', 'Assessors'), /approval first/);
  assert.match(L.blockedReason({ ...k, status: 'Approval' }, 'Finished', 'Appraisers'), /Only an Assessor/);
  assert.equal(L.blockedReason({ ...k, status: 'Approval' }, 'Finished', 'Assessors'), '');
  assert.equal(L.blockedReason({ ...k, needsApproval: false }, 'Finished', 'Appraisers'), '');
  assert.equal(L.nextStatus(k), 'Approval');
});

test('the demo shows a prompt today and in July, whatever day it is opened', () => {
  for (let i = 0, day = '2026-12-30'; i < 366; i++, day = L.addDays(day, 1)) {
    const d = Demo.build(day);
    assert.ok(find(d.tickets, day, d.series).some(p => p.every === 'month'), 'monthly prompt on ' + day);
    let july = day.slice(0, 4) + '-07-01';
    if (july <= day) july = L.addMonths(july, 12);
    assert.ok(find(d.tickets, july, d.series).some(p => /new construction/.test(p.source.title)), `July prompt from ${day}`);
  }
});

test('a yearly job skipped once is asked about the year after', () => {
  const h = [t('Order labels', '2024-07-08'), t('Order labels', '2025-07-08')];
  assert.equal(find(h, '2027-07-01').length, 1);
});

test('analysis counts finished tickets per person, on-time work and days in each column', () => {
  const h = (...m) => m.map(([date, to]) => ({ date, what: 'Moved to ' + to }));
  const list = [
    { assignee: 'A', status: 'Finished', created: '2026-06-01', finished: '2026-06-10', due: '2026-06-10',
      history: h(['2026-06-02', 'In Progress'], ['2026-06-06', 'Under Review'], ['2026-06-10', 'Finished']) },
    { assignee: 'A', status: 'Finished', created: '2026-06-01', finished: '2026-06-12', due: '2026-06-11', history: h(['2026-06-12', 'Finished']) },
    { assignee: 'B', status: 'Finished', created: '2026-01-01', finished: '2026-01-05', due: '', history: [] },
    { assignee: '', status: 'Created', created: '2026-06-01', finished: null, due: '', history: [] },
  ];
  const a = L.analyze(list, [{ name: 'B' }, { name: 'A' }], 30, '2026-06-15');
  assert.deepEqual(a.rows.map(r => [r.name, r.finished, r.open]), [['A', 2, 0], ['', 0, 1], ['B', 0, 0]]);
  assert.deepEqual([a.finished, a.days, a.onTime, a.dated], [2, 10, 1, 2]);
  assert.deepEqual(L.stageDays(list[0]), { Created: 1, 'In Progress': 4, 'Under Review': 4 });
  assert.equal(a.stages[1].days, 4);
  assert.equal(a.stages[3].days, null);
});

test('demo examples for the Analysis page never look like a repeating job', () => {
  const day = '2026-12-30';
  for (let i = 0; i < 366; i += 3) assert.equal(find(Demo.recent(day), L.addDays(day, i)).length, 0);
});

test('the approver is read from the history, and only while the ticket is finished', () => {
  const history = [{ who: 'A', what: 'Moved to Approval' }, { who: 'M', what: 'Approved, moved to Finished' }, { who: 'A', what: 'Changed title' }];
  assert.equal(L.approvedBy({ status: 'Finished', history }), 'M');
  assert.equal(L.approvedBy({ status: 'Under Review', history }), '');
  assert.equal(L.approvedBy({ status: 'Finished', history: [{ who: 'A', what: 'Moved to Finished' }] }), '');
});

test('leaving Approval backwards needs a note, and the flag clears when it goes up again', () => {
  const k = { status: 'Approval', history: [] };
  assert.ok(L.needsNote(k, 'In Progress'));
  assert.ok(!L.needsNote(k, 'Finished') && !L.needsNote(k, 'Approval') && !L.needsNote({ status: 'Under Review' }, 'In Progress'));
  k.history.push({ what: 'Sent back, moved to In Progress', note: 'Fix it' }, { what: 'Moved to Under Review' });
  assert.ok(L.waitingOnFix(k));
  k.history.push({ what: 'Moved to Approval' });
  assert.ok(!L.waitingOnFix(k));
  assert.equal(L.sendBacks(k).length, 1);
});
