// ============================================================
// STUDENT PORTAL — Server (Node.js + Express + MySQL)
// Web Engineering Project | University of Mianwali
//
// What this file does:
//   1. Serves the website files (index.html, style.css, ...).
//   2. Provides an API (URLs starting with /api/) that the
//      website calls to read and save data in MySQL.
//
// How to run on your own computer:
//   1. Run database.sql in MySQL Workbench (creates the data).
//   2. npm install        (downloads express + mysql2)
//   3. Write your MySQL password in DB_CONFIG below.
//   4. node server.js
//   5. Open http://localhost:3000 in the browser.
//
// How it runs LIVE (Vercel + Aiven MySQL):
//   The hosting company gives the settings through
//   "environment variables" (DB_HOST, DB_USER, ...), so no
//   password is written in the code. See README.md,
//   section "Deploy Live (Vercel + Aiven MySQL)".
//   On Vercel there is no always-running server: the file
//   api/index.js loads this app and Vercel runs it as a
//   "serverless function" only when a request arrives.
// ============================================================

const express = require('express');
const mysql = require('mysql2/promise');
const path = require('path');

const app = express();

// The port is used only on your own computer (3000).
// On Vercel no port is needed: Vercel calls the app itself.
const PORT = process.env.PORT || 3000;

// ------------------------------------------------------------
// DATABASE SETTINGS
// Live hosting: settings come from environment variables
// (DB_HOST, DB_USER, DB_PASSWORD, DB_NAME, DB_PORT), which
// you type in the Vercel dashboard — never in the code.
// On your own computer those variables do not exist, so the
// local values after "||" are used instead.
// Change "password" below to your own local MySQL password.
// ------------------------------------------------------------
const DB_CONFIG = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || 'YOUR_MYSQL_PASSWORD', // <-- local password here
  database: process.env.DB_NAME || 'student_portal',
  port: process.env.DB_PORT || 3306,
  // Keep the pool small. On Vercel the app runs as a
  // serverless function and many copies can start at the
  // same time, so each copy should hold only a few
  // database connections (Aiven free plan has a limit).
  connectionLimit: 5
};

// Cloud MySQL (Aiven) only accepts secure (SSL) connections,
// like HTTPS for websites. When DB_SSL is "true" we switch
// SSL on. Local MySQL does not need it, so it stays off.
if (process.env.DB_SSL === 'true') {
  DB_CONFIG.ssl = { rejectUnauthorized: false };
}

// A "pool" keeps a few database connections ready, so every
// request does not need to connect again from zero.
const pool = mysql.createPool(DB_CONFIG);

// This lets the server read JSON data sent by the website.
app.use(express.json());

// Explicit routes for the main website files. On Vercel the
// app runs as a serverless function, and vercel.json packs
// these files with the function ("includeFiles") and sends
// every request here. These routes make sure "/" always
// opens the homepage, locally and live. They are registered
// BEFORE express.static below so they always win.
//
// Why home.html? On Vercel, a file named index.html gets
// special handling and is not packed with the function, so
// "/" and "/index.html" failed live with "Cannot GET" even
// though style.css/script.js worked. home.html is an exact
// copy of index.html, so "/" and "/index.html" serve
// home.html instead. index.html stays for local/VS Code use.
// IMPORTANT: if you ever edit the homepage, make the same
// edit in BOTH index.html and home.html so they stay equal.
const WEBSITE_FILES = {
  '/': 'home.html',
  '/index.html': 'home.html',
  '/home.html': 'home.html',
  '/style.css': 'style.css',
  '/script.js': 'script.js',
  '/data.js': 'data.js',
  '/ERD.png': 'ERD.png'
};
Object.keys(WEBSITE_FILES).forEach((route) => {
  app.get(route, (req, res) => {
    res.sendFile(path.join(__dirname, WEBSITE_FILES[route]));
  });
});

// This serves any other website files from this same folder.
app.use(express.static(path.join(__dirname)));

