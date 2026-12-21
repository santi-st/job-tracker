# Job Tracker

Personal job search tracker: it records a user's job applications, their interviews and the notes from each conversation, and sends a reminder when an interview is coming up.

Each term's code name is shown in parentheses.

## Language

**User** (`User`):
Person who uses the tracker to follow their own job search. They own their Job Applications and only they can see them.
_Avoid_: account, customer

**Job Application** (`JobApplication`):
An application to one specific position at one company, from start to finish. Two positions at the same company are two Job Applications; if a company reaches out again after one was closed, that's a new Job Application.
_Avoid_: application (alone), process, search, opportunity

**Status** (`ApplicationStatus`):
The stage a Job Application is in. It's a closed set: `applied`, `interviewing`, `offer`, `accepted`, `rejected` (the company closed it), `withdrawn` (the User dropped out).
_Avoid_: phase, stage

**Status transition**:
A change of a Job Application's Status. From `applied` it can go to `interviewing`, `rejected` or `withdrawn`; from `interviewing`, to `offer`, `rejected` or `withdrawn`; from `offer`, to `accepted`, `rejected` or `withdrawn`. `accepted`, `rejected` and `withdrawn` are final. Keeping the same Status isn't a transition, and a Job Application can be created in any Status. The API lists the ones available now as `allowed_statuses`, saying which are final, so clients never copy these rules.

**Interview** (`Interview`):
A scheduled meeting within a Job Application, at a specific date and time. A Job Application accumulates several, and they make up its history. If it's rescheduled, it's still the same Interview with a different date.
_Avoid_: meeting, call

**Scheduling an Interview**:
Adding an Interview to a Job Application that isn't in a final Status. If the Job Application was in `applied`, it moves to `interviewing`; cancelling the Interview later doesn't move it back. The date may be in the past, to record an Interview that already took place.

**Interview status** (`InterviewStatus`):
`scheduled`, `completed` or `cancelled`. A date in the past doesn't imply the Interview took place. From `scheduled` it can go to `completed` or `cancelled`, and both can go back to `scheduled`, but not turn into each other. Once the Job Application is in a final Status, an Interview can't go back to `scheduled`. The API lists, on each Interview, the Statuses available now (`allowed_statuses`) and whether it can be rescheduled (`can_reschedule`), so clients never copy these rules.

**Rescheduling** (an Interview):
Changing its date. Only an Interview that is `scheduled` after the change can be rescheduled, and only while its Job Application isn't in a final Status. The same instant in another time zone isn't a new date.

**Reminder**:
A Notification sent once per Interview date, when a `scheduled` Interview of a Job Application that isn't in a final Status is less than 24 hours away. Rescheduling the Interview makes it due again (`notified` goes back to false).

**Next interview** (`next_interview`):
The nearest upcoming `scheduled` Interview of a Job Application, including one that starts right now. A Job Application in a final Status has none. It's derived from the history, not stored separately.

**Notification** (`Notification`):
A message the system sends the User when something relevant happens in one of their Job Applications (for example, an Interview is coming up).
_Avoid_: alert, message

**Event** (`event`):
A domain fact the API communicates to the notifier, identified by a `type` such as `application.created`. An Event may result in a Notification.
_Avoid_: message, webhook

**Note** (`Note`):
What the User records about a conversation with a recruiter or interviewer within a Job Application. Unlike an Interview, a Note can be added to a Job Application in a final Status (that's when the feedback arrives). Listed newest first; deleted together with its Job Application.
_Avoid_: comment

**Owner** (`owner`):
The User a Job Application belongs to. For any other User, that Job Application doesn't exist.
