# Usability test script

**Goal**: find where people hesitate or get lost in the prototype.
**Who**: 2 or 3 people who have looked for work recently. 15 minutes each, on a phone if possible.

## Before starting

The end screens (3.1 Created, 3.1 Rescheduled and 3.1 Rejected) are manual copies of 3.1 Detail:
the plugin doesn't generate them. Start Flow 1 at 2.2, and Flows 2 and 3 at 2.1. Turn off the
hotspot hints, because they show where to tap. Then say: "I'm testing the design, not
you. Please think out loud. I won't help while you try, but I'll answer everything at the end."

## Tasks

Read the scenario only. Don't name the buttons or the screens.

1. You applied for a job at Acme Data. Save it so you don't lose track of it. (Flow 1: 2.2 → 4.1 → 3.1 Created)
2. Acme Data moved your interview to Friday at 16:30. Update it. (Flow 2: 2.1 → 3.1 → 5.2 → 3.1 Rescheduled)
3. Acme Data told you they chose someone else. Record it. (Flow 3: 2.1 → 3.1 → 3.3 → 3.1 Rejected)

The prototype uses fixed example data. Record a wrong tap or a question as a finding.

## Record per task

| Person | Task | Completed (yes / with help / no) | Wrong taps | Where they hesitated | Quote |
|---|---|---|---|---|---|
| | | | | | |

## Questions at the end

- What was the hardest part?
- What did you expect to find and didn't?
- What does "Withdrawn" mean to you?

## Hypotheses to check

- The list is sorted by creation date (as the API does). Do people expect the next interview first?
- Is "Delete" too prominent in the detail?
- Do people understand that Rejected is final before confirming it?
- Do people notice the "Did it take place?" hint?

## Findings

| Problem | Seen in (n of N) | Severity (1-4) | Change made |
|---|---|---|---|
| | | | |

With 2 or 3 people this shows problems, not percentages.