// Small helper: send a friendly error if the database fails.
// The real reason (error code) is written to the server log
// only — visitors never see database details.
function sendError(res, error) {
  console.error('Database error:', error.code || '', error.message);
  res.status(500).json({
    error: 'Database error. Please check that MySQL is running and database.sql has been executed.'
  });
}

// ------------------------------------------------------------
// ROLE CHECK (who is allowed to do what)
// Roles in this portal:
//   admin   = manages the WHOLE website: adds/removes
//             teachers, fees, notices, and everything else.
//   teacher = manages STUDENTS only: attendance, results,
//             homework, leave approval.
//   student = sees only their own record.
// The website sends the logged-in user's ID in the
// 'X-User-Id' header (see data.js). This function looks up
// that user's role in the users table and allows the
// request only if the role is in the allowed list.
// NOTE (viva point): this is a simple method for an academic
// project. A production system would use sessions or tokens
// (for example JWT) so the ID cannot be faked.
// ------------------------------------------------------------
function requireRole(allowedRoles) {
  return async (req, res, next) => {
    try {
      const userId = req.headers['x-user-id'];
      if (!userId) {
        return res.status(401).json({ error: 'Please log in first.' });
      }
      const [rows] = await pool.query(
        'SELECT role FROM users WHERE id = ?', [userId]
      );
      if (rows.length === 0 || !allowedRoles.includes(rows[0].role)) {
        return res.status(403).json({
          error: 'Only the ' + allowedRoles.join(' / ') + ' can do this.'
        });
      }
      next(); // role is allowed: continue to the route below
    } catch (error) {
      sendError(res, error);
    }
  };
}

// Shortcuts so routes below stay easy to read.
const adminOnly = requireRole(['admin']);
const staffOnly = requireRole(['admin', 'teacher']);

// ============================================================
// API ROUTES
// Each route below is one job the website can ask for.
// The "?" marks in SQL are placeholders — mysql2 safely puts
// the real values there. This prevents SQL injection attacks.
// ============================================================

// ---------- Check: is the server + database working? ----------
app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, message: 'Server and database are working.' });
  } catch (error) {
    sendError(res, error);
  }
});

// ---------- Login ----------
// The website sends { id, password, role }.
// We look for a user with that ID and password, and also
// confirm the role matches the tab the user selected.
app.post('/api/login', async (req, res) => {
  const { id, password, role } = req.body;
  try {
    const [rows] = await pool.query(
      'SELECT id, role, name, student_id FROM users WHERE id = ? AND password = ?',
      [id, password]
    );
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Login failed. Please check your ID and password.' });
    }
    const user = rows[0];
    if (user.role !== role) {
      return res.status(401).json({ error: 'This ID belongs to a ' + user.role + ' account. Please select the correct tab.' });
    }
    // If a student logged in, also send their student profile.
    let student = null;
    if (user.student_id) {
      const [studentRows] = await pool.query('SELECT * FROM students WHERE id = ?', [user.student_id]);
      student = studentRows[0] || null;
    }
    res.json({ user: user, student: student });
  } catch (error) {
    sendError(res, error);
  }
});

// ---------- Get all students ----------
app.get('/api/students', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM students ORDER BY id');
    res.json(rows);
  } catch (error) {
    sendError(res, error);
  }
});

// ---------- Add a new student ----------
// Used by BOTH the registration form and the teacher's
// "Add Student" form. It creates the student record and
// the login account together, and returns the new ID.
app.post('/api/students', async (req, res) => {
  const { name, className, groupName, phone, password } = req.body;
  if (!name || !className || !groupName) {
    return res.status(400).json({ error: 'Name, class and group are required.' });
  }
  try {
    // Find the highest existing student number, e.g. ST-108 -> 108.
    const [rows] = await pool.query(
      "SELECT MAX(CAST(SUBSTRING(id, 4) AS UNSIGNED)) AS maxNumber FROM students WHERE id LIKE 'ST-%'"
    );
    const nextNumber = (rows[0].maxNumber || 100) + 1;
    const newId = 'ST-' + nextNumber;

    await pool.query(
      'INSERT INTO students (id, name, class_name, group_name, phone) VALUES (?, ?, ?, ?, ?)',
      [newId, name, className, groupName, phone || null]
    );
    await pool.query(
      'INSERT INTO users (id, password, role, name, student_id) VALUES (?, ?, ?, ?, ?)',
      [newId, password || '1234', 'student', name, newId]
    );
    res.json({ id: newId, name: name });
  } catch (error) {
    sendError(res, error);
  }
});

