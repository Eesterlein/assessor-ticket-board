# Ticket Board (demo)

A simple ticket board for an assessor's office. **[Open the demo](https://eesterlein.github.io/assessor-ticket-board/)**

Every person and ticket is made up. Changes are saved only in the visitor's own browser, so each person who
opens the demo has their own copy.

## How a ticket moves

| Column | What happens |
|---|---|
| **Created** | The ticket belongs to a team. Nobody's name is on it yet. |
| **In Progress** | Someone pressed **Start**, and their name went on the ticket. |
| **Under Review** | The work is being checked. From here it finishes, or goes to Approval if it needs one. |
| **Approval** | An Assessor approves it or sends it back with a note. |
| **Finished** | Done. If it was approved, the ticket shows who approved it. |

Drag a ticket, press the button on it, or use the left and right arrow keys. On a touch screen, press and hold to
pick a ticket up. Every move can be undone for a few seconds.

## The rules

**Creating**
- A ticket needs a title, a team and an urgency: High, Medium or Low. The urgency shows on the ticket's stub.
- A due date, steps, notes, a repeat and "needs approval" are optional.

**Starting**
- Tickets go to a team, never to a person.
- Anyone can start any ticket on any team. Whoever starts it gets their name on it and keeps the credit.
- To hand a ticket off, move it back to Created. That takes the name off so someone else can start it.

**Approving**
- A ticket marked "needs approval" can't skip the Approval column.
- Only Assessors can approve. The approver's name shows on the ticket and in History.

**Sending back**
- Assessors can press **Send back** to return a ticket to In Progress. The same person stays on it.
- A note saying what needs to change is required. Dragging a ticket back out of Approval asks for one too.
- The board only says "Sent back". The note, who wrote it and the date show when the ticket is opened.

## The pages

- **Board:** a tab for each team (Data Analyst, Appraisers, Title Admins, Assessors) or Everyone. Press a person's name
  to see only their tickets. Finished shows the newest five from the last 30 days.
- **Analysis:** who has finished the most tickets, split by urgency, with a "Crushing it" stamp for the top person.
  Also typical time to finish, how many were on time, and how long tickets sit in each column. Filter by time and team.
- **Repeats:** every ticket that repeats, and any reminders that were turned off.
- **History:** every finished ticket, with search.

Opening a ticket also shows a log of what happened to it, who did it and when.

## Repeats and reminders

**Repeats** are ones you choose. The next ticket creates itself before it is due, with the same steps and no name on it:

| Repeat | Appears before it is due |
|---|---|
| Every week | 3 days |
| Every month | 7 days |
| Every 3 months | 14 days |
| Every year | 21 days |

**Reminders** are ones the board notices. It asks whether to create a ticket again when the same team has had a similar one:
- around the same time of year (within about 3 weeks) in at least two years, or
- on a steady rhythm: four in a row weekly, or three in a row monthly or every 3 months.

You can create it now, make it repeat, skip it this time, or stop being asked. The board compares titles, teams and
dates. No AI is involved.

## Showing it to someone

1. Press **Start** on a ticket in Created and watch the name appear.
2. Drag a ticket across the board.
3. Press **Send back** on the ticket in Approval, write a note, then open the ticket to see it.
4. Change **You are** to someone who isn't an Assessor and try to approve a ticket.
5. Open **Analysis** to see who is finishing tickets.
6. Press **Jump to July** to see the board remember a job from the last two Julys.
7. Press **Start over** when you're done.

## Files

```
index.html     the page
styles.css     how it looks
app.js         the pages, dragging and the ticket form
logic.js       the rules: moves, approvals, repeats, pattern spotting, analysis
demo-data.js   made-up people and tickets
tests/         tests for the rules (run: node --test)
```

There is nothing to install or build. This is a demo, not a shared system: a real version would need a server,
staff sign-in and backups.

When you change a `.css` or `.js` file, raise the `?v=` number in `index.html` so browsers load the new copy.
