# Student Portal — Web Engineering Project

A complete student management web application built for the **Web Engineering**
course at the **University of Mianwali** (SE 5th — Self).
Instructor: **Javeria Altaf**.

Students, teachers and admin each log in with their own ID and get their own
dashboard. **Admin and Teacher are NOT the same:** the **admin manages the
whole website** (including adding/removing teachers, fees and notices),
while a **teacher manages students only** (attendance, results, homework,
leave approval). Features: student records, daily attendance (group or single student),
a **Low Attendance Alert + Report** (students below 75% are flagged
automatically), **leave applications with teacher approval**, **fee
payments with printable receipts**, test results, homework and notices —
all stored in a **MySQL** database.

## Project Group

- Muhammad Taimoor Ul Hassan
- Talha Saleh
- Humayun Arif
- Faisal Zaheer
- Muneeb Ashraf

## Technologies Used

| Part | Technology |
|---|---|
| Front-end (what the user sees) | HTML5, CSS3, JavaScript |
| Back-end (server) | Node.js with Express |
| Database | MySQL |

## How to Run (step by step)

1. **Create the database**
   - Open **MySQL Workbench** and connect to your local MySQL.
   - Open the file `database.sql` (File → Open SQL Script).
   - Click the lightning ⚡ (Execute) button.
   - This creates the `student_portal` database, all tables and the
     two staff login accounts (Admin and Teacher).
   - Run it only once — running it again deletes all existing records.

2. **Install the server packages**
   - Open a terminal/command prompt inside this project folder.
   - Run: `npm install`

3. **Write your MySQL password**
   - Open `server.js`.
   - At the top, in `DB_CONFIG`, replace `YOUR_MYSQL_PASSWORD`
     with your own MySQL password.

4. **Start the server**
   - Run: `node server.js`

5. **Open the website**
   - In your browser, go to: **http://localhost:3000**

## Updating an Existing Database (new features)

The Leave Application, Fee Receipt and Teachers features use three new
tables (`leave_requests`, `fees` and `teachers`). If your database was
already created earlier and has students/attendance in it:

1. Open **MySQL Workbench** and connect to your local MySQL.
2. Open the file **`update-new-tables.sql`** and click ⚡ Execute **once**.
   It only adds the three new tables (and the first teacher's profile
   row) — **all existing data stays safe**. It is safe even if you
   already ran an older version of this file.
3. Do **NOT** run `database.sql` again — that file rebuilds the whole
   database and would delete your existing records.
   (For a brand-new installation, `database.sql` already creates
   everything, including the three new tables.)

## Presentation Day — Quick Open in VS Code

You do **not** need to deploy this project live for the presentation.
It opens on your own laptop in about a minute:

**One-time preparation at home:**

1. Run `database.sql` once in MySQL Workbench — or, if the database
   already exists, run `update-new-tables.sql` once (see above).
2. Write your MySQL password in `server.js` (Step 3 above).
3. Open the project folder in **VS Code** (File → Open Folder).
4. Open the VS Code terminal (Terminal → New Terminal) and run
   `npm.cmd install` once (needs internet, takes a minute).
   After that, no internet is needed.
5. Run `node server.js`, open **http://localhost:3000**, and check
   Admin login works (`ADMIN-001` / `1234`). Add a few students,
   mark attendance, approve a leave application and record a fee
   payment so the dashboards already have data to show.

**On presentation day:**

1. Keep the laptop **charged** (and carry the charger).
2. Open the project folder in **VS Code**.
3. Terminal → New Terminal, run `node server.js`.
4. Open **http://localhost:3000** in the browser.
5. Keep the VS Code terminal **open** while presenting — closing it
   stops the server.
6. Keep a **backup of the project zip on USB**, in case anything
   goes wrong with the laptop.

If the website does not open, check that the **MySQL80** service is
running (`services.msc` → MySQL80 → Start) and that the password in
`server.js` is correct.

## Staff Login Accounts (keep private — not shown on the website)

| Role | ID | Password |
|---|---|---|
| Admin | `ADMIN-001` | `1234` |
| Teacher | `TCH-001` | `1234` |

