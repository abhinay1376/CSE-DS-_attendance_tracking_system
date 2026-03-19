# API Gateway + Lambda + Cognito Backend Contract

This file is derived from frontend usage in:
- src/services/api.ts
- src/lib/amplify.ts
- src/pages/auth/Callback.tsx
- related hooks/pages that consume API responses

It defines the exact endpoints, payloads, auth rules, and implementation expectations required for this app.

## 1) Runtime Contract From Frontend

### Base URL
- Frontend calls `${VITE_API_BASE_URL}${path}`.
- Default fallback in development: `http://localhost:3000`.

### Auth Header
All API requests include:
- `Authorization: Bearer <idToken>`
- `Content-Type: application/json`

Important:
- Frontend sends **Cognito ID token** (not access token).
- Backend authorizer and claims mapping must accept this token type.

### Cognito Claims Used By Frontend
The frontend expects these ID token claims:
- `sub` -> user id
- `name` -> display name
- `email` -> email
- `custom:role` -> one of: `hod`, `faculty`, `student`

If `custom:role` is missing, login callback fails.

### Response Format Rule
Current frontend `request<T>()` always does `res.json()`.
Therefore, even for delete/update endpoints, return JSON body (for example `{}`) and avoid empty `204` without body unless frontend is updated.

### Error Format Rule
On non-2xx, frontend reads:
- `{ "message": "..." }`

Return this shape consistently for all errors.

## 2) Recommended API Gateway Architecture

### API Gateway
- Use HTTP API or REST API.
- Attach Cognito JWT authorizer for all protected routes.
- Enable CORS for frontend origins:
  - local: `http://localhost:5173`
  - deployed app URL from `VITE_APP_URL`

### Authorizer Rules
- Validate issuer = your Cognito User Pool issuer.
- Validate audience = your Cognito app client id.
- Pass claims to Lambda.

### Role-Based Access Control
Enforce by claim `custom:role` in Lambda (or authorizer mapping if preferred):
- HOD routes: only `hod`
- Faculty routes: only `faculty`
- Student routes: only `student`
- Attendance submit route: only `faculty`

### Suggested Lambda Grouping
You can do one Lambda per route, but this grouping is clean:
- `adminStatsHandler`
- `adminFacultyHandler`
- `adminStudentsHandler`
- `adminSubjectsHandler`
- `adminHelpdeskHandler`
- `adminHolidaysHandler`
- `facultySubjectsHandler`
- `facultyStudentsHandler`
- `attendanceSyncHandler`
- `facultyHelpdeskHandler`
- `facultyHolidaysHandler`
- `facultySessionsHandler`
- `studentAttendanceHandler`
- `studentSubjectsHandler`
- `studentHelpdeskHandler`

## 3) Endpoint Catalog (Exact Paths Used By Frontend)

## HOD Endpoints (`custom:role = hod`)

### GET /admin/stats
Purpose:
- Dashboard summary cards.

Response 200:
```json
{
  "totalFaculty": 12,
  "totalStudents": 480,
  "totalSubjects": 18,
  "openTickets": 5,
  "pendingRequests": 3,
  "atRiskStudents": 42,
  "avgAttendance": 78
}
```

### GET /admin/faculty
Response 200:
```json
[
  {
    "_id": "fac_1",
    "name": "Dr. Faculty",
    "email": "faculty@rgmcet.edu.in",
    "subjects": ["CS301", "CS302"]
  }
]
```

### GET /admin/students
Response 200:
```json
[
  {
    "_id": "stu_1",
    "name": "Student A",
    "email": "24cse001@rgmcet.edu.in",
    "regNo": "24CSE001",
    "rollNo": "A-01",
    "subjects": ["CS301"]
  }
]
```

### GET /admin/subjects
Response 200:
```json
[
  {
    "_id": "sub_1",
    "code": "CS301",
    "name": "Compiler Design",
    "faculty": [
      { "name": "Dr. Faculty", "email": "faculty@rgmcet.edu.in" }
    ],
    "avgAttendance": 81,
    "totalSessions": 22,
    "enrolledCount": 60
  }
]
```