// ---------- Teachers (ADMIN only) ----------
// The admin manages the whole website, including teachers.
// A teacher has TWO rows with the SAME id (e.g. TCH-002):
// one profile row in the teachers table (name, subject,
// phone) and one login row in the users table (password,
// role 'teacher'). Adding a teacher creates both rows;
// removing a teacher deletes both rows, so that teacher
// can no longer log in.

// Admin: list all teachers.
app.get('/api/teachers', adminOnly, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, name, subject, phone,
              DATE_FORMAT(created_at, '%Y-%m-%d') AS created_date
       FROM teachers ORDER BY id`
    );
    res.json(rows);
  } catch (error) {
    sendError(res, error);
  }
});

// Admin: add a new teacher (profile + login account together).
app.post('/api/teachers', adminOnly, async (req, res) => {
  const { name, subject, phone, password } = req.body;
  if (!name || !subject) {
    return res.status(400).json({ error: 'Teacher name and subject are required.' });
  }
  try {
    // Find the highest existing teacher number, e.g. TCH-001 -> 1.
    const [rows] = await pool.query(
      "SELECT MAX(CAST(SUBSTRING(id, 5) AS UNSIGNED)) AS maxNumber FROM teachers WHERE id LIKE 'TCH-%'"
    );
    const nextNumber = (rows[0].maxNumber || 0) + 1;
    // Pad to 3 digits: 2 -> 'TCH-002'.
    const newId = 'TCH-' + String(nextNumber).padStart(3, '0');

    await pool.query(
      'INSERT INTO teachers (id, name, subject, phone) VALUES (?, ?, ?, ?)',
      [newId, name, subject, phone || null]
    );
    await pool.query(
      'INSERT INTO users (id, password, role, name, student_id) VALUES (?, ?, ?, ?, ?)',
      [newId, password || '1234', 'teacher', name, null]
    );
    res.json({ id: newId, name: name });
  } catch (error) {
    sendError(res, error);
  }
});

// Admin: remove a teacher (profile + login account together).
app.delete('/api/teachers/:id', adminOnly, async (req, res) => {
  try {
    const [result] = await pool.query(
      'DELETE FROM teachers WHERE id = ?', [req.params.id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Teacher not found.' });
    }
    // Delete the login account too, so this teacher can
    // no longer log in.
    await pool.query('DELETE FROM users WHERE id = ?', [req.params.id]);
    res.json({ deleted: true });
  } catch (error) {
    sendError(res, error);
  }
});

// ---------- Get group / batch names ----------
app.get('/api/groups', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT DISTINCT group_name FROM students ORDER BY group_name');
    res.json(rows.map(row => row.group_name));
  } catch (error) {
    sendError(res, error);
  }
});

// ---------- Get attendance ----------
// Optional filters: ?studentId=ST-101  or  ?date=2026-12-11
app.get('/api/attendance', async (req, res) => {
  try {
    let sql = `SELECT a.id, a.student_id, s.name AS student_name,
                      DATE_FORMAT(a.att_date, '%Y-%m-%d') AS att_date,
                      a.status, a.mode, a.group_name
               FROM attendance a
               JOIN students s ON s.id = a.student_id`;
    const values = [];
    if (req.query.studentId) {
      sql += ' WHERE a.student_id = ?';
      values.push(req.query.studentId);
    } else if (req.query.date) {
      sql += ' WHERE a.att_date = ?';
      values.push(req.query.date);
    }
    sql += ' ORDER BY a.att_date DESC, s.name';
    const [rows] = await pool.query(sql, values);
    res.json(rows);
  } catch (error) {
    sendError(res, error);
  }
});

// ---------- Save attendance ----------
// The website sends a list of records:
// { records: [ { studentId, date, status, mode, groupName }, ... ] }
// "ON DUPLICATE KEY UPDATE" means: if this student already has
// a record for that date + mode, update it instead of creating
// a duplicate. So saving twice is always safe.
app.post('/api/attendance', async (req, res) => {
  const records = req.body.records;
  if (!Array.isArray(records) || records.length === 0) {
    return res.status(400).json({ error: 'No attendance records received.' });
  }
  try {
    for (const record of records) {
      await pool.query(
        `INSERT INTO attendance (student_id, att_date, status, mode, group_name)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE status = VALUES(status), group_name = VALUES(group_name)`,
        [record.studentId, record.date, record.status, record.mode, record.groupName || null]
      );
    }
    res.json({ saved: records.length });
  } catch (error) {
    sendError(res, error);
  }
});

// ---------- Get results ----------
// Optional filter: ?studentId=ST-101
app.get('/api/results', async (req, res) => {
  try {
    let sql = `SELECT r.id, r.student_id, s.name AS student_name,
                      r.subject, r.marks, r.total
               FROM results r
               JOIN students s ON s.id = r.student_id`;
    const values = [];
    if (req.query.studentId) {
      sql += ' WHERE r.student_id = ?';
      values.push(req.query.studentId);
    }
    sql += ' ORDER BY r.id DESC';
    const [rows] = await pool.query(sql, values);
    res.json(rows);
  } catch (error) {
    sendError(res, error);
  }
});

// ---------- Add a result ----------
app.post('/api/results', async (req, res) => {
  const { studentId, subject, marks, total } = req.body;
  if (!studentId || !subject || marks === undefined || !total) {
    return res.status(400).json({ error: 'Student, subject, marks and total are required.' });
  }
  if (Number(marks) < 0 || Number(marks) > Number(total)) {
    return res.status(400).json({ error: 'Marks cannot be negative or greater than total marks.' });
  }
  try {
    await pool.query(
      'INSERT INTO results (student_id, subject, marks, total) VALUES (?, ?, ?, ?)',
      [studentId, subject, marks, total]
    );
    res.json({ saved: true });
  } catch (error) {
    sendError(res, error);
  }
});

// ---------- Get homework ----------
app.get('/api/homework', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, title, subject, group_name,
              DATE_FORMAT(due_date, '%Y-%m-%d') AS due_date
       FROM homework ORDER BY due_date`
    );
    res.json(rows);
  } catch (error) {
    sendError(res, error);
  }
});