These are the only accounts created by `database.sql`, so the system can
be entered for the first time. Students register themselves from the
home page and receive their own Student ID with the password they choose.
Students added by the teacher/admin log in with the generated ID and
password `1234`.

## Files in This Project

| File | What it does |
|---|---|
| `index.html` | Page structure only — home page, login, registration, project group page, student dashboard and teacher/admin dashboard sections. |
| `style.css` | All styling: colours (navy + emerald), layout, cards, tables, mobile responsive design and print style for the result card. |
| `script.js` | All screen logic: showing/hiding pages, login, dashboards, attendance marking, results, notices, toast messages. Buttons are connected to functions in `bindEvents()`. |
| `data.js` | The data layer. Simple functions like `getStudents()` and `saveAttendance()` that send requests to the server API. |
| `server.js` | Node.js + Express server. Serves the website and provides the `/api/...` routes that read/write MySQL. |
| `database.sql` | Creates the MySQL database `student_portal`, its 9 tables and the two staff login accounts. Run it once in MySQL Workbench. Teaching comments inside explain Primary Key, Foreign Key, UNIQUE key and AUTO_INCREMENT. |
| `queries.sql` | 16 useful SQL queries (SELECT, INSERT, UPDATE, DELETE, JOIN, GROUP BY, HAVING, AVG/MAX, LIKE) with simple comments — for Database viva practice in MySQL Workbench. |
| `update-new-tables.sql` | Small update file: adds only the `leave_requests`, `fees` and `teachers` tables to an existing database, without deleting any data. Run it once in MySQL Workbench when updating. |
| `ERD.png` | ER diagram of the database: 9 tables with Primary Keys, Foreign Keys and relationships. |
| `package.json` | Project information and the list of packages (`express`, `mysql2`) that `npm install` downloads. `npm start` runs the server. |
| `api/index.js` | Live-hosting entry point. On Vercel it loads the Express app from `server.js` and runs it as a serverless function. Not used on your own computer. |
| `vercel.json` | Vercel setting: sends every `/api/...` request to `api/index.js`. The website files themselves are served directly. |
| `README.md` | This guide. |

## Database Tables

| Table | Purpose |
|---|---|
| `students` | Student profiles (ID, name, class, group, phone). |
| `teachers` | Teacher profiles (ID, name, subject, phone). Only the admin adds/removes teachers. |
| `users` | Login accounts for student / teacher / admin roles. |
| `attendance` | One record per student per day (group or individual mode). |
| `results` | Marks of each student in each subject. |
| `homework` | Assignments with subject, group and due date. |
| `notices` | Announcements published by the admin only. |
| `leave_requests` | Student leave applications (Pending / Approved / Rejected). |
| `fees` | Fee payments; the row id is also the receipt number. |

## Roles: Admin vs Teacher vs Student

| Who | What they can do |
|---|---|
| **Admin** (`ADMIN-001`) | Manages the **whole website**: adds/removes **teachers**, students, attendance, results, homework, leave approval, **fees + receipts**, **notices**, low-attendance report. |
| **Teacher** (`TCH-001`, and teachers added by admin) | Manages **students only**: students list + add student, attendance (group + single), results, homework, leave approval, low-attendance report. Teacher does **not** see Teachers, Fees or Notices sections. |
| **Student** | Sees only their own record: attendance, results, homework, notices, leave application, fee receipts, profile. |

How the role check works: after login, `data.js` sends the logged-in
user's ID in an `X-User-Id` header with every request. On the server,
`requireRole(['admin'])` looks up that ID's role in the `users` table
and blocks the request (HTTP 403) if it is not an admin. This protects
adding/removing teachers, recording/listing fees, and publishing
notices — even if someone tries to call the API directly. The sidebar
also hides admin-only buttons from teachers, and `showStaffSection()`
refuses to open admin-only sections for a teacher.

> Viva line: "Admin and teacher are separate roles. The admin manages
> the whole portal and creates teacher accounts; a teacher only manages
> students. Role checking happens both in the interface and on the
> server. In a production system we would use sessions or JWT tokens
> instead of a simple header."

## How the System Works (for viva)

1. The browser loads `index.html`, `style.css`, `data.js` and `script.js`
   from the Express server.