### POST /admin/subjects
Request body:
```json
{
  "name": "Compiler Design",
  "code": "CS301"
}
```
Response 200:
- created subject object (same shape as above)

Validation:
- unique `code`
- non-empty `name`, `code`

### DELETE /admin/subjects/{id}
Response 200:
```json
{}
```

### POST /admin/subjects/{subjectId}/assign
Request body:
```json
{
  "facultyEmail": "faculty@rgmcet.edu.in"
}
```
Response 200:
```json
{}
```

Validation:
- `subjectId` exists
- `facultyEmail` exists

### POST /admin/students/bulk
Request body:
```json
{
  "subjectCode": "CS301",
  "students": [
    { "name": "Student A", "email": "24cse001@rgmcet.edu.in", "regNo": "24CSE001" }
  ]
}
```
Response 200:
```json
{
  "added": 45,
  "skipped": 3
}
```

Notes:
- Frontend pre-validates columns but backend must still validate.
- `skipped` should count duplicates/invalid entries.

### DELETE /admin/students/{id}
Response 200:
```json
{}
```

### GET /admin/helpdesk
Response 200 (Ticket[]):
```json
[
  {
    "_id": "t_1",
    "from": "24cse001@rgmcet.edu.in",
    "to": "faculty@rgmcet.edu.in",
    "subject": "Attendance correction",
    "message": "Please verify my attendance for 2026-03-10.",
    "status": "open",
    "priority": "medium",
    "thread": [
      {
        "from": "faculty@rgmcet.edu.in",
        "message": "Please share supporting details.",
        "createdAt": "2026-03-13T10:00:00.000Z",
        "senderName": "Dr. Faculty",
        "senderRole": "faculty"
      }
    ],
    "messages": [
      {
        "body": "Please share supporting details.",
        "sentAt": "2026-03-13T10:00:00.000Z",
        "senderName": "Dr. Faculty",
        "senderRole": "faculty"
      }
    ],
    "notifyHod": false,
    "awaitingResponse": true,
    "createdAt": "2026-03-13T09:00:00.000Z",
    "updatedAt": "2026-03-13T10:00:00.000Z",
    "senderName": "Student A",
    "senderRole": "student"
  }
]
```

Compatibility note:
- Different screens read both `thread` and `messages` formats.
- Safest backend response is to include both until frontend is normalized.

### POST /admin/helpdesk/{id}/reply
Request body:
```json
{ "message": "We are looking into this." }
```
Response 200:
- updated ticket object

### PATCH /admin/helpdesk/{id}/resolve
Request body:
- none
Response 200:
- updated ticket object with status `resolved` (or `closed`, if your workflow uses it)

### GET /admin/holidays
Response 200:
```json
[
  { "date": "2026-03-29", "reason": "Festival", "markedBy": "faculty@rgmcet.edu.in" }
]
```

## Faculty Endpoints (`custom:role = faculty`)

### GET /faculty/subjects
Response 200:
- Subject[] (same shape as `/admin/subjects`, can omit admin-only stats if needed)

### GET /faculty/students/{subjectCode}
Path param:
- `subjectCode` string (for example `CS301`)

Response 200:
- Student[] (shape used in attendance page)

### POST /attendance/sync
Purpose:
- Saves attendance records (online-only now, but path kept as-is in frontend).

Request body (array):
```json
[
  {
    "id": "uuid",
    "studentId": "stu_1",
    "subjectId": "sub_1",
    "date": "2026-03-14",
    "status": "present",
    "active": false,
    "facultyEmail": "",
    "createdAt": "2026-03-14T07:00:00.000Z"
  }
]
```

Response 200:
```json
{ "saved": 58 }
```

Validation rules:
- `date` format `YYYY-MM-DD`
- `status` in `present|absent`
- each `studentId` belongs to `subjectId`
- requester role must be `faculty`
- requester can submit only for assigned subject(s)