// Teacher/admin: give homework to a group (INSERT).
app.post('/api/homework', staffOnly, async (req, res) => {
  const { title, subject, groupName, dueDate } = req.body;
  if (!title || !subject || !groupName) {
    return res.status(400).json({ error: 'Title, subject and group are required.' });
  }
  try {
    await pool.query(
      'INSERT INTO homework (title, subject, group_name, due_date) VALUES (?, ?, ?, ?)',
      [title, subject, groupName, dueDate || null]
    );
    res.json({ saved: true });
  } catch (error) {
    sendError(res, error);
  }
});

// ---------- Get notices (newest first) ----------
app.get('/api/notices', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, title, message,
              DATE_FORMAT(created_at, '%Y-%m-%d') AS created_date
       FROM notices ORDER BY id DESC`
    );
    res.json(rows);
  } catch (error) {
    sendError(res, error);
  }
});

// ---------- Publish a notice ----------
// Only the ADMIN publishes notices (teacher cannot).
app.post('/api/notices', adminOnly, async (req, res) => {
  const { title, message } = req.body;
  if (!title || !message) {
    return res.status(400).json({ error: 'Title and message are required.' });
  }
  try {
    await pool.query('INSERT INTO notices (title, message) VALUES (?, ?)', [title, message]);
    res.json({ saved: true });
  } catch (error) {
    sendError(res, error);
  }
});

// ---------- Low Attendance Report ----------
// Students whose attendance is below 75%.
// This is ONE SQL query using JOIN + GROUP BY + HAVING:
//   JOIN     connects attendance rows to the student name.
//   GROUP BY collects all attendance rows of one student
//            into one group, so COUNT(*) = total days and
//            SUM(...) = present days (Present + Late).
//   HAVING   filters AFTER grouping. WHERE cannot be used
//            here because the percentage is calculated from
//            the group, so HAVING keeps only groups whose
//            percentage is below 75.
// Students with no attendance record do not appear, because
// JOIN only returns students who have attendance rows.
app.get('/api/reports/low-attendance', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT s.id, s.name, s.class_name, s.group_name,
              COUNT(*) AS total_days,
              SUM(a.status IN ('Present', 'Late')) AS present_days,
              ROUND(SUM(a.status IN ('Present', 'Late')) / COUNT(*) * 100, 1) AS percentage
       FROM students s
       JOIN attendance a ON a.student_id = s.id
       GROUP BY s.id, s.name, s.class_name, s.group_name
       HAVING percentage < 75
       ORDER BY percentage ASC`
    );
    res.json(rows);
  } catch (error) {
    sendError(res, error);
  }
});

