// ============================================================
// STUDENT PORTAL — Data Layer (data.js)
//
// This file is the ONLY place that talks to the server.
// script.js never calls fetch() directly; it calls these
// simple functions instead, for example:
//
//     const students = await getStudents();
//
// Each function sends a request to the Node.js server
// (server.js), which reads/writes the MySQL database.
// ============================================================

// Base address of the API. Because the server also serves
// this website, a relative address works everywhere.
const API_BASE = '/api';

// ID of the logged-in user, e.g. 'ADMIN-001' or 'TCH-001'.
// script.js sets this after login (setCurrentUserId). It is
// sent with every request in the 'X-User-Id' header so the
// server can check the ROLE: for example, only an admin may
// add teachers, record fees or publish notices.
// NOTE (viva point): this is a simple method for an academic
// project. A production system would use sessions or tokens
// (for example JWT) instead of trusting a header.
let currentUserId = null;

function setCurrentUserId(id) {
  currentUserId = id;
}

// ------------------------------------------------------------
// Helper: send a request and return the JSON answer.
// If the server is not running, it throws a clear message
// so the page can inform the user instead of breaking.
// ------------------------------------------------------------
async function apiRequest(path, options) {
  // Attach the logged-in user's ID so the server knows
  // who is asking and can check their role (admin/teacher).
  options = options || {};
  options.headers = options.headers || {};
  if (currentUserId) {
    options.headers['X-User-Id'] = currentUserId;
  }
  let response;
  try {
    response = await fetch(API_BASE + path, options);
  } catch (networkError) {
    throw new Error('Server is not running. Start it with: node server.js');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || 'Something went wrong. Please try again.');
  }
  return data;
}

// Helper for POST requests (sending data to the server).
function postJson(path, bodyObject) {
  return apiRequest(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(bodyObject)
  });
}

// ------------------------------------------------------------
// The data functions used by script.js
// ------------------------------------------------------------

// Is the server + database working?
function checkServer() {
  return apiRequest('/health');
}

// Log in with ID + password + role. Returns { user, student }.
function loginUser(id, password, role) {
  return postJson('/login', { id: id, password: password, role: role });
}

// Get the list of all students.
function getStudents() {
  return apiRequest('/students');
}

// Add a student (registration form + teacher form both use this).
// Returns the new student ID, e.g. { id: 'ST-109' }.
function addStudent(studentData) {
  return postJson('/students', studentData);
}

// Get group / batch names, e.g. ['Class 10-A', 'Class 9-A', ...]
function getGroups() {
  return apiRequest('/groups');
}

// Get attendance. Pass a studentId for one student,
// or nothing to get all records.
function getAttendance(studentId) {
  if (studentId) {
    return apiRequest('/attendance?studentId=' + encodeURIComponent(studentId));
  }
  return apiRequest('/attendance');
}

// Save attendance records (one student or a whole group).
// records = [ { studentId, date, status, mode, groupName }, ... ]
function saveAttendance(records) {
  return postJson('/attendance', { records: records });
}

// Get results. Pass a studentId for one student,
// or nothing to get all results.
function getResults(studentId) {
  if (studentId) {
    return apiRequest('/results?studentId=' + encodeURIComponent(studentId));
  }
  return apiRequest('/results');
}

// Add one result (marks of one student in one subject).
function addResult(resultData) {
  return postJson('/results', resultData);
}

// Get all homework assignments.
function getHomework() {
  return apiRequest('/homework');
}

// Get all notices (newest first).
function getNotices() {
  return apiRequest('/notices');
}

// Publish a new notice.
function addNotice(title, message) {
  return postJson('/notices', { title: title, message: message });
}

// Get dashboard numbers: students, present today, groups, notices.
function getStats() {
  return apiRequest('/stats');
}

// Get students whose attendance is below 75% (low attendance
// report). The server calculates this with JOIN + GROUP BY
// + HAVING in one SQL query.
function getLowAttendanceReport() {
  return apiRequest('/reports/low-attendance');
}

// Student applies for leave. leaveData =
// { studentId, fromDate, toDate, reason }
function applyLeave(leaveData) {
  return postJson('/leave', leaveData);
}

// Teacher/admin: get all leave applications (newest first).
function getLeaveRequests() {
  return apiRequest('/leave');
}

// Get one student's own leave applications.
function getMyLeave(studentId) {
  return apiRequest('/leave/student/' + encodeURIComponent(studentId));
}

// Teacher/admin approves or rejects one leave application.
// status is 'Approved' or 'Rejected'. PUT means "update".
function updateLeaveStatus(leaveId, status) {
  return apiRequest('/leave/' + leaveId + '/status', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: status })
  });
}

// Record a fee payment. feeData =
// { studentId, amount, month, paidOn, remarks }
// Returns { saved, receiptId } — receiptId is the receipt no.
function addFee(feeData) {
  return postJson('/fees', feeData);
}

// Teacher/admin: get all fee payments (newest first).
function getFees() {
  return apiRequest('/fees');
}

// Get one student's own fee payment history.
function getMyFees(studentId) {
  return apiRequest('/fees/student/' + encodeURIComponent(studentId));
}


// ---------- Teachers (admin only) ----------

// Admin: get the list of all teachers.
function getTeachers() {
  return apiRequest('/teachers');
}

// Admin: add a teacher. teacherData =
// { name, subject, phone, password }
// Returns the new Teacher ID, e.g. { id: 'TCH-002' }.
function addTeacher(teacherData) {
  return postJson('/teachers', teacherData);
}

// Admin: remove a teacher and their login account.
function removeTeacher(teacherId) {
  return apiRequest('/teachers/' + encodeURIComponent(teacherId), {
    method: 'DELETE'
  });
}

// Teacher/admin: give homework to a group.
// homeworkData = { title, subject, groupName, dueDate }
function addHomework(homeworkData) {
  return postJson('/homework', homeworkData);
}
