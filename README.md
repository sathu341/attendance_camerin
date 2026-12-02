# CampusIQ – MERN Student Performance & AI Interview Portal

A locally runnable starter application for Windows 11 using MongoDB, Express, React and Node.js.

## Included
- Admin/student JWT login and registration
- Student create, update, list and delete
- Excel/CSV import (`.xlsx`, `.xls`, `.csv`) with duplicate-email checks
- Attendance entry, attendance history and monthly calendar
- Assignment creation and marks
- Three AI mock-interview phases: Soft Skills & HR, Technical, Optional
- Text answers with AI evaluation when `OPENAI_API_KEY` is configured; deterministic local fallback otherwise
- Voice answer recording in the browser, optional OpenAI transcription
- Individual PDF report download and Excel export
- Sample Excel attendance workbook

> This is a functional local starter, not a production-hardened student information system. Review security, privacy, retention and institute policies before using real student data.

## Requirements
- Windows 11
- Node.js 20 LTS or newer (Node 22 LTS recommended)
- MongoDB Community Server running locally, or a MongoDB Atlas connection string
- VS Code (recommended)

## 1. Connect MongoDB Atlas (recommended)

The backend reads the database connection from `server/.env`.

1. In MongoDB Atlas, open **Network Access** and allow your current public IP address.
2. In **Database Access**, ensure database user `sathishedu` has read/write access to the `campusiq` database.
3. Copy `server/.env.example` to `server/.env`.
4. In `server/.env`, replace `<URL_ENCODED_PASSWORD>` with the database user's actual password. If it contains special characters, URL-encode them (for example `@` becomes `%40`). Do not share the password or commit `.env` to Git.
5. The connection string should have this shape:

```env
MONGODB_URI=mongodb+srv://sathishedu:<URL_ENCODED_PASSWORD>@cluster1.lbuvy.mongodb.net/campusiq?retryWrites=true&w=majority&appName=Cluster1
```

Do not put the MongoDB URI in the React client's `.env` file. Keep it only in `server/.env`.



Default local database URL:
`mongodb://127.0.0.1:27017/campusiq`

## 2. Configure the backend
Open PowerShell in the project root:

```powershell
cd server
Copy-Item .env.example .env
```

Edit `server/.env`:
- Set a long random `JWT_SECRET`
- Set `MONGODB_URI` in `server/.env` to your MongoDB Atlas connection string
- Add `OPENAI_API_KEY` only if you want AI-generated interview questions/evaluation and audio transcription
- Set `CLIENT_ORIGIN=http://localhost:5173`

Install and seed demo data:

```powershell
npm install
npm run seed
npm run dev
```

Backend runs at `http://localhost:5000`.

Demo admin:
- Email: `admin@campusiq.local`
- Password: `Admin@12345`

Change this password immediately for any non-demo use.

## 3. Start the React frontend
Open a second PowerShell terminal:

```powershell
cd client
Copy-Item .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173`.

## 4. Sample Excel import
Use `sample-data/student-attendance-template.xlsx`. The importer recognises these headers (case-insensitive; common variants are accepted):
- Student ID
- Name
- Email
- Course
- Attendance Date
- Attendance Status

Accepted statuses: Present, Absent, Late, Leave. A row can create/update a student and optionally create an attendance record.

## 5. Student accounts
An admin can add a student profile. To let a student sign in, use the Register page with the same email address as the student record. The student role is assigned automatically and the profile is linked by email.

## 6. AI and voice
Without an OpenAI key, the app uses local sample question prompts and a basic rubric-style evaluation. With a key, the server uses the OpenAI API for question generation, answer evaluation and audio transcription. Configure `OPENAI_MODEL` and `OPENAI_TRANSCRIPTION_MODEL` in `.env` as appropriate for your account.

Voice recording requires browser microphone permission and localhost/HTTPS. Recordings are sent to the server only when the student chooses **Transcribe recording**.

## API overview
- `POST /api/auth/login`, `/api/auth/register`, `/api/auth/create-admin`
- `GET/POST/PUT/DELETE /api/students`
- `POST /api/students/import`
- `GET/POST /api/attendance`, `GET /api/attendance/month/:studentId`
- `GET/POST /api/assignments`, `POST /api/assignments/:id/marks`
- `POST /api/interviews/question`, `POST /api/interviews/evaluate`, `POST /api/interviews/transcribe`
- `GET /api/reports/student/:id/pdf`, `GET /api/reports/student/:id/excel`

## Troubleshooting
- `MongooseServerSelectionError`: check the Atlas Network Access IP allowlist, Database Access user/password, and `MONGODB_URI` in `server/.env`.
- `EADDRINUSE`: another process is using port 5000/5173; stop it or change the port.
- Excel import error: ensure the first worksheet has a header row and the required Name and Email columns.
- Microphone unavailable: use Chrome/Edge on `localhost`, allow microphone permission.
- AI unavailable: check API key, model access and network; local fallback is used for question/evaluation if no key is configured.

## Suggested production work
Add institute-specific roles/permissions, audit logs, backups, consent and retention policies, rate limiting, malware scanning for uploads, HTTPS, secure cookie strategy, monitoring, automated tests and formal validation of AI-generated evaluations.


## 7. Staff roles (updated)

The primary admin can create staff accounts from **Tutors & sub-admins**:
- **Tutor:** Can add students, record attendance, create assignments and enter marks. Tutors cannot create staff accounts or batches from the interface.
- **Sub-admin:** Can add students, create/manage batches, record attendance, create assignments and enter marks. Sub-admins cannot add or manage tutors/sub-admins.
- **Admin:** Full access, including staff account management.

Staff sign in from the normal login page using the email and password created by the admin. No separate login URL is required. The Attendance page now includes a saved-records table under the calendar for the selected student, as well as the colour-coded calendar.

### Create a staff account
1. Sign in as the primary admin.
2. Open **Tutors & sub-admins**.
3. Enter the staff name, email, temporary password (at least 8 characters), and role.
4. Click **Create login** and share the credentials securely with the staff member.

### Create a batch
1. Sign in as Admin or Sub-admin.
2. Open **Batches**.
3. Enter the batch name, course and optional description.
4. Click **Create batch**.

### Tutor workflow
1. Tutor signs in using their created staff account.
2. Open **Students** to add/import student profiles.
3. Open **Attendance**, select a student, choose date and status, then save.
4. Open **Assignments** to create assignments and enter student marks.

The current version stores a student's batch as a text value on the student profile. Batch creation is available as a management directory; batch-to-student assignment is a follow-on workflow, not an automatic enrolment feature yet.