// ---------- Leave applications ----------
// A student applies for leave (INSERT). The application starts
// with status 'Pending'. Teacher/admin then approves or
// rejects it (UPDATE). This is CRUD on the leave_requests
// table: Create, Read and Update.

// Student submits a leave application.
app.post('/api/leave', async (req, res) => {
  const { studentId, fromDate, toDate, reason } = req.body;
  if (!studentId || !fromDate || !toDate || !reason) {
    return res.status(400).json({ error: 'From date, to date and reason are required.' });
  }
  if (toDate < fromDate) {
    return res.status(400).json({ error: 'To date cannot be before from date.' });
  }
  try {
    await pool.query(
      'INSERT INTO leave_requests (student_id, from_date, to_date, reason) VALUES (?, ?, ?, ?)',
      [studentId, fromDate, toDate, reason]
    );
    res.json({ saved: true });
  } catch (error) {
    sendError(res, error);
  }
});

// Teacher/admin: all leave applications, newest first.
// (Both may approve leave: it is student work.)
// JOIN brings the student name/class/group with each request,
// because leave_requests stores only the student_id.
app.get('/api/leave', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT l.id, l.student_id, s.name AS student_name,
              s.class_name, s.group_name,
              DATE_FORMAT(l.from_date, '%Y-%m-%d') AS from_date,
              DATE_FORMAT(l.to_date, '%Y-%m-%d') AS to_date,
              l.reason, l.status,
              DATE_FORMAT(l.applied_on, '%Y-%m-%d') AS applied_on
       FROM leave_requests l
       JOIN students s ON s.id = l.student_id
       ORDER BY l.id DESC`
    );
    res.json(rows);
  } catch (error) {
    sendError(res, error);
  }
});

// One student's own leave applications.
app.get('/api/leave/student/:id', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, student_id,
              DATE_FORMAT(from_date, '%Y-%m-%d') AS from_date,
              DATE_FORMAT(to_date, '%Y-%m-%d') AS to_date,
              reason, status,
              DATE_FORMAT(applied_on, '%Y-%m-%d') AS applied_on
       FROM leave_requests
       WHERE student_id = ?
       ORDER BY id DESC`,
      [req.params.id]
    );
    res.json(rows);
  } catch (error) {
    sendError(res, error);
  }
});

