/* Ticket rules with no page code in them: dates, moves, repeats and pattern spotting.
   Loaded as a plain script in the browser and with require() in the tests. */
(function (root) {
  'use strict';

  const STATUSES = ['Created', 'In Progress', 'Under Review', 'Approval', 'Finished'];
  const TEAMS = ['Data Analyst', 'Appraisers', 'Title Admins', 'Assessors'];
  const URGENCIES = ['High', 'Medium', 'Low'];
  const APPROVER_TEAM = 'Assessors';
  const REPEATS = {
    week: { label: 'Every week', lead: 3 },
    month: { label: 'Every month', lead: 7 },
    quarter: { label: 'Every 3 months', lead: 14 },
    year: { label: 'Every year', lead: 21 },
  };

  // ---------- dates: always 'YYYY-MM-DD' strings, so time zones never shift a day ----------
  const DAY = 86400000;
  const toMs = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  const fromMs = ms => new Date(ms).toISOString().slice(0, 10);
  const addDays = (s, n) => fromMs(toMs(s) + n * DAY);
  const daysBetween = (a, b) => Math.round((toMs(b) - toMs(a)) / DAY);
  function addMonths(s, n, anchorDay) {
    const [y, m, d] = s.split('-').map(Number);
    const first = new Date(Date.UTC(y, m - 1 + n, 1));
    const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
    first.setUTCDate(Math.min(anchorDay || d, last));
    return first.toISOString().slice(0, 10);
  }
  // anchorDay keeps a "31st" repeat from sliding to the 28th for good after February.
  function nextDate(date, every, anchorDay) {
    if (every === 'week') return addDays(date, 7);
    return addMonths(date, { month: 1, quarter: 3, year: 12 }[every], anchorDay);
  }

  // ---------- moving tickets ----------
  // Returns '' when the move is allowed, otherwise the reason to show.
  function blockedReason(ticket, to, viewerTeam) {
    if (to !== 'Finished' || ticket.status === 'Finished') return '';
    if (ticket.status === 'Approval') {
      return viewerTeam === APPROVER_TEAM ? '' : 'Only an Assessor can approve';
    }
    return ticket.needsApproval ? 'Needs approval first' : '';
  }

  // The next column for the one-click button.
  function nextStatus(ticket) {
    switch (ticket.status) {
      case 'Created': return 'In Progress';
      case 'In Progress': return 'Under Review';
      case 'Under Review': return ticket.needsApproval ? 'Approval' : 'Finished';
      case 'Approval': return 'Finished';
      default: return null;
    }
  }

  // Who approved a finished ticket, from its history. '' if it finished without approval.
  function approvedBy(t) {
    if (t.status !== 'Finished') return '';
    const last = t.history.filter(h => /moved to /i.test(h.what)).pop();
    return last && last.what.startsWith('Approved') ? last.who : '';
  }

  // Pulling a ticket back out of Approval has to say why.
  const needsNote = (t, to) => t.status === 'Approval' && STATUSES.indexOf(to) < STATUSES.indexOf('Approval');
  const sendBacks = t => t.history.filter(h => h.note);
  // True from the time a ticket is sent back until it goes up for approval again.
  function waitingOnFix(t) {
    const last = t.history.filter(h => h.note || /moved to (Approval|Finished)$/i.test(h.what)).pop();
    return !!(last && last.note);
  }

  // ---------- repeats ----------
  // Missed periods are skipped: after a long gap you get one ticket, not a pile of them.
  function dueRepeats(series, today) {
    const made = [];
    const updated = series.map(s => {
      if (!s.active) return s;
      let next = s.nextDue, due = null;
      while (daysBetween(today, next) <= REPEATS[s.every].lead) {
        due = next;
        next = nextDate(next, s.every, s.anchorDay);
      }
      if (!due) return s;
      made.push({ series: s, due });
      return Object.assign({}, s, { nextDue: next });
    });
    return { made, series: updated };
  }

  // ---------- patterns ----------
  const SKIP = new Set(('a an and the of for to in on from with this that our new all ' +
    'january february march april may june july august september october november december ' +
    'jan feb mar apr jun jul aug sep sept oct nov dec q1 q2 q3 q4 ' +
    'annual yearly monthly weekly quarterly').split(' '));
  function words(title) {
    return [...new Set(title.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/)
      .filter(w => w && !/^\d+(st|nd|rd|th)?$/.test(w) && !SKIP.has(w))
      .map(w => (w.length > 3 && !w.endsWith('ss') ? w.replace(/s$/, '') : w)))];
  }
  function similar(a, b) {
    if (!a.length || !b.length) return false;
    const shared = a.filter(w => b.includes(w)).length;
    return shared / (a.length + b.length - shared) >= 0.6;
  }
  function median(nums) {
    const s = [...nums].sort((a, b) => a - b);
    return s[Math.floor((s.length - 1) / 2)];
  }

  const YEAR_WINDOW = 21; // how close the dates must be, year to year
  const RHYTHMS = [
    { every: 'week', min: 5, max: 9, count: 4, lead: 3 },
    { every: 'month', min: 25, max: 36, count: 3, lead: 7 },
    { every: 'quarter', min: 80, max: 102, count: 3, lead: 14 },
  ];

  function groupTickets(tickets) {
    const groups = [];
    for (const t of [...tickets].sort((a, b) => (a.created < b.created ? -1 : 1))) {
      const w = words(t.title);
      const g = groups.find(g => g.team === t.team && similar(g.words, w));
      if (g) g.tickets.push(t); else groups.push({ team: t.team, words: w, tickets: [t] });
    }
    return groups;
  }

  // Looks at the newest ticket in a group and walks back to matching dates in earlier years.
  function yearly(tickets) {
    const last = tickets[tickets.length - 1];
    const hits = [last];
    for (let back = 1; back <= 10; back++) {
      const target = addMonths(last.created, -12 * back);
      const hit = tickets.find(t => Math.abs(daysBetween(t.created, target)) <= YEAR_WINDOW);
      if (!hit) break;
      hits.unshift(hit);
    }
    if (hits.length < 2) return null;
    // Expected date: the middle of the past dates, all moved to the coming year.
    const moved = hits.map((t, i) => addMonths(t.created, 12 * (hits.length - i)));
    return { every: 'year', lead: YEAR_WINDOW, grace: 21, hits, expected: fromMs(median(moved.map(toMs))) };
  }

  function rhythm(tickets) {
    for (const r of RHYTHMS) {
      const hits = tickets.slice(-r.count);
      if (hits.length < r.count) continue;
      const gaps = hits.slice(1).map((t, i) => daysBetween(hits[i].created, t.created));
      if (!gaps.every(g => g >= r.min && g <= r.max)) continue;
      const last = hits[hits.length - 1].created;
      return { every: r.every, lead: r.lead, grace: r.min, hits, expected: nextDate(last, r.every) };
    }
    return null;
  }

  /* Patterns worth asking about today. answers: { [key]: 'muted' | expected date already answered } */
  function findPatterns(tickets, series, answers, today) {
    const out = [];
    const running = series.filter(s => s.active).map(s => ({ team: s.template.team, words: words(s.template.title) }));
    for (const g of groupTickets(tickets.filter(t => t.created <= today))) {
      if (running.some(r => r.team === g.team && similar(r.words, g.words))) continue;
      const p = rhythm(g.tickets) || yearly(g.tickets);
      if (!p) continue;
      // A yearly job that was skipped once still gets asked about the year after.
      if (p.every === 'year' && daysBetween(today, p.expected) < -p.grace) p.expected = addMonths(p.expected, 12);
      const away = daysBetween(today, p.expected);
      if (away > p.lead || away < -p.grace) continue;
      const key = g.team + '|' + [...g.words].sort().join(' ');
      const answer = answers[key];
      if (answer === 'muted') continue;
      // The expected date can shift by a few days, so an earlier "not this time" still counts.
      if (answer && Math.abs(daysBetween(answer, p.expected)) <= p.lead) continue;
      out.push({ key, team: g.team, every: p.every, expected: p.expected, hits: p.hits, source: p.hits[p.hits.length - 1] });
    }
    return out.sort((a, b) => (a.expected < b.expected ? -1 : 1));
  }

  // ---------- analysis ----------
  // Days spent in each column on the way to Finished, read from the ticket's own history.
  function stageDays(t) {
    const days = {};
    let at = 'Created', since = t.created;
    for (const h of t.history) {
      const m = /moved to (.+)$/i.exec(h.what);
      if (!m || !STATUSES.includes(m[1])) continue;
      if (at !== 'Finished') days[at] = (days[at] || 0) + daysBetween(since, h.date);
      at = m[1]; since = h.date;
    }
    return days;
  }
  function middle(nums) {
    if (!nums.length) return null;
    const s = [...nums].sort((a, b) => a - b), i = s.length >> 1;
    return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2;
  }
  function summarize(done) {
    const dated = done.filter(t => t.due);
    return { finished: done.length, days: middle(done.map(t => daysBetween(t.created, t.finished))),
      dated: dated.length, onTime: dated.filter(t => t.finished <= t.due).length };
  }
  /* Tickets finished in the last `range` days, credited to the person assigned to them. */
  function analyze(tickets, people, range, today) {
    const done = tickets.filter(t => t.status === 'Finished' && t.finished <= today && daysBetween(t.finished, today) < range);
    const names = people.map(p => p.name);
    for (const t of tickets) if (!names.includes(t.assignee) && (done.includes(t) || t.status !== 'Finished')) names.push(t.assignee);
    const rows = names.map(name => {
      const mine = done.filter(t => t.assignee === name);
      return Object.assign({ name, tickets: mine, open: tickets.filter(t => t.assignee === name && t.status !== 'Finished').length }, summarize(mine));
    }).sort((a, b) => b.finished - a.finished || (a.name < b.name ? -1 : 1));
    const stages = STATUSES.slice(0, -1).map(status => {
      const spent = done.map(t => stageDays(t)[status]).filter(d => d !== undefined);
      return { status, count: spent.length, days: spent.length ? spent.reduce((a, b) => a + b, 0) / spent.length : null };
    });
    return Object.assign({ rows, stages }, summarize(done));
  }

  const api = { approvedBy, needsNote, sendBacks, waitingOnFix, stageDays, analyze, STATUSES, TEAMS, URGENCIES, APPROVER_TEAM, REPEATS, addDays, addMonths, daysBetween, nextDate,
    blockedReason, nextStatus, dueRepeats, findPatterns, words, similar };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Logic = api;
})(typeof self !== 'undefined' ? self : this);