2. When the user does something (for example, logs in), `script.js` calls a
   function in `data.js`, such as `loginUser()`.
3. `data.js` sends a request to the server, for example `POST /api/login`.
4. `server.js` receives the request and runs an SQL query on MySQL,
   for example `SELECT ... FROM users WHERE id = ? AND password = ?`.
5. The server sends the answer back as JSON, and `script.js` shows it
   on the screen (dashboard, table, toast message, etc.).

Important points to mention:

- The `?` placeholders in SQL queries protect against **SQL injection**.
- A **UNIQUE key** in the `attendance` table prevents duplicate records
  for the same student, date and mode — saving again updates the record.
- Passwords are stored as plain text only to keep this academic
  project simple; a production system would store hashed passwords
  (e.g. bcrypt).
- Our proposal mentioned MongoDB; in the final implementation we used
  **MySQL** because our data is structured and relational (students,
  attendance and results are connected with foreign keys), which fits
  a relational database better.

## Main Functions (quick viva reference)

- `showPage(name)` — shows one page section and hides the others.
- `handleLogin()` / `handleRegister()` / `logout()` — account actions.
- `showStudentSection()` / `showStaffSection()` — dashboard navigation.
- `renderGroupAttendance()` + `saveGroupAttendance()` — mark a whole batch.
- `renderSingleAttendance()` + `saveSingleAttendance()` — mark one student.
- `handleAddStudent()`, `handleAddResult()`, `handleAddNotice()` — forms
  that save new records through the API.
- `attendancePercent()` — calculates a student's attendance percentage.
- `loadLowAttendanceReport()` + `loadStaffAlerts()` — low attendance
  report and the alert cards on the teacher/admin overview.
- `handleApplyLeave()` / `loadMyLeave()` — student leave application.
- `loadLeaveRequests()` + `handleLeaveDecision()` — teacher approves
  or rejects leave applications.
- `handleAddFee()` / `loadFees()` / `loadMyFees()` / `openReceipt()` —
  fee payments and the printable receipt (admin only).
- `loadTeachers()` / `handleAddTeacher()` / `handleRemoveTeacher()` —
  admin manages teacher accounts.
- `loadStaffHomework()` / `handleAddHomework()` — teacher/admin gives
  homework to a group.
- In `data.js`: `getStudents()`, `addStudent()`, `getAttendance()`,
  `saveAttendance()`, `getResults()`, `addResult()`, `getNotices()`,
  `addNotice()`, `getStats()`, `getLowAttendanceReport()`,
  `applyLeave()`, `getLeaveRequests()`, `getMyLeave()`,
  `updateLeaveStatus()`, `addFee()`, `getFees()`, `getMyFees()`,
  `getTeachers()`, `addTeacher()`, `removeTeacher()`, `addHomework()`
  — one function per API route.

## For Web Engineering Viva

Concepts used in this project, and where to show them:

- **Client–server model:** the browser (client) sends requests; the
  Node.js + Express program (server) answers them. The website runs
  at `http://localhost:3000`.
- **HTML (`index.html`):** page structure — headings, forms, tables,
  buttons and dashboard sections. One file contains all screens;
  JavaScript shows one section at a time (`showPage()`).
- **CSS (`style.css`):** colours, layout, cards and tables, plus
  **responsive design** with media queries so the site works on
  mobile and desktop. A print style formats the result card.
- **JavaScript (`script.js`):** DOM manipulation (changing the page
  without reloading), events (button clicks connected in
  `bindEvents()`), and form validation before data is sent.
- **HTTP methods:** `GET` reads data (e.g. `GET /api/students`),
  `POST` sends new data (e.g. `POST /api/login`,
  `POST /api/attendance`).
- **API + JSON:** `data.js` uses `fetch()` to call the server API;
  data travels as JSON (JavaScript Object Notation) both ways.
- **Login flow:** form → `handleLogin()` → `loginUser()` in
  `data.js` → `POST /api/login` → server checks the `users` table →
  JSON reply → dashboard of that role is shown.
- **Unique features:** the Low Attendance Alert warns the teacher
  automatically when a student's attendance falls below 75%, students
  apply for leave online and the teacher approves/rejects it, and fee
  payments generate a printable receipt. All three use the same
  client → API → MySQL flow, so they are easy to explain.