// Teacher/admin approves or rejects one application (UPDATE).
app.put('/api/leave/:id/status', async (req, res) => {
  const { status } = req.body;
  if (status !== 'Approved' && status !== 'Rejected') {
    return res.status(400).json({ error: 'Status must be Approved or Rejected.' });
  }
  try {
    const [result] = await pool.query(
      'UPDATE leave_requests SET status = ? WHERE id = ?',
      [status, req.params.id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Leave application not found.' });
    }
    res.json({ saved: true, status: status });
  } catch (error) {
    sendError(res, error);
  }
});

// ---------- Fee payments + receipts ----------
// Teacher/admin records a fee payment (INSERT). Every payment
// row gets an AUTO_INCREMENT id, and that id is used as the
// receipt number (for example RCP-0007). Students can see
// their own payment history and print their receipt.

// Record a fee payment. Fees are ADMIN only: the teacher
// manages students, not money.
app.post('/api/fees', adminOnly, async (req, res) => {
  const { studentId, amount, month, paidOn, remarks } = req.body;
  if (!studentId || !amount || !month || !paidOn) {
    return res.status(400).json({ error: 'Student, amount, month and date are required.' });
  }
  if (Number(amount) <= 0) {
    return res.status(400).json({ error: 'Amount must be greater than zero.' });
  }
  try {
    const [result] = await pool.query(
      'INSERT INTO fees (student_id, amount, month, paid_on, remarks) VALUES (?, ?, ?, ?, ?)',
      [studentId, amount, month, paidOn, remarks || null]
    );
    // insertId is the new AUTO_INCREMENT id = receipt number.
    res.json({ saved: true, receiptId: result.insertId });
  } catch (error) {
    sendError(res, error);
  }
});

// Admin: all fee payments, newest first (ADMIN only).
// JOIN brings the student name/class/group with each payment.
app.get('/api/fees', adminOnly, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT f.id, f.student_id, s.name AS student_name,
              s.class_name, s.group_name,
              f.amount, f.month,
              DATE_FORMAT(f.paid_on, '%Y-%m-%d') AS paid_on,
              f.remarks
       FROM fees f
       JOIN students s ON s.id = f.student_id
       ORDER BY f.id DESC`
    );
    res.json(rows);
  } catch (error) {
    sendError(res, error);
  }
});

// One student's own fee payment history.
app.get('/api/fees/student/:id', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, student_id, amount, month,
              DATE_FORMAT(paid_on, '%Y-%m-%d') AS paid_on,
              remarks
       FROM fees
       WHERE student_id = ?
       ORDER BY id DESC`,
      [req.params.id]
    );
    res.json(rows);
  } catch (error) {
    sendError(res, error);
  }
});

// ---------- Dashboard numbers (for home page + overview) ----------
app.get('/api/stats', async (req, res) => {
  try {
    const [[students]] = await pool.query('SELECT COUNT(*) AS total FROM students');
    const [[present]] = await pool.query(
      "SELECT COUNT(*) AS total FROM attendance WHERE att_date = CURDATE() AND status IN ('Present', 'Late')"
    );
    const [[groups]] = await pool.query('SELECT COUNT(DISTINCT group_name) AS total FROM students');
    const [[notices]] = await pool.query('SELECT COUNT(*) AS total FROM notices');
    res.json({
      students: students.total,
      presentToday: present.total,
      groups: groups.total,
      notices: notices.total
    });
  } catch (error) {
    sendError(res, error);
  }
});

// ---------- Start the server (local computer only) ----------
// "require.main === module" is true only when this file is
// started directly with:  node server.js
// That is how it runs on your own computer, so here we open
// a port and keep listening, exactly as before.
// On Vercel, api/index.js loads (requires) this file instead,
// so this block does NOT run — Vercel calls the exported
// app itself for every request (serverless function).
if (require.main === module) {
  // "0.0.0.0" means: accept visitors from anywhere.
  app.listen(PORT, '0.0.0.0', async () => {
    console.log('Student Portal server is running on port ' + PORT + '.');
    console.log('On your own computer, open: http://localhost:' + PORT);

    // Check the database connection once at startup, so a
    // wrong password/host is reported clearly in the log
    // instead of failing silently on the first page visit.
    try {
      await pool.query('SELECT 1');
      console.log('Database connection: OK (' + DB_CONFIG.database + ' on ' + DB_CONFIG.host + ').');
    } catch (error) {
      console.error('Database connection FAILED: ' + (error.code || error.message));
      console.error('Please check: MySQL is running, database.sql has been executed,');
      console.error('and DB_HOST / DB_USER / DB_PASSWORD / DB_NAME / DB_PORT / DB_SSL are correct.');
    }
  });
}

// Export the app so api/index.js can hand it to Vercel.
// (On your own computer this line does nothing extra:
// node server.js still starts the server above.)
module.exports = app;
