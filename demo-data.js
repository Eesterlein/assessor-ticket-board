/* Made-up people and tickets for the demo. Nothing here is real county data. */
(function (root) {
  'use strict';
  const L = typeof module !== 'undefined' && module.exports ? require('./logic.js') : root.Logic;

  const PEOPLE = [
    { name: 'Morgan Hale', team: 'Assessors' }, { name: 'Casey Lund', team: 'Assessors' },
    { name: 'Jordan Pike', team: 'Data Analyst' },
    { name: 'Riley Stone', team: 'Appraisers' }, { name: 'Sam Ortega', team: 'Appraisers' }, { name: 'Alex Winter', team: 'Appraisers' },
    { name: 'Taylor Brooks', team: 'Title Admins' }, { name: 'Jamie Cole', team: 'Title Admins' },
  ];

  // title, team, urgency, person (once started), column, created (days ago), due (days ahead), needs approval, checklist, notes
  const OPEN = [
    ['Check sales with missing prices', 'Data Analyst', 'High', 'Jordan Pike', 'In Progress', 4, 2, false, ['*Pull the list', 'Look up each sale', 'Send leftovers to Title'], 'Twelve sales came through with a zero price.'],
    ['Map of new subdivisions', 'Data Analyst', 'Low', '', 'Created', 2, 20, false, [], ''],
    ['Update the neighborhood summary report', 'Data Analyst', 'Medium', 'Jordan Pike', 'Under Review', 9, 5, false, ['*Refresh the numbers', '*Fix the chart labels', 'Second look from an appraiser'], ''],
    ['Field check: garage addition on Demo Lane', 'Appraisers', 'Medium', 'Riley Stone', 'In Progress', 6, 4, false, ['*Call the owner', 'Measure', 'Photos'], ''],
    ['Review ag land classification request', 'Appraisers', 'High', 'Sam Ortega', 'Approval', 11, 1, true, ['*Site visit', '*Write up the findings'], 'Ready for an Assessor to sign off.'],
    ['Re-measure cabin on Sample Creek Road', 'Appraisers', 'Low', '', 'Created', 1, 25, false, [], ''],
    ['Photos for the commercial strip', 'Appraisers', 'Low', '', 'Created', 3, 30, false, [], ''],
    ['Fix owner name on split parcel', 'Title Admins', 'High', 'Taylor Brooks', 'Under Review', 3, 1, false, ['*Read the deed', '*Correct the record', 'Second person checks it'], ''],
    ['Enter deeds recorded this week', 'Title Admins', 'Medium', 'Jamie Cole', 'In Progress', 2, 3, false, [], ''],
    ['Answer exemption question from the front desk', 'Title Admins', 'Medium', '', 'Created', 0, 6, false, [], ''],
    ['Draft the office budget request', 'Assessors', 'High', 'Morgan Hale', 'In Progress', 8, 7, true, ['*Last year\'s numbers', 'Training costs', 'Software costs'], ''],
    ['Update the public counter handout', 'Assessors', 'Low', 'Casey Lund', 'Under Review', 12, 14, true, [], ''],
    ['Clean up duplicate mailing addresses', 'Data Analyst', 'Medium', 'Jordan Pike', 'Finished', 13, -3, false, [], ''],
    ['Scan old property cards, box 4', 'Title Admins', 'Low', 'Jamie Cole', 'Finished', 18, -5, false, [], ''],
  ];

  // Finished over the last three months, for the Analysis page.
  // title, team, urgency, person, finished (days ago), days in each column (last is Approval, if any), days early (minus = late)
  const RECENT = [
    ['Match permits to parcels', 'Data Analyst', 'High', 'Jordan Pike', 4, [1, 3, 2], 2],
    ['Fix the broken map layer', 'Data Analyst', 'High', 'Jordan Pike', 9, [0, 2, 1], 1],
    ['Chart condo sale prices', 'Data Analyst', 'Low', 'Jordan Pike', 16, [3, 5, 3], 4],
    ['Audit acreage totals', 'Data Analyst', 'Medium', 'Jordan Pike', 24, [2, 4, 4], 0],
    ['Speed up the comparable search', 'Data Analyst', 'Medium', 'Jordan Pike', 37, [4, 6, 3], -2],
    ['Label unnamed roads', 'Data Analyst', 'Low', 'Jordan Pike', 52, [5, 3, 2], 6],
    ['Merge two vacant land spreadsheets', 'Data Analyst', 'Medium', 'Jordan Pike', 68, [1, 4, 5], 1],
    ['Inspect barn conversion', 'Appraisers', 'High', 'Riley Stone', 3, [1, 4, 3], 1],
    ['Value the new coffee shop', 'Appraisers', 'Medium', 'Riley Stone', 12, [2, 6, 4, 2], 0],
    ['Sketch duplex floor plan', 'Appraisers', 'Low', 'Riley Stone', 21, [3, 3, 2], 5],
    ['Confirm basement finish with owner', 'Appraisers', 'Medium', 'Riley Stone', 29, [1, 5, 3], 2],
    ['Drive the north valley route', 'Appraisers', 'Medium', 'Riley Stone', 45, [2, 7, 4], -1],
    ['Storage unit income review', 'Appraisers', 'High', 'Riley Stone', 71, [0, 5, 5, 3], 1],
    ['Rate condition of older motels', 'Appraisers', 'Medium', 'Sam Ortega', 7, [3, 8, 5], -3],
    ['Check irrigated acres', 'Appraisers', 'High', 'Sam Ortega', 26, [1, 6, 4, 2], 1],
    ['Visit burned cabin site', 'Appraisers', 'High', 'Sam Ortega', 58, [0, 2, 2], 2],
    ['Measure deck on Example Avenue', 'Appraisers', 'Low', 'Alex Winter', 10, [4, 3, 3], 7],
    ['Document greenhouse construction', 'Appraisers', 'Medium', 'Alex Winter', 33, [2, 5, 4], 0],
    ['Compare gravel pit leases', 'Appraisers', 'Medium', 'Alex Winter', 62, [3, 7, 5], -2],
    ['Correct legal description typo', 'Title Admins', 'High', 'Jamie Cole', 2, [0, 1, 2], 1],
    ['Process trust transfer', 'Title Admins', 'Medium', 'Jamie Cole', 8, [1, 2, 3], 2],
    ['Return unsigned forms', 'Title Admins', 'Low', 'Jamie Cole', 19, [2, 2, 1], 5],
    ['Combine adjoining lots', 'Title Admins', 'Medium', 'Jamie Cole', 31, [2, 4, 3], 1],
    ['Resolve missing grantor', 'Title Admins', 'High', 'Jamie Cole', 48, [0, 3, 2], 0],
    ['Track down returned mail', 'Title Admins', 'Medium', 'Taylor Brooks', 6, [1, 3, 3], 1],
    ['Record boundary line adjustment', 'Title Admins', 'High', 'Taylor Brooks', 15, [1, 3, 4], -1],
    ['Verify senior exemption paperwork', 'Title Admins', 'Medium', 'Taylor Brooks', 40, [2, 3, 3, 2], 3],
    ['Sort mineral interest cards', 'Title Admins', 'Low', 'Taylor Brooks', 66, [4, 5, 2], 4],
    ['Rewrite the phone script', 'Assessors', 'Low', 'Casey Lund', 14, [3, 4, 3], 3],
    ['Schedule staff training day', 'Assessors', 'Medium', 'Casey Lund', 43, [2, 3, 2], 2],
    ['Prepare the commissioner briefing', 'Assessors', 'High', 'Morgan Hale', 11, [0, 3, 2, 1], 1],
    ['Choose a new plotter', 'Assessors', 'Low', 'Morgan Hale', 55, [5, 6, 3], 0],
  ];
  function recent(today) {
    return RECENT.map(([title, team, urgency, assignee, ago, days, early]) => {
      const finished = L.addDays(today, -ago);
      let date = L.addDays(finished, -days.reduce((a, b) => a + b, 0));
      const created = date, history = [{ date, who: assignee, what: 'Created the ticket' }];
      days.forEach((n, i) => {
        date = L.addDays(date, n);
        const last = i === days.length - 1, approved = last && i === 3;
        history.push({ date, who: approved ? 'Morgan Hale' : assignee, what: (approved ? 'Approved, moved to ' : 'Moved to ') + (last ? 'Finished' : L.STATUSES[i + 1]) });
      });
      return { title, team, urgency, assignee, status: 'Finished', created, finished, due: L.addDays(finished, early), notes: '', checklist: [],
        needsApproval: days.length === 4, seriesId: null, history };
    });
  }

  // Yearly jobs, by month and day. Each gets a finished ticket in the last two years, a few days apart.
  const YEARLY = [
    ['01-12', 'Order supplies for the mailing season', 'Assessors', 'Low', 'Casey Lund', ['Envelopes', 'Labels', 'Postage']],
    ['02-15', 'Test the notice layout', 'Data Analyst', 'Medium', 'Jordan Pike', ['Print samples', 'Check the addresses', 'Get sign-off']],
    ['04-14', 'Set up the counter schedule for protests', 'Assessors', 'Medium', 'Morgan Hale', ['Ask for days off', 'Post the schedule']],
    ['07-10', 'Export the new construction list', 'Data Analyst', 'High', 'Jordan Pike', ['Run the export', 'Compare to permits', 'Send to the appraisers']],
    ['09-08', 'Plan the fall field inspections', 'Appraisers', 'Medium', 'Riley Stone', ['Split up the areas', 'Check the vehicles']],
    ['11-05', 'Archive finished files', 'Title Admins', 'Low', 'Jamie Cole', ['Pull the files', 'Label the boxes']],
  ];

  // Builds the starting board around whatever day the demo is opened.
  function build(today) {
    const tickets = [];
    let id = 1001;
    const add = t => tickets.push(Object.assign({ id: id++, notes: '', checklist: [], needsApproval: false, seriesId: null, finished: null, history: [] }, t));
    const past = (title, team, urgency, assignee, list, created) => {
      const finished = L.addDays(created, 6);
      add({ title, team, urgency, assignee, status: 'Finished', created, due: L.addDays(created, 8), finished,
        checklist: list.map(text => ({ text, done: true })),
        history: [{ date: created, who: assignee, what: 'Created the ticket' }, { date: L.addDays(created, 1), who: assignee, what: 'Moved to In Progress' },
          { date: L.addDays(created, 4), who: assignee, what: 'Moved to Under Review' }, { date: finished, who: assignee, what: 'Moved to Finished' }] });
    };

    for (const [md, title, team, urgency, who, list] of YEARLY) {
      let last = today.slice(0, 4) + '-' + md;
      // Always leave the next one ahead of today, so there is something to be reminded about.
      if (L.daysBetween(last, today) < 30) last = L.addMonths(last, -12);
      past(title, team, urgency, who, list, L.addDays(L.addMonths(last, -12), 3));
      past(title, team, urgency, who, list, last);
    }
    // A monthly habit nobody has set up as a repeat yet; the next one is due in two days.
    for (const back of [3, 2, 1]) {
      past('Send the sales file to the state', 'Data Analyst', 'Medium', 'Jordan Pike', ['Run the file', 'Check the totals', 'Send it'],
        L.addMonths(L.addDays(today, 2), -back));
    }
    recent(today).forEach(add);
    tickets.sort((a, b) => (a.created < b.created ? -1 : 1)).forEach((t, i) => { t.id = 1001 + i; });

    for (const [title, team, urgency, assignee, status, ago, ahead, needsApproval, list, notes] of OPEN) {
      const created = L.addDays(today, -ago), due = L.addDays(today, ahead);
      const history = [{ date: created, who: assignee || 'Morgan Hale', what: 'Created the ticket' }];
      if (status === 'Finished') history.push({ date: L.addDays(created, 2), who: assignee, what: 'Moved to In Progress' }, { date: L.addDays(created, 8), who: assignee, what: 'Moved to Under Review' });
      if (status !== 'Created') history.push({ date: L.addDays(today, -Math.min(ago, 1)), who: assignee, what: 'Moved to ' + status });
      if (title === 'Draft the office budget request') {
        history.push({ date: L.addDays(today, -1), who: assignee, what: 'Moved to Approval' },
          { date: today, who: 'Casey Lund', what: 'Sent back, moved to In Progress', note: 'The training costs are missing. Please add them and send it back to me.' });
      }
      add({ title, team, urgency, assignee, status, created, due, needsApproval, notes, history,
        finished: status === 'Finished' ? L.addDays(today, -1) : null,
        checklist: list.map(x => ({ text: x.replace(/^\*/, ''), done: x[0] === '*' })) });
    }

    const weekly = tickets.find(t => t.title === 'Enter deeds recorded this week');
    weekly.seriesId = 1;
    const series = [{ id: 1, every: 'week', nextDue: L.addDays(weekly.due, 7), anchorDay: null, active: true,
      template: { title: weekly.title, team: weekly.team, urgency: weekly.urgency, notes: '', needsApproval: false, checklist: [] } }];

    return { version: 3, today: null, viewer: 'Morgan Hale', tickets, series, answers: {}, nextId: id, nextSeries: 2 };
  }

  const api = { PEOPLE, build, recent };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Demo = api;
})(typeof self !== 'undefined' ? self : this);