## For Database Viva

- **Why MySQL:** our data is structured and relational — students,
  attendance and results are connected — so a relational database
  with tables, keys and relationships fits best.
- **9 tables:** `students`, `teachers`, `users`, `attendance`,
  `results`, `homework`, `notices`, `leave_requests`, `fees`
  (see `ERD.png`).
- **Primary Key:** unique ID of every row (`students.id` = ST-101;
  `attendance.id` is AUTO_INCREMENT).
- **Foreign Key:** `attendance.student_id` and `results.student_id`
  point to `students.id`, so records can only exist for real
  students. Relationships: students 1:N attendance,
  students 1:N results, students 1:N leave_requests,
  students 1:N fees, students 1:1 users (login account),
  teachers 1:1 users (teacher profile + login share the same ID,
  e.g. TCH-001 — Query 16 joins them).
- **UNIQUE key:** `(student_id, att_date, mode)` in `attendance`
  prevents duplicate attendance for the same day.
- **Normalization:** the student's name is stored once in
  `students`; other tables store only `student_id`. No repetition,
  so updating a name changes it in one place only.
- **CRUD:** Create = register/add student, attendance, results,
  notices (INSERT). Read = lists, dashboards, reports (SELECT).
  Update = saving attendance again updates the record (UPDATE /
  ON DUPLICATE KEY). Delete = removing records (DELETE).
- **JOIN and GROUP BY:** see `queries.sql` — Query 7/8 join tables
  to show names with attendance/results; Query 9 uses GROUP BY with
  COUNT to calculate each student's attendance percentage;
  Query 10 uses AVG/MAX/MIN for class average and highest marks.
- **GROUP BY + HAVING (Low Attendance Report):** Query 13 groups
  attendance by student and uses HAVING to keep only students below
  75%. HAVING filters after grouping; WHERE filters before grouping.
  The same query powers the Low Attendance Alert on the dashboard.
- **Leave + Fees:** approving leave is an UPDATE on `leave_requests`
  (Query 14 shows pending requests with a JOIN); fee collection per
  month is GROUP BY with SUM(amount) (Query 15), and the AUTO_INCREMENT
  id of `fees` doubles as the receipt number.
- **SQL injection protection:** server queries use `?` placeholders,
  so user input is treated as data, never as SQL code.

## Deploy Live (Vercel + Aiven MySQL)

The same project also runs live on the internet, free of cost:

- **Vercel** (Hobby plan, free, no card) hosts the website and runs
  the Node.js API as a serverless function (`api/index.js`).
- **Aiven MySQL** (free plan) hosts the database in the cloud.
  Run `database.sql` once on the Aiven database (connect with
  MySQL Workbench using the Aiven host, port, user and password,
  with SSL required) to create the `student_portal` database,
  its 9 tables and the staff accounts.

### Steps

1. Upload all project files to a GitHub repository (including the
   `api` folder and `vercel.json`). Never upload `node_modules`,
   and never write a real password in `server.js`.
2. Go to vercel.com and sign up with GitHub.
3. Click **Add New → Project** and import the repository.
4. Framework Preset: **Other**. Leave Build/Output settings empty.
5. Add these **Environment Variables** (values from your Aiven
   MySQL service page — the password stays only in Vercel,
   never in the code):

   | Name | Value |
   |---|---|
   | `DB_HOST` | Aiven host |
   | `DB_USER` | `avnadmin` |
   | `DB_PASSWORD` | Aiven password |
   | `DB_NAME` | `student_portal` |
   | `DB_PORT` | Aiven port |
   | `DB_SSL` | `true` |

6. Click **Deploy**. After about a minute Vercel gives a live
   link. Open it and log in as Admin to test.

How it works: Vercel serves `index.html`, `style.css`,
`script.js` and `data.js` directly. Requests starting with
`/api/` are sent by `vercel.json` to `api/index.js`, which runs
the same Express app from `server.js`. Locally nothing changes:
`node server.js` still starts the server on
http://localhost:3000 because `server.js` only calls
`app.listen` when it is run directly.
