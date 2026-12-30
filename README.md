# Ticket Board (demo)

A simple ticket board for an assessor's office. **[Open the demo](https://eesterlein.github.io/assessor-ticket-board/)**

Every person and ticket is made up. Changes are saved only in the visitor's own browser, so each person who
opens the demo has their own copy.

## What it does

- **Tickets move through columns:** Created, In Progress, Under Review, Approval, Finished. Drag a ticket, press the
  button on it, or use the left and right arrow keys. On a touch screen, press and hold to pick a ticket up.
- **Urgency is set right away:** High, Medium or Low, shown on the ticket's stub.
- **Tickets go to a team, not a person.** Whoever presses Start gets their name on the ticket. Moving it back to
  Created takes the name off so someone else can start it.
- **A tab for each team:** Data Analyst, Appraisers, Title Admins and Assessors, with a count for each person.
- **Approval:** a ticket marked "needs approval" can only be finished by an Assessor, and the ticket shows
  who approved it. An Assessor can also send it back with a note, which shows when the ticket is opened.
- **Analysis:** who has finished the most tickets, how long tickets take, how many were on time, and which column
  they sit in longest. Filter by time and team.
- **Repeats:** every week, month, 3 months or year. The next ticket creates itself ahead of its due date.
- **Reminders from patterns:** if a similar ticket shows up around the same time in two years, or on a steady weekly,
  monthly or quarterly rhythm, the board asks whether to create it again. It compares titles, teams and dates.
  No AI is involved.

## Showing it to someone

1. Drag a ticket across the board.
2. Press **Jump to July** to see the board remember a job from the last two Julys.
3. Change **You are** to someone who isn't an Assessor, then try to approve a ticket.
4. Press **Start over** when you're done.

## Files

```
index.html     the page
styles.css     how it looks
app.js         drawing, dragging and the ticket form
logic.js       the rules: moves, repeats, pattern spotting
demo-data.js   made-up people and tickets
tests/         tests for the rules (run: node --test)
```

There is nothing to install or build. This is a demo, not a shared system: a real version would need a server,
staff sign-in and backups.

When you change a `.css` or `.js` file, raise the `?v=` number in `index.html` so browsers load the new copy.