Implementation note:
- `facultyEmail` currently comes as empty string from frontend.
- Prefer deriving faculty identity from JWT email claim rather than trusting payload.

### GET /faculty/helpdesk
Response 200:
- Ticket[] for faculty-owned tickets

### POST /faculty/helpdesk/{id}/reply
Request body:
```json
{ "message": "Please attend tomorrow's class." }
```
Response 200:
- updated ticket

### PATCH /faculty/helpdesk/{id}/resolve
Request body:
```json
{ "message": "Resolved from faculty side" }
```
`message` may be omitted.

Response 200:
- updated ticket with resolved state

### POST /faculty/holidays
Request body:
```json
{
  "date": "2026-03-29",
  "reason": "Department event"
}
```
Response 200:
```json
{
  "date": "2026-03-29",
  "reason": "Department event",
  "markedBy": "faculty@rgmcet.edu.in"
}
```

### DELETE /faculty/holidays/{date}
Path param:
- `date` in `YYYY-MM-DD`

Response 200:
```json
{}
```

### GET /faculty/subjects/{subjectId}/sessions
Response 200:
```json
[
  { "date": "2026-03-01", "presentCount": 52, "absentCount": 6 },
  { "date": "2026-03-02", "presentCount": 50, "absentCount": 8 }
]
```

## Student Endpoints (`custom:role = student`)

### GET /student/attendance
Response 200:
```json
[
  {
    "subjectId": "sub_1",
    "subjectName": "Compiler Design",
    "subjectCode": "CS301",
    "attended": 18,
    "total": 22
  }
]
```

### GET /student/subjects
Response 200:
- Subject[] with `faculty` used to populate helpdesk recipients

### GET /student/helpdesk
Response 200:
- Ticket[] filtered for logged-in student

### POST /student/helpdesk
Request body:
```json
{
  "to": "faculty@rgmcet.edu.in",
  "subject": "Internal marks issue",
  "message": "My quiz marks are not updated."
}
```
Response 200:
- created ticket object

### POST /student/helpdesk/{id}/reply
Request body:
```json
{ "message": "Adding more details here." }
```
Response 200:
- updated ticket object

### PATCH /student/helpdesk/{id}/notify-hod
Request body:
- none

Response 200:
- updated ticket object with toggled `notifyHod`

## 4) API Gateway Route -> Lambda Mapping (Suggested)

You can use this as a deployment checklist.

- `GET /admin/stats` -> `adminStatsHandler`
- `GET /admin/faculty` -> `adminFacultyHandler`
- `GET /admin/students` -> `adminStudentsHandler`
- `DELETE /admin/students/{id}` -> `adminStudentsHandler`
- `POST /admin/students/bulk` -> `adminStudentsHandler`
- `GET /admin/subjects` -> `adminSubjectsHandler`
- `POST /admin/subjects` -> `adminSubjectsHandler`
- `DELETE /admin/subjects/{id}` -> `adminSubjectsHandler`
- `POST /admin/subjects/{subjectId}/assign` -> `adminSubjectsHandler`
- `GET /admin/helpdesk` -> `adminHelpdeskHandler`
- `POST /admin/helpdesk/{id}/reply` -> `adminHelpdeskHandler`
- `PATCH /admin/helpdesk/{id}/resolve` -> `adminHelpdeskHandler`
- `GET /admin/holidays` -> `adminHolidaysHandler`

- `GET /faculty/subjects` -> `facultySubjectsHandler`
- `GET /faculty/students/{subjectCode}` -> `facultyStudentsHandler`
- `POST /attendance/sync` -> `attendanceSyncHandler`
- `GET /faculty/helpdesk` -> `facultyHelpdeskHandler`
- `POST /faculty/helpdesk/{id}/reply` -> `facultyHelpdeskHandler`
- `PATCH /faculty/helpdesk/{id}/resolve` -> `facultyHelpdeskHandler`
- `POST /faculty/holidays` -> `facultyHolidaysHandler`
- `DELETE /faculty/holidays/{date}` -> `facultyHolidaysHandler`
- `GET /faculty/subjects/{subjectId}/sessions` -> `facultySessionsHandler`

