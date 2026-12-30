/* The page: drawing the board, dragging tickets, and the ticket form. The rules live in logic.js. */
(function () {
  'use strict';
  const L = Logic, KEY = 'ticket-board-demo-v1';
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const realToday = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  // ---------- saved state ----------
  let state = load();
  let ui = { view: 'Board', tab: 'Everyone', person: null, search: '', range: 90, team: '' };
  let landed = null; // ticket to highlight on the next draw

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && s.version === 3) return s;
      if (s && s.version === 1) { // saved before the Analysis page: keep that board, add the finished examples
        Demo.recent(s.today || realToday()).forEach(t => s.tickets.push(Object.assign({ id: s.nextId++ }, t)));
        s.version = 2;
      }
      if (s && s.version === 2) { // saved when tickets were still given to a person up front
        s.tickets.forEach(t => { if (t.status === 'Created') t.assignee = ''; });
        s.version = 3;
        return s;
      }
    } catch { /* unreadable or blocked storage: start fresh */ }
    return Demo.build(realToday());
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* still works until the page closes */ } }
  const snapshot = () => JSON.stringify(state);

  const today = () => state.today || realToday();
  const me = () => Demo.PEOPLE.find(p => p.name === state.viewer) || Demo.PEOPLE[0];
  const ticketById = id => state.tickets.find(t => t.id === id);
  const teamOf = name => (Demo.PEOPLE.find(p => p.name === name) || {}).team;
  const log = (t, what) => t.history.push({ date: today(), who: me().name, what });

  function day(s, withYear) {
    const opts = { month: 'short', day: 'numeric', timeZone: 'UTC' };
    if (withYear || s.slice(0, 4) !== today().slice(0, 4)) opts.year = 'numeric';
    return new Date(s + 'T00:00:00Z').toLocaleDateString('en-US', opts);
  }

  // ---------- changes ----------
  function addTicket(fields) {
    const t = Object.assign({ id: state.nextId++, title: '', team: 'Data Analyst', urgency: 'Medium', assignee: '', status: 'Created',
      created: today(), due: '', finished: null, notes: '', checklist: [], needsApproval: false, seriesId: null, history: [] }, fields);
    state.tickets.unshift(t);
    return t;
  }

  const templateOf = t => ({ title: t.title, team: t.team, urgency: t.urgency, notes: t.notes,
    needsApproval: t.needsApproval, checklist: t.checklist.map(c => ({ text: c.text, done: false })) });
  const fromTemplate = tpl => Object.assign({}, tpl, { assignee: '', checklist: tpl.checklist.map(c => ({ text: c.text, done: false })) });

  function setRepeat(t, every) {
    const s = state.series.find(s => s.id === t.seriesId && s.active);
    if (!every) { if (s) s.active = false; t.seriesId = null; return; }
    const from = t.due || today();
    if (s) {
      s.template = templateOf(t);
      if (s.every !== every) Object.assign(s, { every, anchorDay: +from.slice(8), nextDue: L.nextDate(from, every, +from.slice(8)) });
      return;
    }
    t.seriesId = state.nextSeries++;
    state.series.push({ id: t.seriesId, every, active: true, anchorDay: +from.slice(8), nextDue: L.nextDate(from, every, +from.slice(8)), template: templateOf(t) });
  }

  function runRepeats() {
    const { made, series } = L.dueRepeats(state.series, today());
    state.series = series;
    for (const m of made) {
      const t = addTicket(Object.assign(fromTemplate(m.series.template), { due: m.due, seriesId: m.series.id }));
      t.history.push({ date: today(), who: 'Ticket Board', what: 'Created from a repeat (' + L.REPEATS[m.series.every].label.toLowerCase() + ')' });
    }
    if (made.length) save();
    return made.length;
  }

  // Puts a ticket in a column, just before another ticket (or last). Returns false if the rules say no.
  function moveTicket(id, to, beforeId, note) {
    const t = ticketById(id), why = L.blockedReason(t, to, me().team);
    if (why) { toast(why + '.'); return false; }
    if (L.needsNote(t, to) && !note) { save(); draw(); askWhy(t, to, beforeId); return false; }
    const undo = snapshot(), from = t.status;
    if (to === 'Finished') beforeId = topOf(to); // newest finished work stays on top, whatever the drop spot
    if (beforeId === id) return true;
    state.tickets.splice(state.tickets.indexOf(t), 1);
    const at = beforeId == null ? -1 : state.tickets.findIndex(x => x.id === beforeId);
    if (at < 0) state.tickets.push(t); else state.tickets.splice(at, 0, t);
    if (from !== to) {
      t.status = to;
      t.finished = to === 'Finished' ? today() : null;
      if (to === 'Approval') t.needsApproval = true;
      // A ticket belongs to its team until someone starts it. Moving it back to Created hands it back.
      const starting = to !== 'Created' && !t.assignee;
      if (starting) t.assignee = me().name;
      if (to === 'Created') t.assignee = '';
      log(t, (note ? 'Sent back, moved to ' : starting ? 'Started, moved to ' : from === 'Approval' && to === 'Finished' ? 'Approved, moved to ' : 'Moved to ') + to);
      if (note) t.history[t.history.length - 1].note = note;
      toast(note ? `No. ${t.id} sent back to ${to} with your note.` : L.approvedBy(t) ? `No. ${t.id} approved by ${me().name}.` : starting ? `${me().name} started No. ${t.id}.` : to === 'Created' ? `No. ${t.id} is back with ${t.team}.` : `No. ${t.id} moved to ${to}.`, undo);
    }
    landed = id;
    save(); draw();
    return true;
  }
  function askWhy(t, to, beforeId) {
    const d = $('dialog');
    d.innerHTML = `<form novalidate><h2 id="dialog-title">Send No. ${t.id} back to ${to}?</h2><p>${esc(t.title)}</p>
      <label class="field"><span>What needs to change before it can be approved?</span><textarea name="why" rows="4" maxlength="1000"></textarea><small>People see this note when they open the ticket.</small></label>
      <p class="error" role="alert"></p>
      <div class="buttons"><span class="gap"></span><button type="button" class="plain" id="cancel">Cancel</button><button type="submit" class="primary">Send back</button></div></form>`;
    const f = d.querySelector('form');
    $('cancel').onclick = () => d.close();
    f.onsubmit = e => {
      e.preventDefault();
      const why = f.elements.why.value.trim();
      if (!why) { d.querySelector('.error').textContent = 'Write a short note so the team knows what to fix.'; f.elements.why.focus(); return; }
      d.close();
      moveTicket(t.id, to, beforeId, why);
    };
    d.showModal();
    f.elements.why.focus();
  }
  const topOf = status => { const f = state.tickets.find(t => t.status === status); return f ? f.id : null; };

  // ---------- messages ----------
  let toastTimer;
  function toast(text, undo) {
    clearTimeout(toastTimer);
    $('toast').innerHTML = `<span>${esc(text)}</span>` + (undo ? '<button type="button">Undo</button>' : '');
    if (undo) $('toast').querySelector('button').onclick = () => { state = JSON.parse(undo); save(); $('toast').innerHTML = ''; draw(); };
    toastTimer = setTimeout(() => { $('toast').innerHTML = ''; }, undo ? 7000 : 4500);
  }

  // ---------- drawing ----------
  const inTab = t => ui.tab === 'Everyone' || t.team === ui.tab;
  const isOpen = t => t.status !== 'Finished';
  const onBoard = t => isOpen(t) || L.daysBetween(t.finished, today()) <= 30;

  function draw() {
    $('views').innerHTML = ['Board', 'Analysis', 'Repeats', 'History'].map(v =>
      `<button type="button" data-view="${v}"${ui.view === v ? ' aria-current="page"' : ''}>${v}</button>`).join('');
    $('viewer').innerHTML = L.TEAMS.map(team => `<optgroup label="${team}">` + Demo.PEOPLE.filter(p => p.team === team)
      .map(p => `<option${p.name === state.viewer ? ' selected' : ''}>${p.name}</option>`).join('') + '</optgroup>').join('');
    $('demo-date').value = today();
    $('tip').hidden = true;
    const old = document.querySelector('.board'), scroll = old ? old.scrollLeft : 0;
    $('main').innerHTML = ui.view === 'Board' ? boardView() : `<div class="surface"><div class="page">${{ Analysis: analysisView, Repeats: repeatsView, History: historyView }[ui.view]()}</div></div>`;
    const board = document.querySelector('.board');
    if (board) board.scrollLeft = scroll;
    landed = null;
  }

  function boardView() {
    const open = state.tickets.filter(isOpen);
    const tabs = ['Everyone', ...L.TEAMS].map(t =>
      `<button type="button" role="tab" data-tab="${t}" aria-selected="${ui.tab === t}">${t}<span class="n">${open.filter(x => t === 'Everyone' || x.team === t).length}</span></button>`).join('');
    const mine = open.filter(inTab);
    const people = Demo.PEOPLE.filter(p => ui.tab === 'Everyone' || p.team === ui.tab || mine.some(t => t.assignee === p.name));
    const chip = (key, label, n) => `<button type="button" data-person="${esc(key)}" aria-pressed="${ui.person === key}">${esc(label)}<b>${n}</b></button>`;
    const unassigned = mine.filter(t => !t.assignee).length;
    const chips = people.map(p => chip(p.name, p.name, mine.filter(t => t.assignee === p.name).length)).join('') +
      (unassigned || ui.person === '' ? chip('', 'Not started', unassigned) : '');
    const shown = state.tickets.filter(t => inTab(t) && onBoard(t) && (ui.person === null || t.assignee === ui.person));
    const cols = L.STATUSES.map(s => {
      const list = shown.filter(t => t.status === s), fin = s === 'Finished';
      if (fin) list.sort((a, b) => (a.finished < b.finished ? 1 : a.finished > b.finished ? -1 : 0));
      const extra = fin && list.length > 5;
      return `<section class="col" data-status="${s}" aria-label="${s}"><h2>${s}<span>${list.length}</span></h2><p class="why"></p>
        <div class="list">${list.slice(0, fin ? 5 : undefined).map(card).join('') || '<p class="empty">No tickets here.</p>'}</div>${extra ? '<button type="button" class="link more" data-view="History">See all finished tickets</button>' : ''}</section>`;
    }).join('');
    return `<div class="tabs" role="tablist" aria-label="Teams">${tabs}</div><div class="surface">
      ${promptView()}<div class="people" role="group" aria-label="Show one person's tickets">${chips}</div><div class="board">${cols}</div></div>`;
  }

  const approver = (t, before) => { const who = L.approvedBy(t); return who ? before + 'Approved by ' + esc(who) : ''; };

  function card(t) {
    const done = t.status === 'Finished', next = L.nextStatus(t), late = !done && t.due && t.due < today();
    const steps = t.checklist.length ? `${t.checklist.filter(c => c.done).length} of ${t.checklist.length} steps` : '';
    const repeats = t.seriesId && state.series.some(s => s.id === t.seriesId && s.active);
    const small = [steps, repeats ? 'Repeats' : ''].filter(Boolean).join(', ');
    const date = done ? 'Finished ' + day(t.finished) : t.due ? `<span class="${late ? 'late' : ''}">${late ? 'Late, was due' : 'Due'} ${day(t.due)}</span>` : 'No due date';
    const label = next === 'Finished' && t.status === 'Approval' ? 'Approve' : next === 'Finished' ? 'Finish' : { 'In Progress': 'Start', 'Under Review': 'Review', Approval: 'Approval' }[next];
    return `<article class="ticket ${t.urgency}${done ? ' done' : ''}${landed === t.id ? ' landed' : ''}" data-id="${t.id}"><div class="face">
      <div class="stub"><span>${t.urgency}<br>No. ${t.id}</span></div>
      <div class="body"><button type="button" class="open" aria-describedby="keys">${esc(t.title)}</button>
        <div class="meta">${t.assignee ? esc(t.assignee) + (ui.tab === 'Everyone' ? '<br>' + t.team : '') : t.team + '<br>Not started'}${approver(t, '<br>')}</div>
        <div class="foot"><div class="meta">${date}${small ? '<br>' + small : ''}${L.waitingOnFix(t) ? '<br>Sent back' : ''}</div>
        ${done ? '<span class="stamp">Done</span>' : `${t.status === 'Approval' && me().team === L.APPROVER_TEAM ? `<button type="button" class="next" data-back aria-label="Send No. ${t.id} back to In Progress">Send back</button>` : ''}<button type="button" class="next" data-next title="Move to ${next}" aria-label="Move No. ${t.id} to ${next}">${label}</button>`}</div>
      </div></div></article>`;
  }

  const patterns = () => L.findPatterns(state.tickets, state.series, state.answers, today());
  const HOW_OFTEN = { week: 'every week', month: 'every month', quarter: 'every 3 months', year: 'around this time every year' };

  function promptView() {
    const all = patterns().filter(p => ui.tab === 'Everyone' || p.team === ui.tab);
    if (!all.length) return '';
    const p = all[0];
    const dates = p.hits.slice(-3).map(t => day(t.created, p.every === 'year'));
    const list = dates.length > 1 ? dates.slice(0, -1).join(', ') + ' and ' + dates[dates.length - 1] : dates[0];
    return `<section class="prompt" data-key="${esc(p.key)}" aria-label="Reminder"><div><h2>Time for “${esc(p.source.title)}” again?</h2>
      <p>${p.team} had this ticket on ${list}. It seems to come up ${HOW_OFTEN[p.every]}.${all.length > 1 ? ` ${all.length - 1} more after this.` : ''}</p></div>
      <div class="actions"><button type="button" class="primary" data-answer="create">Create it now</button>
      <button type="button" class="plain" data-answer="repeat">${L.REPEATS[p.every].label}, automatically</button>
      <button type="button" class="link" data-answer="skip">Not this time</button><button type="button" class="link" data-answer="mute">Stop asking</button></div></section>`;
  }

  function answerPrompt(key, answer) {
    const p = patterns().find(p => p.key === key);
    if (!p) return;
    const undo = snapshot();
    if (answer === 'mute' || answer === 'skip') {
      state.answers[key] = answer === 'mute' ? 'muted' : p.expected;
      toast(answer === 'mute' ? 'You won\'t be asked about this one again.' : 'Skipped this time.', undo);
    } else {
      const due = p.expected < today() ? today() : p.expected;
      const t = addTicket(Object.assign(fromTemplate(templateOf(p.source)), { due }));
      log(t, 'Created from a reminder, copied from No. ' + p.source.id);
      if (answer === 'repeat') setRepeat(t, p.every);
      state.answers[key] = p.expected;
      landed = t.id;
      toast(`No. ${t.id} created with last time's checklist.` + (answer === 'repeat' ? ' It will repeat on its own.' : ''), undo);
    }
    save(); draw();
  }

  function repeatsView() {
    const on = state.series.filter(s => s.active);
    const muted = Object.keys(state.answers).filter(k => state.answers[k] === 'muted');
    return `<h2>Repeating tickets</h2><p>These create themselves a little before they are due. To add one, pick a repeat when you make or open a ticket.</p>` +
      (on.length ? `<ul class="rows">${on.map(s => `<li><div class="what"><div>${esc(s.template.title)}</div><div class="meta">${s.template.team}</div></div>
        <div class="meta">${L.REPEATS[s.every].label}<br>Next due ${day(s.nextDue)}</div><button type="button" class="plain" data-stop="${s.id}">Stop repeating</button></li>`).join('')}</ul>` : '<p>Nothing repeats yet.</p>') +
      (muted.length ? `<h2>Reminders you turned off</h2><p>The board noticed these but won't ask about them.</p><ul class="rows">${muted.map(k => {
        const [team, w] = k.split('|');
        const t = state.tickets.find(t => t.team === team && L.similar(L.words(t.title), w.split(' ')));
        return `<li><div class="what"><div>${esc(t ? t.title : w)}</div><div class="meta">${esc(team)}</div></div><button type="button" class="plain" data-unmute="${esc(k)}">Ask me again</button></li>`;
      }).join('')}</ul>` : '');
  }

  const RANGES = { 30: 'Last 30 days', 90: 'Last 3 months', 365: 'Last year' };
  const num = n => (n === null ? '–' : String(Math.round(n * 10) / 10));
  const plural = (n, word) => `${num(n)} ${word}${n === 1 ? '' : 's'}`;

  function analysisView() {
    const people = Demo.PEOPLE.filter(p => !ui.team || p.team === ui.team);
    const a = L.analyze(state.tickets.filter(t => !ui.team || t.team === ui.team), people, ui.range, today());
    const best = a.rows.length ? Math.max(...a.rows.map(r => r.finished)) : 0;
    const share = r => (r.dated ? `${r.onTime} of ${r.dated}` : '–');
    const bar = r => L.URGENCIES.map(u => {
      const list = r.tickets.filter(t => t.urgency === u);
      return list.length ? `<span class="seg ${u}" style="width:${list.length / best * 100}%" tabindex="0" data-tip="${esc(`${r.name}, ${u} urgency\n` + list.map(t => t.title).join('\n'))}" aria-label="${list.length} ${u}">${list.length}</span>` : '';
    }).join('');
    const slow = Math.max(0, ...a.stages.map(s => s.days || 0));
    const slowest = a.stages.find(s => s.days === slow);
    return `<h2>Who's finishing tickets</h2><p>Each finished ticket counts for the person who started it.</p>
      <div class="filters"><label>Time <select id="range">${Object.entries(RANGES).map(([k, v]) => `<option value="${k}"${+k === ui.range ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
      <label>Team <select id="team"><option value="">Everyone</option>${L.TEAMS.map(t => `<option${t === ui.team ? ' selected' : ''}>${t}</option>`).join('')}</select></label></div>
      ${!a.finished ? '<p class="empty">No tickets were finished in this time. Try a longer one.</p>' : `
      <dl class="stats"><div><dt>Finished</dt><dd>${a.finished}</dd></div><div><dt>Typical time to finish</dt><dd>${plural(a.days, 'day')}</dd></div><div><dt>Finished on time</dt><dd>${share(a)}</dd></div></dl>
      <div class="legend"><span>Urgency:</span>${L.URGENCIES.map(u => `<span><i class="${u}"></i>${u}</span>`).join('')}</div>
      <div class="scroller"><table class="leaders"><thead><tr><th scope="col">Person</th><th scope="col">Tickets finished</th><th scope="col">Total</th><th scope="col">Typical time</th><th scope="col">On time</th><th scope="col">Open now</th></tr></thead><tbody>
      ${a.rows.filter(r => r.name).map(r => `<tr><th scope="row"><button type="button" class="link" data-who="${esc(r.name)}">${esc(r.name)}</button><div class="meta">${teamOf(r.name) || ''}</div></th>
        <td><div class="bar">${bar(r)}</div>${r.finished === best ? '<span class="stamp">Crushing it</span>' : ''}</td>
        <td class="total">${r.finished}</td><td>${r.days === null ? '–' : plural(r.days, 'day')}</td><td>${share(r)}</td><td>${r.open}</td></tr>`).join('')}</tbody></table></div>
      <h2>Where tickets spend their time</h2><p>Average days in each column before a ticket is finished. ${slow ? `The longest stop is ${slowest.status}.` : ''}</p>
      <div class="stages">${a.stages.map(s => `<div>${s.status}</div><div class="track" tabindex="0" data-tip="${esc(`${s.status}\nBased on ${plural(s.count, 'ticket')}`)}"><span style="width:${slow ? (s.days || 0) / slow * 100 : 0}%"></span></div><div>${s.days === null ? 'No tickets' : plural(Math.round(s.days * 10) / 10, 'day')}</div>`).join('')}</div>`}`;
  }

  // One small tooltip for every chart mark, on hover or keyboard focus.
  function tip(e) {
    const el = e.target.closest && e.target.closest('[data-tip]'), box = $('tip');
    box.hidden = !el;
    if (!el) return;
    box.textContent = el.dataset.tip;
    const r = el.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight;
    box.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + 'px';
    box.style.top = (r.bottom + h + 14 > innerHeight ? r.top - h - 6 : r.bottom + 6) + 'px';
  }
  document.addEventListener('pointerover', tip);
  document.addEventListener('focusin', tip);
  document.addEventListener('scroll', () => { $('tip').hidden = true; }, true);

  function historyView() {
    return `<h2>Finished tickets</h2><p>Every finished ticket stays here. The board uses them to notice what comes up again.</p>
      <input type="search" class="search" id="search" placeholder="Search by title, person or team" aria-label="Search finished tickets" value="${esc(ui.search)}"><div id="results">${historyRows()}</div>`;
  }
  function historyRows() {
    const q = ui.search.trim().toLowerCase();
    const list = state.tickets.filter(t => !isOpen(t) && [t.title, t.assignee, t.team, t.id, approver(t, '')].join(' ').toLowerCase().includes(q))
      .sort((a, b) => (a.finished < b.finished ? 1 : -1));
    return list.length ? `<ul class="rows">${list.map(t => `<li><div class="what"><div>${esc(t.title)}</div><div class="meta">No. ${t.id}, ${t.team}${t.assignee ? ', ' + esc(t.assignee) : ''}${approver(t, '. ')}</div></div>
      <div class="meta">Finished ${day(t.finished, true)}</div><button type="button" class="plain" data-open="${t.id}">Open</button></li>`).join('')}</ul>` : '<p>No finished tickets match.</p>';
  }

  // ---------- ticket form ----------
  function openForm(id) {
    const t = id ? ticketById(id) : { title: '', team: ui.tab === 'Everyone' ? me().team : ui.tab, urgency: '', assignee: '', due: '', notes: '', checklist: [], needsApproval: false, history: [], status: 'Created' };
    const s = state.series.find(s => s.id === t.seriesId && s.active);
    const radios = (name, items, value, cls) => `<div class="choices">${items.map(v => `<label><input type="radio" name="${name}" value="${v}"${cls ? ` class="${v}"` : ''}${v === value ? ' checked' : ''}><span>${v}</span></label>`).join('')}</div>`;
    const d = $('dialog');
    d.innerHTML = `<form novalidate><h2 id="dialog-title">${id ? 'Ticket No. ' + t.id : 'New ticket'}</h2>
      ${L.sendBacks(t).reverse().map(h => `<div class="sentback"><b>Sent back by ${esc(h.who)}, ${day(h.date)}</b><p>${esc(h.note)}</p></div>`).join('')}
      <label class="field"><span>What needs to be done?</span><input type="text" name="title" maxlength="120" value="${esc(t.title)}"></label>
      <fieldset><legend>How urgent is it?</legend>${radios('urgency', L.URGENCIES, t.urgency, true)}</fieldset>
      <fieldset><legend>Team</legend>${radios('team', L.TEAMS, t.team)}<p class="hint">${t.assignee ? t.status === 'Finished' ? `Finished by ${esc(t.assignee)}${approver(t, '. ')}.` : `${esc(t.assignee)} is on this ticket. To hand it off, move it back to Created so someone else can start it.` : 'Anyone on the team can start it. Their name goes on the ticket when they do.'}</p></fieldset>
      ${id ? `<label class="field"><span>Column</span><select name="status">${L.STATUSES.map(x => { const why = L.blockedReason(t, x, me().team); return `<option value="${x}"${x === t.status ? ' selected' : ''}${why ? ' disabled' : ''}>${x}${why ? ' (' + why.toLowerCase() + ')' : ''}</option>`; }).join('')}</select></label>` : ''}
      <label class="field"><span>Due date</span><input type="date" name="due" value="${t.due}"></label>
      <label class="field"><span>Repeat this ticket?</span><select name="every"><option value="">Does not repeat</option>${Object.entries(L.REPEATS).map(([k, r]) => `<option value="${k}"${s && s.every === k ? ' selected' : ''}>${r.label}</option>`).join('')}</select><small id="repeat-note"></small></label>
      <label class="check"><input type="checkbox" name="needsApproval"${t.needsApproval ? ' checked' : ''}><span>Needs an Assessor's approval before it is finished</span></label>
      <div class="field"><span>Steps</span><div class="steps"></div><div><button type="button" class="link" id="add-step">Add a step</button></div></div>
      <label class="field"><span>Notes</span><textarea name="notes" rows="3">${esc(t.notes)}</textarea><small>Link to private records. Don't paste them here.</small></label>
      ${id ? `<details><summary>What has happened</summary><ul class="log">${t.history.map(h => `<li>${day(h.date)}: ${esc(h.what)}${h.who ? ', ' + esc(h.who) : ''}</li>`).join('')}</ul></details>` : ''}
      <p class="error" role="alert"></p>
      <div class="buttons">${id ? '<button type="button" class="link" id="delete">Delete ticket</button>' : '<span class="gap"></span>'}<button type="button" class="plain" id="cancel">Cancel</button><button type="submit" class="primary">${id ? 'Save ticket' : 'Create ticket'}</button></div></form>`;
    const f = d.querySelector('form'), steps = d.querySelector('.steps');

    const note = () => {
      const every = f.elements.every.value, from = f.elements.due.value || today();
      $('repeat-note').textContent = !every ? '' : s && s.every === every ? `Next one is due ${day(s.nextDue)}.` : `Next one is due ${day(L.nextDate(from, every))}, and appears ${L.REPEATS[every].lead} days before.`;
    };
    const addStep = (c, focus) => {
      const row = document.createElement('div');
      row.className = 'row';
      row.innerHTML = `<input type="checkbox" aria-label="Step done"${c.done ? ' checked' : ''}><input type="text" aria-label="Step" maxlength="120" value="${esc(c.text)}"><button type="button" class="link">Remove</button>`;
      row.querySelector('button').onclick = () => row.remove();
      row.querySelector('[type=text]').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); addStep({ text: '', done: false }, true); } };
      steps.append(row);
      if (focus) row.querySelector('[type=text]').focus();
    };
    note();
    t.checklist.forEach(c => addStep(c));
    f.addEventListener('change', note);
    $('add-step').onclick = () => addStep({ text: '', done: false }, true);
    $('cancel').onclick = () => d.close();
    if (id) $('delete').onclick = () => {
      const undo = snapshot();
      state.tickets = state.tickets.filter(x => x.id !== id);
      d.close(); save(); draw(); toast(`No. ${id} deleted.`, undo);
    };

    f.onsubmit = e => {
      e.preventDefault();
      const v = { title: f.elements.title.value.trim(), urgency: f.elements.urgency.value, team: f.elements.team.value,
        due: f.elements.due.value, notes: f.elements.notes.value.trim(), needsApproval: f.elements.needsApproval.checked,
        checklist: [...steps.children].map(r => ({ done: r.children[0].checked, text: r.children[1].value.trim() })).filter(c => c.text) };
      const missing = !v.title ? 'Say what needs to be done.' : !v.urgency ? 'Pick how urgent it is: High, Medium or Low.' : '';
      if (missing) {
        d.querySelector('.error').textContent = missing;
        (v.title ? f.querySelector('[name=urgency]') : f.elements.title).focus();
        return;
      }
      const every = f.elements.every.value, to = id ? f.elements.status.value : null;
      if (id) {
        const why = to !== t.status && L.blockedReason(Object.assign({}, t, v), to, me().team);
        if (why) { d.querySelector('.error').textContent = why + '.'; return; }
        const undo = snapshot();
        const changed = ['title', 'urgency', 'team', 'due', 'needsApproval'].filter(k => t[k] !== v[k]);
        Object.assign(t, v);
        if (changed.length) log(t, 'Changed ' + changed.map(k => ({ needsApproval: 'approval', due: 'due date' }[k] || k)).join(', '));
        setRepeat(t, every);
        d.close();
        if (to !== t.status) moveTicket(id, to, topOf(to));
        else { save(); draw(); toast(`No. ${id} saved.`, undo); }
      } else {
        const undo = snapshot(), n = addTicket(v);
        log(n, 'Created the ticket');
        setRepeat(n, every);
        if (ui.tab !== 'Everyone') ui.tab = n.team;
        ui.view = 'Board'; ui.person = null; landed = n.id;
        d.close(); save(); draw(); toast(`No. ${n.id} created.`, undo);
      }
    };
    d.showModal();
    if (!id) f.elements.title.focus();
  }

  // ---------- dragging (mouse, pen and touch) ----------
  let drag = null, skipClick = false;

  document.addEventListener('pointerdown', e => {
    skipClick = false;
    const el = e.target.closest('.ticket');
    if (!el || drag || e.button !== 0 || e.target.closest('.next')) return;
    drag = { el, id: +el.dataset.id, pointer: e.pointerId, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, active: false };
    // On a touch screen, press and hold to pick up, so a swipe still scrolls.
    if (e.pointerType === 'touch') drag.hold = setTimeout(lift, 220);
  });

  function lift() {
    const r = drag.el.getBoundingClientRect(), t = ticketById(drag.id);
    drag.active = true;
    drag.dx = drag.startX - r.left; drag.dy = drag.startY - r.top;
    drag.ghost = drag.el.cloneNode(true);
    drag.ghost.classList.add('ghost');
    drag.ghost.inert = true;
    drag.ghost.style.width = r.width + 'px';
    document.body.append(drag.ghost);
    drag.el.classList.add('lifted');
    document.body.classList.add('dragging');
    for (const col of document.querySelectorAll('.col')) {
      const why = L.blockedReason(t, col.dataset.status, me().team);
      col.classList.toggle('blocked', !!why);
      col.querySelector('.why').textContent = why;
    }
    follow();
    drag.frame = requestAnimationFrame(autoScroll);
  }

  // Moves the picture under the pointer and the real ticket into the gap where it would land.
  function follow() {
    drag.ghost.style.left = drag.x - drag.dx + 'px';
    drag.ghost.style.top = drag.y - drag.dy + 'px';
    let over = null;
    for (const col of document.querySelectorAll('.col')) {
      const r = col.getBoundingClientRect();
      if (drag.x >= r.left && drag.x <= r.right && drag.y >= r.top - 60 && drag.y <= r.bottom + 60) over = col;
    }
    for (const col of document.querySelectorAll('.col')) col.classList.toggle('over', col === over && !col.classList.contains('blocked'));
    drag.over = over;
    if (!over || over.classList.contains('blocked')) return;
    const list = over.querySelector('.list');
    const before = [...list.querySelectorAll('.ticket')].filter(c => c !== drag.el)
      .find(c => { const r = c.getBoundingClientRect(); return drag.y < r.top + r.height / 2; }) || null;
    if (drag.el.parentNode !== list || drag.el.nextElementSibling !== before) list.insertBefore(drag.el, before);
  }

  function autoScroll() {
    if (!drag || !drag.active) return;
    const edge = 60, board = document.querySelector('.board'), b = board.getBoundingClientRect();
    const push = (pos, lo, hi) => (pos < lo + edge ? -10 : pos > hi - edge ? 10 : 0);
    const sx = push(drag.x, Math.max(b.left, 0), Math.min(b.right, innerWidth)), sy = push(drag.y, 0, innerHeight);
    if (sx && board.scrollWidth > board.clientWidth) board.scrollLeft += sx;
    if (sy) scrollBy(0, sy);
    if (sx || sy) follow();
    drag.frame = requestAnimationFrame(autoScroll);
  }

  document.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.pointer) return;
    drag.x = e.clientX; drag.y = e.clientY;
    if (drag.active) return follow();
    if (Math.hypot(drag.x - drag.startX, drag.y - drag.startY) < 6) return;
    if (drag.hold) { clearTimeout(drag.hold); drag = null; } else lift();
  });

  function endDrag(drop) {
    if (!drag) return;
    clearTimeout(drag.hold);
    const d = drag;
    drag = null;
    if (!d.active) return;
    cancelAnimationFrame(d.frame);
    skipClick = true;
    document.body.classList.remove('dragging');
    const blocked = d.over && d.over.classList.contains('blocked');
    const ok = drop && d.over && !blocked;
    const after = d.el.nextElementSibling;
    const beforeId = after && after.classList.contains('ticket') ? +after.dataset.id : null;
    const status = d.over && d.over.dataset.status;
    if (!ok) draw(); // puts the ticket back where it was
    const target = ok ? d.el : document.querySelector(`.ticket[data-id="${d.id}"]`);
    const r = target.getBoundingClientRect();
    if (!calm.matches) {
      d.ghost.animate([{}, { left: r.left + 'px', top: r.top + 'px', transform: 'none' }], { duration: 140, easing: 'ease-out' }).onfinish = () => d.ghost.remove();
    } else d.ghost.remove();
    if (ok) moveTicket(d.id, status, beforeId);
    else if (drop && blocked) toast(L.blockedReason(ticketById(d.id), status, me().team) + '.');
  }
  document.addEventListener('pointerup', e => { if (drag && e.pointerId === drag.pointer) endDrag(true); });
  document.addEventListener('pointercancel', e => { if (drag && e.pointerId === drag.pointer) endDrag(false); });
  addEventListener('blur', () => endDrag(false));
  document.addEventListener('touchmove', e => { if (drag && drag.active) e.preventDefault(); }, { passive: false });
  document.addEventListener('contextmenu', e => { if (drag) e.preventDefault(); });

  // ---------- clicks and keys ----------
  document.addEventListener('click', e => {
    if (skipClick) { skipClick = false; e.preventDefault(); return; }
    const b = e.target.closest('button'), data = b ? b.dataset : {};
    const el = e.target.closest('.ticket');
    if (el && b && 'next' in data) { const id = +el.dataset.id, to = L.nextStatus(ticketById(id)); return void moveTicket(id, to, topOf(to)); }
    if (el && b && 'back' in data) return void moveTicket(+el.dataset.id, 'In Progress', topOf('In Progress'));
    if (el) return openForm(+el.dataset.id);
    if (!b) return;
    if (data.view) { ui.view = data.view; ui.search = ''; draw(); refocus(`#views [data-view="${data.view}"]`); }
    else if (data.tab) { ui.tab = data.tab; ui.person = null; draw(); refocus(`[data-tab="${data.tab}"]`); }
    else if (data.person !== undefined) { ui.person = ui.person === data.person ? null : data.person; draw(); refocus(`[data-person="${data.person}"]`); }
    else if (data.who) { ui.view = 'History'; ui.search = data.who; draw(); scrollTo(0, 0); }
    else if (data.answer) answerPrompt(b.closest('.prompt').dataset.key, data.answer);
    else if (data.open) openForm(+data.open);
    else if (data.stop) { const undo = snapshot(); state.series.find(s => s.id === +data.stop).active = false; save(); draw(); toast('It will not repeat anymore.', undo); }
    else if (data.unmute) { delete state.answers[data.unmute]; save(); draw(); toast('The board will ask about this again.'); }
  });
  const refocus = sel => { const el = document.querySelector(sel); if (el) el.focus(); };

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && drag) return endDrag(false);
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step || $('dialog').open) return;
    if (e.target.matches('.open')) {
      const id = +e.target.closest('.ticket').dataset.id;
      const to = L.STATUSES[L.STATUSES.indexOf(ticketById(id).status) + step];
      e.preventDefault();
      if (to && moveTicket(id, to, topOf(to))) refocus(`.ticket[data-id="${id}"] .open`);
    } else if (e.target.matches('[role=tab]')) {
      const next = step > 0 ? e.target.nextElementSibling : e.target.previousElementSibling;
      if (next) next.click();
    }
  });

  document.addEventListener('input', e => { if (e.target.id === 'search') { ui.search = e.target.value; $('results').innerHTML = historyRows(); } });
  document.addEventListener('change', e => {
    if (e.target.id === 'range') ui.range = +e.target.value;
    else if (e.target.id === 'team') ui.team = e.target.value;
    else return;
    draw(); refocus('#' + e.target.id);
  });
  $('new').onclick = () => openForm(null);
  $('viewer').onchange = e => { state.viewer = e.target.value; save(); draw(); };

  // ---------- demo controls ----------
  // Open tickets move along with the pretend date, so the board isn't suddenly full of late work.
  function setDate(date) {
    const shift = L.daysBetween(today(), date);
    if (!shift) return;
    for (const t of state.tickets) if (isOpen(t)) {
      t.created = L.addDays(t.created, shift);
      if (t.due) t.due = L.addDays(t.due, shift);
      t.history.forEach(h => { h.date = L.addDays(h.date, shift); });
    }
    state.today = date;
    ui.view = 'Board';
    const n = runRepeats();
    save(); draw();
    toast(`It is now ${day(date, true)}.` + (n ? ` ${n === 1 ? '1 repeating ticket' : n + ' repeating tickets'} created.` : ''));
  }
  $('demo-date').onchange = e => { if (e.target.value) setDate(e.target.value); };
  $('demo-july').onclick = () => {
    let july = today().slice(0, 4) + '-07-01';
    if (july <= today()) july = L.addMonths(july, 12);
    setDate(july);
  };
  $('demo-reset').onclick = () => {
    const undo = snapshot();
    state = Demo.build(realToday());
    ui = { view: 'Board', tab: 'Everyone', person: null, search: '', range: 90, team: '' };
    save(); draw(); toast('Back to the starting tickets.', undo);
  };

  document.body.insertAdjacentHTML('beforeend', '<p id="keys" hidden>Press Enter to open. Press the left or right arrow to move it to another column.</p>');
  runRepeats();
  draw();
})();