- `GET /student/attendance` -> `studentAttendanceHandler`
- `GET /student/subjects` -> `studentSubjectsHandler`
- `GET /student/helpdesk` -> `studentHelpdeskHandler`
- `POST /student/helpdesk` -> `studentHelpdeskHandler`
- `POST /student/helpdesk/{id}/reply` -> `studentHelpdeskHandler`
- `PATCH /student/helpdesk/{id}/notify-hod` -> `studentHelpdeskHandler`

## 5) Cognito Setup Requirements

### User Pool
- Create user pool.
- Add custom attribute `custom:role` (string).
- Values used by app: `hod`, `faculty`, `student`.

### App Client
- Enable OAuth 2.0 Authorization Code Grant.
- Allowed scopes at minimum:
  - `openid`
  - `email`
  - `profile`
- Callback URLs:
  - `http://localhost:5173/auth/callback`
  - `${VITE_APP_URL}/auth/callback`
- Logout URLs:
  - `http://localhost:5173/login`
  - `${VITE_APP_URL}/login`

### Identity Provider
- Configure Google as IdP in Cognito if using `signInWithRedirect({ provider: 'Google' })`.

### Frontend Env Vars Needed
- `VITE_API_BASE_URL`
- `VITE_COGNITO_USER_POOL_ID`
- `VITE_COGNITO_CLIENT_ID`
- `VITE_COGNITO_DOMAIN`
- `VITE_APP_URL`

## 6) Lambda Input/Output and Security Notes

### Extract Identity From JWT (Do Not Trust Body Identity)
From JWT claims, derive:
- `email`
- `sub`
- `custom:role`

For sensitive operations (attendance writes, ticket actions), verify ownership/permissions using JWT claims and database relationships.

### Common Validation
- Required body fields with explicit 400 messages.
- Path params format checks.
- Date format strict check for `YYYY-MM-DD` where used.
- Return 403 for role mismatch.
- Return 404 for missing entities.

### Standard Error Envelope
Use:
```json
{ "message": "Human readable reason" }
```

## 7) Minimal Data Model (Practical Starting Point)

Tables/collections suggested:
- `users` (sub, email, name, role)
- `subjects` (_id, code, name)
- `subject_faculty` (subjectId, facultyEmail)
- `subject_students` (subjectId, studentId)
- `students` (_id, name, email, regNo, rollNo)
- `attendance_records` (id, studentId, subjectId, date, status, active, createdAt, recordedBy)
- `tickets` (_id, from, to, subject, message, status, priority, notifyHod, createdAt, updatedAt)
- `ticket_messages` (ticketId, senderRole, senderName, from, body/message, sentAt/createdAt)
- `holidays` (date, reason, markedBy)

## 8) Quick Postman/Smoke Test Checklist

1. Get Cognito ID token for each role (`hod`, `faculty`, `student`).
2. Verify protected route access per role (403 for unauthorized role).
3. Validate all GET routes return required fields.
4. Validate all mutation routes return JSON body (not empty 204).
5. Test ticket flow end-to-end:
   - student create
   - faculty reply
   - student notify hod
   - hod reply/resolve
6. Test attendance submit for valid and invalid subject ownership.

## 9) Known Frontend Contract Quirks (Important)

- Frontend currently expects both possible ticket message representations in places:
  - `thread[].message/createdAt`
  - `messages[].body/sentAt`
- To avoid UI gaps, return both fields where possible.
- Some endpoints typed as `void` are still parsed with `res.json()`, so return `{}`.

---
If you want, next I can generate:
- an OpenAPI 3.0 YAML from this contract, and
- a SAM template skeleton mapping each endpoint to Lambda handlers.
