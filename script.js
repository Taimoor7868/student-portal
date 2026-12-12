// ============================================================
// STUDENT PORTAL — Main JavaScript (script.js)
//
// This file controls everything the user sees and clicks:
//   - showing/hiding pages (home, login, dashboards)
//   - login, registration and logout
//   - student dashboard (attendance, results, homework...)
//   - teacher/admin dashboard (students, attendance, results...)
//
// All data comes from data.js functions (getStudents,
// saveAttendance, ...), which talk to the server + MySQL.
// ============================================================

// ---------- Global variables (remembered while page is open) ----------
let currentUser = null;      // logged-in user, e.g. { id, role, name }
let currentStudent = null;   // student profile (only for student login)
let loginRole = 'student';   // selected tab on the login page
let allStudents = [];        // cache of student list (teacher side)
let attendanceMode = 'group';// 'group' or 'single'
let singleStatus = 'Present';// selected status in single mode
let groupMarks = {};         // { studentId: status } while marking a group

// ---------- Small helper functions ----------

// Short way to get an element by its id.
function el(id) {
  return document.getElementById(id);
}

// Today's date in YYYY-MM-DD format (used by date inputs).
function todayDate() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return now.getFullYear() + '-' + month + '-' + day;
}

// Show a small message at the bottom of the screen.
function showToast(message, isError) {
  const toast = el('toast');
  toast.textContent = message;
  toast.className = 'toast show' + (isError ? ' error' : '');
  setTimeout(function () { toast.className = 'toast'; }, 3200);
}

// Make text safe to put inside HTML (prevents broken layout
// if a name contains characters like < or >).
function safeText(text) {
  return String(text === null || text === undefined ? '' : text)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// First letters of a name, for the round avatar. "Ahmed Khan" -> "AK"
function initials(name) {
  return name.split(' ').map(function (word) { return word[0]; }).join('').substring(0, 2).toUpperCase();
}

// Grade letter from percentage.
function gradeFromPercent(percent) {
  if (percent >= 90) return 'A+';
  if (percent >= 80) return 'A';
  if (percent >= 70) return 'B';
  if (percent >= 60) return 'C';
  if (percent >= 50) return 'D';
  return 'F';
}

// Coloured label for an attendance status.
function statusPill(status) {
  const colours = { Present: 'pill-green', Absent: 'pill-red', Leave: 'pill-blue', Late: 'pill-amber' };
  return '<span class="pill ' + (colours[status] || 'pill-blue') + '">' + status + '</span>';
}

// ============================================================
// PAGE NAVIGATION
// Only one page section is visible at a time.
// ============================================================

function showPage(pageName) {
  const pages = ['home', 'login', 'register', 'group', 'student', 'staff'];
  pages.forEach(function (page) {
    el('page-' + page).classList.toggle('hidden', page !== pageName);
  });
  el('topnav').classList.remove('open');
  window.scrollTo(0, 0);
  if (pageName === 'home') loadHomeStats();
  if (pageName === 'register') loadGroupOptions();
}

function scrollToId(id) {
  setTimeout(function () {
    const target = el(id);
    if (target) target.scrollIntoView({ behavior: 'smooth' });
  }, 50);
}

function toggleMenu() {
  el('topnav').classList.toggle('open');
}

// Numbers shown in the hero preview card on the home page.
async function loadHomeStats() {
  try {
    const stats = await getStats();
    el('heroStatStudents').textContent = stats.students;
    el('heroStatPresent').textContent = stats.presentToday;
    el('heroStatNotices').textContent = stats.notices;
    el('serverWarning').classList.add('hidden');
  } catch (error) {
    // Server is off: show the warning bar, keep the page usable.
    el('serverWarning').classList.remove('hidden');
  }
}

// Fill group suggestions and the attendance group dropdown from
// the database. The registration / add-student group fields are
// text inputs, so a brand-new group name can also be typed —
// this is how the very first group is created.
async function loadGroupOptions() {
  try {
    const groups = await getGroups();
    const options = groups.map(function (group) {
      return '<option value="' + safeText(group) + '">' + safeText(group) + '</option>';
    }).join('');
    el('groupList').innerHTML = options;
    el('attGroup').innerHTML = groups.length
      ? options
      : '<option value="">No groups yet — add students first</option>';
  } catch (error) {
    showToast(error.message, true);
  }
}

// ============================================================
// LOGIN / REGISTER / LOGOUT
// ============================================================

// Open the login page with a role tab already selected.
function openLogin(role) {
  showPage('login');
  setLoginRole(role);
}

// Change the selected role tab on the login page.
function setLoginRole(role) {
  loginRole = role;
  ['student', 'teacher', 'admin'].forEach(function (r) {
    el('tab-' + r).classList.toggle('active', r === role);
  });
  const labels = { student: 'Student ID', teacher: 'Teacher ID', admin: 'Admin ID' };
  const examples = { student: 'e.g. ST-101', teacher: 'e.g. TCH-001', admin: 'e.g. ADMIN-001' };
  el('loginIdLabel').textContent = labels[role];
  el('loginId').placeholder = examples[role];
  el('loginError').classList.add('hidden');
}

// Runs when the login form is submitted.
async function handleLogin(event) {
  event.preventDefault(); // stop the page from refreshing
  const id = el('loginId').value.trim().toUpperCase();
  const password = el('loginPassword').value;
  const errorBox = el('loginError');
  errorBox.classList.add('hidden');
  el('loginButton').textContent = 'Please wait...';

  try {
    const result = await loginUser(id, password, loginRole);
    currentUser = result.user;
    currentStudent = result.student;
    // Remember who is logged in. data.js sends this ID with
    // every request so the server can check the role
    // (admin may do everything; teacher only student work).
    setCurrentUserId(currentUser.id);
    showToast('Welcome, ' + currentUser.name + '!');
    if (currentUser.role === 'student') {
      openStudentDashboard();
    } else {
      openStaffDashboard();
    }
  } catch (error) {
    errorBox.textContent = error.message;
    errorBox.classList.remove('hidden');
  } finally {
    el('loginButton').textContent = 'Log In';
  }
}

// Runs when the registration form is submitted.
async function handleRegister(event) {
  event.preventDefault();
  const name = el('regName').value.trim();
  const className = el('regClass').value.trim();
  const groupName = el('regGroup').value.trim();
  const phone = el('regPhone').value.trim();
  const password = el('regPassword').value;
  const errorBox = el('registerError');
  const successBox = el('registerSuccess');
  errorBox.classList.add('hidden');
  successBox.classList.add('hidden');

  // Simple validation before sending to the server.
  if (name.length < 3) {
    errorBox.textContent = 'Please write your full name.';
    errorBox.classList.remove('hidden');
    return;
  }
  if (password.length < 4) {
    errorBox.textContent = 'Password must be at least 4 characters.';
    errorBox.classList.remove('hidden');
    return;
  }

  try {
    const result = await addStudent({
      name: name, className: className, groupName: groupName,
      phone: phone, password: password
    });
    successBox.innerHTML = 'Registration successful! Your Student ID is <strong>' +
      result.id + '</strong>. Please note it down and use it to log in.';
    successBox.classList.remove('hidden');
    el('registerForm').reset();
    showToast('Account created. Your ID is ' + result.id);
  } catch (error) {
    errorBox.textContent = error.message;
    errorBox.classList.remove('hidden');
  }
}

function logout() {
  currentUser = null;
  currentStudent = null;
  setCurrentUserId(null); // forget the logged-in ID
  el('loginPassword').value = '';
  showPage('home');
  showToast('You have been logged out.');
}

// ============================================================
// STUDENT DASHBOARD
// ============================================================

function openStudentDashboard() {
  el('studentNameSide').textContent = currentStudent.name;
  el('studentIdSide').textContent = currentStudent.id + ' · ' + currentStudent.class_name;
  el('studentAvatar').textContent = initials(currentStudent.name);
  el('studentWelcome').textContent = 'Welcome, ' + currentStudent.name;
  showPage('student');
  showStudentSection('overview');
  loadStudentOverview();
}

// Show one section inside the student dashboard.
function showStudentSection(section) {
  const sections = ['overview', 'attendance', 'results', 'homework', 'notices', 'leave', 'fees', 'profile'];
  sections.forEach(function (name) {
    el('student-' + name).classList.toggle('hidden', name !== section);
  });
  document.querySelectorAll('[data-student-section]').forEach(function (button) {
    button.classList.toggle('active', button.dataset.studentSection === section);
  });
  if (section === 'attendance') loadMyAttendance();
  if (section === 'results') loadMyResults();
  if (section === 'homework') loadMyHomework();
  if (section === 'notices') loadNoticesInto('myNoticesList');
  if (section === 'leave') loadMyLeave();
  if (section === 'fees') loadMyFees();
  if (section === 'profile') renderMyProfile();
}

// Percentage of days present (Present + Late count as present).
function attendancePercent(records) {
  if (records.length === 0) return 0;
  const present = records.filter(function (r) {
    return r.status === 'Present' || r.status === 'Late';
  }).length;
  return Math.round((present / records.length) * 100);
}

async function loadStudentOverview() {
  try {
    const attendance = await getAttendance(currentStudent.id);
    const results = await getResults(currentStudent.id);
    const homework = await getHomework();
    const notices = await getNotices();

    const percent = attendancePercent(attendance);
    el('statAttendance').textContent = percent + '%';

    // Low attendance warning: only when the student HAS
    // attendance records and the percentage is below 75%.
    if (attendance.length > 0 && percent < 75) {
      el('studentLowAttendanceText').textContent =
        'Your attendance is ' + percent + '%, which is below the required 75%. ' +
        'Please attend regularly and contact your teacher if you have a problem.';
      el('studentLowAttendanceWarning').classList.remove('hidden');
    } else {
      el('studentLowAttendanceWarning').classList.add('hidden');
    }

    if (results.length > 0) {
      const totalPercent = results.reduce(function (sum, r) {
        return sum + (r.marks / r.total) * 100;
      }, 0);
      el('statAverage').textContent = Math.round(totalPercent / results.length) + '%';
    } else {
      el('statAverage').textContent = '—';
    }

    el('statHomework').textContent = homework.filter(function (h) {
      return h.group_name === currentStudent.group_name;
    }).length;
    el('statNotices').textContent = notices.length;

    if (notices.length > 0) {
      el('latestNotice').innerHTML =
        '<h4>' + safeText(notices[0].title) + '</h4>' +
        '<p class="muted">' + safeText(notices[0].message) + '</p>' +
        '<p class="muted small">' + notices[0].created_date + '</p>';
    }
  } catch (error) {
    showToast(error.message, true);
  }
}

async function loadMyAttendance() {
  try {
    const records = await getAttendance(currentStudent.id);
    const percent = attendancePercent(records);
    el('myAttendancePercent').textContent = percent + '%';
    el('myAttendanceBar').style.width = percent + '%';

    if (records.length === 0) {
      el('myAttendanceList').innerHTML =
        '<div class="empty-state"><strong>No attendance yet</strong>Your attendance will appear here once it is marked.</div>';
      return;
    }
    let html = '<div class="table-wrap"><table class="data-table">' +
      '<tr><th>Date</th><th>Status</th><th>Type</th></tr>';
    records.forEach(function (record) {
      html += '<tr><td>' + record.att_date + '</td><td>' + statusPill(record.status) +
        '</td><td>' + (record.mode === 'individual' ? 'Individual' : safeText(record.group_name || 'Group')) + '</td></tr>';
    });
    html += '</table></div>';
    el('myAttendanceList').innerHTML = html;
  } catch (error) {
    showToast(error.message, true);
  }
}

async function loadMyResults() {
  el('resultStudentInfo').textContent =
    currentStudent.name + ' · ' + currentStudent.id + ' · Class ' + currentStudent.class_name;
  try {
    const results = await getResults(currentStudent.id);
    if (results.length === 0) {
      el('myResultsList').innerHTML =
        '<div class="empty-state"><strong>No results yet</strong>Your marks will appear here after your tests.</div>';
      return;
    }
    let html = '<div class="table-wrap"><table class="data-table">' +
      '<tr><th>Subject</th><th>Marks</th><th>Total</th><th>Percentage</th><th>Grade</th></tr>';
    let totalMarks = 0, totalPossible = 0;
    results.forEach(function (result) {
      const percent = Math.round((result.marks / result.total) * 100);
      totalMarks += result.marks;
      totalPossible += result.total;
      html += '<tr><td>' + safeText(result.subject) + '</td><td>' + result.marks +
        '</td><td>' + result.total + '</td><td>' + percent + '%</td><td><strong>' +
        gradeFromPercent(percent) + '</strong></td></tr>';
    });
    const overall = Math.round((totalMarks / totalPossible) * 100);
    html += '<tr><td><strong>Overall</strong></td><td><strong>' + totalMarks + '</strong></td>' +
      '<td><strong>' + totalPossible + '</strong></td><td><strong>' + overall + '%</strong></td>' +
      '<td><strong>' + gradeFromPercent(overall) + '</strong></td></tr>';
    html += '</table></div>';
    el('myResultsList').innerHTML = html;
  } catch (error) {
    showToast(error.message, true);
  }
}

async function loadMyHomework() {
  try {
    const homework = await getHomework();
    const mine = homework.filter(function (h) { return h.group_name === currentStudent.group_name; });
    if (mine.length === 0) {
      el('myHomeworkList').innerHTML =
        '<div class="empty-state"><strong>No homework</strong>Nothing assigned for your group right now.</div>';
      return;
    }
    el('myHomeworkList').innerHTML = mine.map(function (h) {
      return '<div class="list-card"><h3>' + safeText(h.subject) + '</h3><p>' +
        safeText(h.title) + '</p><p class="meta">Due date: ' + (h.due_date || '—') + '</p></div>';
    }).join('');
  } catch (error) {
    showToast(error.message, true);
  }
}

// Notices list is used by both student and staff dashboards.
async function loadNoticesInto(elementId) {
  try {
    const notices = await getNotices();
    if (notices.length === 0) {
      el(elementId).innerHTML =
        '<div class="empty-state"><strong>No notices</strong>Announcements will appear here.</div>';
      return;
    }
    el(elementId).innerHTML = notices.map(function (notice) {
      return '<div class="list-card"><h3>' + safeText(notice.title) + '</h3><p>' +
        safeText(notice.message) + '</p><p class="meta">' + notice.created_date + '</p></div>';
    }).join('');
  } catch (error) {
    showToast(error.message, true);
  }
}

function renderMyProfile() {
  el('myProfile').innerHTML =
    '<table class="profile-table">' +
    '<tr><th>Student ID</th><td>' + currentStudent.id + '</td></tr>' +
    '<tr><th>Full Name</th><td>' + safeText(currentStudent.name) + '</td></tr>' +
    '<tr><th>Class</th><td>' + safeText(currentStudent.class_name) + '</td></tr>' +
    '<tr><th>Group / Batch</th><td>' + safeText(currentStudent.group_name) + '</td></tr>' +
    '<tr><th>Phone</th><td>' + safeText(currentStudent.phone || '—') + '</td></tr>' +
    '</table>';
}

// ============================================================
// TEACHER / ADMIN DASHBOARD
// ============================================================

// Which dashboard sections each staff role may open.
// ADMIN manages the WHOLE website: teachers, fees and
// notices included. TEACHER manages STUDENTS only:
// attendance, results, homework and leave approval.
const STAFF_SECTIONS = {
  admin:   ['overview', 'students', 'teachers', 'attendance', 'results',
            'homework', 'low-attendance', 'leave', 'fees', 'notices'],
  teacher: ['overview', 'students', 'attendance', 'results',
            'homework', 'low-attendance', 'leave']
};

async function openStaffDashboard() {
  el('staffNameSide').textContent = currentUser.name;
  el('staffRoleSide').textContent = currentUser.role === 'admin' ? 'Administrator' : 'Teacher';
  el('staffAvatar').textContent = initials(currentUser.name);
  el('staffWelcome').textContent = 'Welcome, ' + currentUser.name;

  // Hide admin-only menu buttons and cards from the teacher.
  // (Elements with class "admin-only" in index.html.)
  const isAdmin = currentUser.role === 'admin';
  document.querySelectorAll('.admin-only').forEach(function (item) {
    item.classList.toggle('hidden', !isAdmin);
  });

  showPage('staff');
  showStaffSection('overview');
  await refreshStudents();
  loadStaffOverview();
}

// Show one section inside the staff dashboard.
function showStaffSection(section) {
  // Guard: a teacher cannot open admin-only sections
  // (teachers / fees / notices), even if a hidden button
  // is somehow clicked. Send them back to Overview.
  const allowed = STAFF_SECTIONS[currentUser.role] || [];
  if (!allowed.includes(section)) {
    showToast('This section is for the admin only.', true);
    section = 'overview';
  }
  const sections = STAFF_SECTIONS.admin; // all section names
  sections.forEach(function (name) {
    el('staff-' + name).classList.toggle('hidden', name !== section);
  });
  document.querySelectorAll('.side-nav [data-staff-section]').forEach(function (button) {
    button.classList.toggle('active', button.dataset.staffSection === section);
  });
  if (section === 'students') renderStudentsTable();
  if (section === 'teachers') loadTeachers();
  if (section === 'homework') loadStaffHomework();
  if (section === 'attendance') prepareAttendance();
  if (section === 'results') { fillStudentDropdowns(); loadRecentResults(); }
  if (section === 'low-attendance') loadLowAttendanceReport();
  if (section === 'leave') loadLeaveRequests();
  if (section === 'fees') { fillStudentDropdowns(); prepareFeeForm(); loadFees(); }
  if (section === 'notices') loadNoticesInto('staffNoticesList');
}

async function loadStaffOverview() {
  try {
    const stats = await getStats();
    el('staffStatStudents').textContent = stats.students;
    el('staffStatPresent').textContent = stats.presentToday;
    el('staffStatGroups').textContent = stats.groups;
    el('staffStatNotices').textContent = stats.notices;
  } catch (error) {
    showToast(error.message, true);
  }
  loadStaffAlerts();
}

// Reload the student list from the database and keep a copy.
async function refreshStudents() {
  allStudents = await getStudents();
  await loadGroupOptions();
  fillStudentDropdowns();
}

// Fill dropdowns that need the student list.
function fillStudentDropdowns() {
  const options = allStudents.map(function (student) {
    return '<option value="' + student.id + '">' +
      safeText(student.name) + ' (' + student.id + ')</option>';
  }).join('');
  const placeholder = '<option value="">No students yet — add students first</option>';
  el('singleStudent').innerHTML = allStudents.length ? options : placeholder;
  el('resultStudent').innerHTML = allStudents.length ? options : placeholder;
  el('feeStudent').innerHTML = allStudents.length ? options : placeholder;
}

// ---------- Students section ----------

function renderStudentsTable() {
  const search = el('studentSearch').value.trim().toLowerCase();
  const filtered = allStudents.filter(function (student) {
    return student.name.toLowerCase().includes(search) ||
           student.id.toLowerCase().includes(search);
  });
  if (filtered.length === 0) {
    el('studentsTableWrap').innerHTML =
      '<div class="empty-state"><strong>No students found</strong>Try a different search, or add a new student above.</div>';
    return;
  }
  let html = '<div class="table-wrap"><table class="data-table">' +
    '<tr><th>ID</th><th>Name</th><th>Class</th><th>Group</th><th>Phone</th></tr>';
  filtered.forEach(function (student) {
    html += '<tr><td><code>' + student.id + '</code></td><td><strong>' + safeText(student.name) +
      '</strong></td><td>' + safeText(student.class_name) + '</td><td>' + safeText(student.group_name) +
      '</td><td>' + safeText(student.phone || '—') + '</td></tr>';
  });
  html += '</table></div>';
  el('studentsTableWrap').innerHTML = html;
}

async function handleAddStudent(event) {
  event.preventDefault();
  try {
    const result = await addStudent({
      name: el('addName').value.trim(),
      className: el('addClass').value.trim(),
      groupName: el('addGroup').value.trim(),
      phone: el('addPhone').value.trim(),
      password: '1234' // default password for teacher-added students
    });
    showToast('Student added. New ID: ' + result.id + ' (password: 1234)');
    el('addStudentForm').reset();
    await refreshStudents();
    renderStudentsTable();
    loadStaffOverview();
  } catch (error) {
    showToast(error.message, true);
  }
}

// ---------- Teachers section (ADMIN only) ----------
// The admin adds and removes teachers. Adding a teacher
// creates their profile AND login account together, so the
// new teacher can log in immediately with the ID shown here.

async function loadTeachers() {
  try {
    const teachers = await getTeachers();
    if (teachers.length === 0) {
      el('teachersTableWrap').innerHTML =
        '<div class="empty-state"><strong>No teachers yet</strong>Add the first teacher using the form above.</div>';
      return;
    }
    let html = '<div class="table-wrap"><table class="data-table">' +
      '<tr><th>Teacher ID</th><th>Name</th><th>Subject</th><th>Phone</th><th></th></tr>';
    teachers.forEach(function (teacher) {
      html += '<tr><td><code>' + teacher.id + '</code></td><td><strong>' +
        safeText(teacher.name) + '</strong></td><td>' + safeText(teacher.subject) +
        '</td><td>' + safeText(teacher.phone || '—') + '</td>' +
        '<td><button class="btn btn-secondary btn-small" data-remove-teacher="' +
        teacher.id + '" data-teacher-name="' + safeText(teacher.name) + '">Remove</button></td></tr>';
    });
    html += '</table></div>';
    el('teachersTableWrap').innerHTML = html;

    el('teachersTableWrap').querySelectorAll('[data-remove-teacher]').forEach(function (button) {
      button.addEventListener('click', function () {
        handleRemoveTeacher(button.dataset.removeTeacher, button.dataset.teacherName);
      });
    });
  } catch (error) {
    showToast(error.message, true);
  }
}

async function handleAddTeacher(event) {
  event.preventDefault();
  const errorBox = el('teacherError');
  errorBox.classList.add('hidden');
  try {
    const result = await addTeacher({
      name: el('teacherName').value.trim(),
      subject: el('teacherSubject').value.trim(),
      phone: el('teacherPhone').value.trim(),
      password: el('teacherPassword').value.trim() || '1234'
    });
    showToast('Teacher added. Teacher ID: ' + result.id);
    el('addTeacherForm').reset();
    loadTeachers();
  } catch (error) {
    errorBox.textContent = error.message;
    errorBox.classList.remove('hidden');
  }
}

async function handleRemoveTeacher(teacherId, teacherName) {
  // Confirm first: removing also deletes the login account.
  const sure = confirm('Remove ' + teacherName + ' (' + teacherId + ')? ' +
    'Their login account will also be deleted.');
  if (!sure) return;
  try {
    await removeTeacher(teacherId);
    showToast('Teacher removed: ' + teacherId);
    loadTeachers();
  } catch (error) {
    showToast(error.message, true);
  }
}

// ---------- Homework section (teacher + admin) ----------

async function loadStaffHomework() {
  try {
    const homework = await getHomework();
    if (homework.length === 0) {
      el('staffHomeworkList').innerHTML =
        '<div class="empty-state"><strong>No homework yet</strong>Give the first homework using the form above.</div>';
      return;
    }
    el('staffHomeworkList').innerHTML = homework.map(function (h) {
      return '<div class="list-card"><h3>' + safeText(h.subject) + ' — ' +
        safeText(h.group_name) + '</h3><p>' + safeText(h.title) +
        '</p><p class="meta">Due date: ' + (h.due_date || '—') + '</p></div>';
    }).join('');
  } catch (error) {
    showToast(error.message, true);
  }
}

async function handleAddHomework(event) {
  event.preventDefault();
  try {
    await addHomework({
      title: el('homeworkTitle').value.trim(),
      subject: el('homeworkSubject').value.trim(),
      groupName: el('homeworkGroup').value.trim(),
      dueDate: el('homeworkDue').value || null
    });
    showToast('Homework given successfully.');
    el('homeworkForm').reset();
    loadStaffHomework();
  } catch (error) {
    showToast(error.message, true);
  }
}

// ---------- Attendance section ----------

function setAttendanceMode(mode) {
  attendanceMode = mode;
  el('attTabGroup').classList.toggle('active', mode === 'group');
  el('attTabSingle').classList.toggle('active', mode === 'single');
  el('attendanceGroupMode').classList.toggle('hidden', mode !== 'group');
  el('attendanceSingleMode').classList.toggle('hidden', mode !== 'single');
  if (mode === 'group') renderGroupAttendance();
  if (mode === 'single') renderSingleAttendance();
}

function prepareAttendance() {
  if (!el('attDate').value) el('attDate').value = todayDate();
  if (!el('singleDate').value) el('singleDate').value = todayDate();
  setAttendanceMode(attendanceMode);
}

// Show the students of the selected group with status buttons.
async function renderGroupAttendance() {
  const groupName = el('attGroup').value;
  const date = el('attDate').value || todayDate();
  const members = allStudents.filter(function (s) { return s.group_name === groupName; });

  if (members.length === 0) {
    el('groupAttendanceList').innerHTML =
      '<div class="empty-state"><strong>No students in this group</strong>Add students first from the Students section.</div>';
    return;
  }

  // Load already-saved records so the teacher sees current marks.
  groupMarks = {};
  try {
    const records = await getAttendance();
    records.forEach(function (record) {
      if (record.att_date === date && record.mode === 'group') {
        groupMarks[record.student_id] = record.status;
      }
    });
  } catch (error) {
    showToast(error.message, true);
  }

  let html = '<div class="table-wrap"><table class="data-table">' +
    '<tr><th>Student</th><th>Status</th></tr>';
  members.forEach(function (student) {
    const current = groupMarks[student.id] || 'Present';
    html += '<tr><td><strong>' + safeText(student.name) + '</strong><br><small class="muted">' +
      student.id + '</small></td><td><div class="status-picker" data-student="' + student.id + '">' +
      statusButtons(student.id, current) + '</div></td></tr>';
  });
  html += '</table></div>';
  el('groupAttendanceList').innerHTML = html;

  // Connect the status buttons (event delegation: one listener
  // on the whole list instead of one per button).
  el('groupAttendanceList').querySelectorAll('.status-picker button').forEach(function (button) {
    button.addEventListener('click', function () {
      const studentId = button.parentElement.dataset.student;
      groupMarks[studentId] = button.dataset.status;
      button.parentElement.innerHTML = statusButtons(studentId, button.dataset.status);
      renderGroupAttendanceButtonsOnly();
    });
  });
}

// Re-connect buttons after re-drawing one row's buttons.
function renderGroupAttendanceButtonsOnly() {
  el('groupAttendanceList').querySelectorAll('.status-picker button').forEach(function (button) {
    button.onclick = function () {
      const studentId = button.parentElement.dataset.student;
      groupMarks[studentId] = button.dataset.status;
      button.parentElement.innerHTML = statusButtons(studentId, button.dataset.status);
      renderGroupAttendanceButtonsOnly();
    };
  });
}

// Build the four status buttons for one student.
function statusButtons(studentId, selected) {
  return ['Present', 'Absent', 'Leave', 'Late'].map(function (status) {
    const cssClass = status === selected ? 'selected-' + status.toLowerCase() : '';
    return '<button type="button" class="' + cssClass + '" data-status="' + status + '">' + status + '</button>';
  }).join('');
}

function markAllPresent() {
  const groupName = el('attGroup').value;
  allStudents.forEach(function (student) {
    if (student.group_name === groupName) groupMarks[student.id] = 'Present';
  });
  renderGroupAttendance();
}

async function saveGroupAttendance() {
  const groupName = el('attGroup').value;
  const date = el('attDate').value || todayDate();
  const members = allStudents.filter(function (s) { return s.group_name === groupName; });
  if (members.length === 0) {
    showToast('No students in this group.', true);
    return;
  }
  const records = members.map(function (student) {
    return {
      studentId: student.id,
      date: date,
      status: groupMarks[student.id] || 'Present',
      mode: 'group',
      groupName: groupName
    };
  });
  try {
    await saveAttendance(records);
    showToast('Attendance saved for ' + groupName + ' (' + records.length + ' students).');
    loadStaffOverview();
  } catch (error) {
    showToast(error.message, true);
  }
}

// ----- Single student attendance -----

function setSingleStatus(status) {
  singleStatus = status;
  el('singleStatusPicker').querySelectorAll('button').forEach(function (button) {
    button.className = button.dataset.status === status
      ? 'selected-' + status.toLowerCase() : '';
  });
}

// When student/date changes, show the existing record if any.
async function renderSingleAttendance() {
  const studentId = el('singleStudent').value;
  const date = el('singleDate').value || todayDate();
  if (!studentId) return;
  try {
    const records = await getAttendance(studentId);
    const existing = records.find(function (r) {
      return r.att_date === date && r.mode === 'individual';
    });
    if (existing) {
      setSingleStatus(existing.status);
      el('singleExistingNote').textContent =
        'Attendance already marked for this date (' + existing.status + '). Saving will update it.';
    } else {
      setSingleStatus('Present');
      el('singleExistingNote').textContent = 'No individual attendance for this date yet.';
    }
  } catch (error) {
    showToast(error.message, true);
  }
}

async function saveSingleAttendance() {
  const studentId = el('singleStudent').value;
  const date = el('singleDate').value || todayDate();
  if (!studentId) {
    showToast('Please select a student first.', true);
    return;
  }
  const student = allStudents.find(function (s) { return s.id === studentId; });
  try {
    await saveAttendance([{
      studentId: studentId,
      date: date,
      status: singleStatus,
      mode: 'individual',
      groupName: student ? student.group_name : null
    }]);
    showToast('Attendance saved: ' + (student ? student.name : studentId) + ' — ' + singleStatus);
    renderSingleAttendance();
    loadStaffOverview();
  } catch (error) {
    showToast(error.message, true);
  }
}

// ---------- Results section ----------

async function handleAddResult(event) {
  event.preventDefault();
  const marks = Number(el('resultMarks').value);
  const total = Number(el('resultTotal').value);
  const errorBox = el('resultError');
  errorBox.classList.add('hidden');

  if (marks < 0 || marks > total) {
    errorBox.textContent = 'Marks cannot be negative or greater than total marks.';
    errorBox.classList.remove('hidden');
    return;
  }
  try {
    await addResult({
      studentId: el('resultStudent').value,
      subject: el('resultSubject').value.trim(),
      marks: marks,
      total: total
    });
    showToast('Result saved successfully.');
    el('resultForm').reset();
    fillStudentDropdowns();
    loadRecentResults();
  } catch (error) {
    errorBox.textContent = error.message;
    errorBox.classList.remove('hidden');
  }
}

async function loadRecentResults() {
  try {
    const results = await getResults();
    if (results.length === 0) {
      el('recentResultsList').innerHTML =
        '<div class="empty-state"><strong>No results yet</strong>Enter marks using the form above.</div>';
      return;
    }
    let html = '<div class="table-wrap"><table class="data-table">' +
      '<tr><th>Student</th><th>Subject</th><th>Marks</th><th>Grade</th></tr>';
    results.slice(0, 10).forEach(function (result) {
      const percent = Math.round((result.marks / result.total) * 100);
      html += '<tr><td>' + safeText(result.student_name) + ' <small class="muted">(' + result.student_id +
        ')</small></td><td>' + safeText(result.subject) + '</td><td>' + result.marks + ' / ' +
        result.total + '</td><td><strong>' + gradeFromPercent(percent) + '</strong></td></tr>';
    });
    html += '</table></div>';
    el('recentResultsList').innerHTML = html;
  } catch (error) {
    showToast(error.message, true);
  }
}

// ---------- Notices section ----------

async function handleAddNotice(event) {
  event.preventDefault();
  try {
    await addNotice(el('noticeTitle').value.trim(), el('noticeText').value.trim());
    showToast('Notice published for all students.');
    el('noticeForm').reset();
    loadNoticesInto('staffNoticesList');
    loadStaffOverview();
  } catch (error) {
    showToast(error.message, true);
  }
}


// ============================================================
// LOW ATTENDANCE REPORT + LEAVE + FEES
// ============================================================

// Coloured label for a leave application status.
function leaveStatusPill(status) {
  const colours = { Pending: 'pill-amber', Approved: 'pill-green', Rejected: 'pill-red' };
  return '<span class="pill ' + (colours[status] || 'pill-blue') + '">' + status + '</span>';
}

// Alert cards on the teacher/admin overview: low attendance
// count + pending leave count. Red/amber when action is
// needed, green when everything is fine.
async function loadStaffAlerts() {
  try {
    const lowStudents = await getLowAttendanceReport();
    const alertBox = el('lowAttendanceAlert');
    if (lowStudents.length > 0) {
      alertBox.className = 'alert-card alert-warning';
      el('lowAttendanceAlertTitle').innerHTML = '&#9888; Low Attendance Alert';
      el('lowAttendanceAlertText').textContent =
        lowStudents.length + ' student(s) below 75% attendance. Please view the report.';
    } else {
      alertBox.className = 'alert-card alert-ok';
      el('lowAttendanceAlertTitle').textContent = 'Attendance is Healthy';
      el('lowAttendanceAlertText').textContent =
        'No student is below 75% attendance.';
    }
  } catch (error) {
    el('lowAttendanceAlertText').textContent = error.message;
  }

  try {
    const requests = await getLeaveRequests();
    const pending = requests.filter(function (r) { return r.status === 'Pending'; }).length;
    const leaveBox = el('pendingLeaveAlert');
    if (pending > 0) {
      leaveBox.className = 'alert-card alert-warning';
      el('pendingLeaveAlertTitle').innerHTML = '&#9888; Leave Requests Waiting';
      el('pendingLeaveAlertText').textContent =
        pending + ' leave application(s) waiting for approval.';
    } else {
      leaveBox.className = 'alert-card alert-ok';
      el('pendingLeaveAlertTitle').textContent = 'Leave Requests';
      el('pendingLeaveAlertText').textContent = 'No pending leave applications.';
    }
  } catch (error) {
    el('pendingLeaveAlertText').textContent = error.message;
  }
}

// Low Attendance Report table (teacher/admin).
async function loadLowAttendanceReport() {
  try {
    const students = await getLowAttendanceReport();
    if (students.length === 0) {
      el('lowAttendanceList').innerHTML =
        '<div class="empty-state"><strong>All students are above 75% attendance</strong>No student needs a warning right now.</div>';
      return;
    }
    let html = '<div class="table-wrap"><table class="data-table">' +
      '<tr><th>Student</th><th>Class</th><th>Group</th><th>Total Days</th><th>Present</th><th>Attendance</th></tr>';
    students.forEach(function (student) {
      // Below 60% is red (serious), 60-74% is amber (warning).
      const pillClass = student.percentage < 60 ? 'pill-red' : 'pill-amber';
      html += '<tr><td><strong>' + safeText(student.name) + '</strong><br><small class="muted">' +
        student.id + '</small></td><td>' + safeText(student.class_name) + '</td><td>' +
        safeText(student.group_name) + '</td><td>' + student.total_days + '</td><td>' +
        student.present_days + '</td><td><span class="pill ' + pillClass + '">' +
        student.percentage + '%</span></td></tr>';
    });
    html += '</table></div>';
    el('lowAttendanceList').innerHTML = html;
  } catch (error) {
    showToast(error.message, true);
  }
}

// ---------- Leave: student side ----------

async function loadMyLeave() {
  if (!el('leaveFrom').value) el('leaveFrom').value = todayDate();
  if (!el('leaveTo').value) el('leaveTo').value = todayDate();
  try {
    const applications = await getMyLeave(currentStudent.id);
    if (applications.length === 0) {
      el('myLeaveList').innerHTML =
        '<div class="empty-state"><strong>No applications yet</strong>Your leave applications and their status will appear here.</div>';
      return;
    }
    let html = '<div class="table-wrap"><table class="data-table">' +
      '<tr><th>Applied On</th><th>From</th><th>To</th><th>Reason</th><th>Status</th></tr>';
    applications.forEach(function (app) {
      html += '<tr><td>' + app.applied_on + '</td><td>' + app.from_date + '</td><td>' +
        app.to_date + '</td><td>' + safeText(app.reason) + '</td><td>' +
        leaveStatusPill(app.status) + '</td></tr>';
    });
    html += '</table></div>';
    el('myLeaveList').innerHTML = html;
  } catch (error) {
    showToast(error.message, true);
  }
}

async function handleApplyLeave(event) {
  event.preventDefault();
  const fromDate = el('leaveFrom').value;
  const toDate = el('leaveTo').value;
  const reason = el('leaveReason').value.trim();
  const errorBox = el('leaveError');
  errorBox.classList.add('hidden');

  if (toDate < fromDate) {
    errorBox.textContent = 'To date cannot be before from date.';
    errorBox.classList.remove('hidden');
    return;
  }
  try {
    await applyLeave({
      studentId: currentStudent.id,
      fromDate: fromDate, toDate: toDate, reason: reason
    });
    showToast('Leave application submitted. Status: Pending.');
    el('leaveForm').reset();
    loadMyLeave();
  } catch (error) {
    errorBox.textContent = error.message;
    errorBox.classList.remove('hidden');
  }
}

// ---------- Leave: teacher/admin side ----------

async function loadLeaveRequests() {
  try {
    const requests = await getLeaveRequests();
    if (requests.length === 0) {
      el('leaveRequestsList').innerHTML =
        '<div class="empty-state"><strong>No leave requests</strong>Student leave applications will appear here.</div>';
      return;
    }
    el('leaveRequestsList').innerHTML = requests.map(function (request) {
      // Approve/Reject buttons only for pending applications.
      const actions = request.status === 'Pending'
        ? '<div class="form-actions">' +
          '<button class="btn btn-primary btn-small" data-leave-approve="' + request.id + '">Approve</button>' +
          '<button class="btn btn-secondary btn-small" data-leave-reject="' + request.id + '">Reject</button></div>'
        : '';
      return '<div class="list-card"><h3>' + safeText(request.student_name) +
        ' <small class="muted">(' + request.student_id + ' · ' + safeText(request.class_name) +
        ' · ' + safeText(request.group_name) + ')</small> ' + leaveStatusPill(request.status) + '</h3>' +
        '<p>' + safeText(request.reason) + '</p>' +
        '<p class="meta">Leave: ' + request.from_date + ' to ' + request.to_date +
        ' &middot; Applied on ' + request.applied_on + '</p>' + actions + '</div>';
    }).join('');

    // Connect the Approve / Reject buttons.
    el('leaveRequestsList').querySelectorAll('[data-leave-approve]').forEach(function (button) {
      button.addEventListener('click', function () {
        handleLeaveDecision(button.dataset.leaveApprove, 'Approved');
      });
    });
    el('leaveRequestsList').querySelectorAll('[data-leave-reject]').forEach(function (button) {
      button.addEventListener('click', function () {
        handleLeaveDecision(button.dataset.leaveReject, 'Rejected');
      });
    });
  } catch (error) {
    showToast(error.message, true);
  }
}

async function handleLeaveDecision(leaveId, status) {
  try {
    await updateLeaveStatus(leaveId, status);
    showToast('Leave application ' + status.toLowerCase() + '.');
    loadLeaveRequests();
    loadStaffAlerts();
  } catch (error) {
    showToast(error.message, true);
  }
}

// ---------- Fees + receipt ----------

// Receipt number from the payment id: 7 -> RCP-0007
function receiptNumber(id) {
  return 'RCP-' + String(id).padStart(4, '0');
}

// Money format: 2000 -> Rs 2,000.00
function formatAmount(amount) {
  return 'Rs ' + Number(amount).toLocaleString('en-PK', {
    minimumFractionDigits: 2, maximumFractionDigits: 2
  });
}

// Open the printable receipt overlay for one payment.
function openReceipt(payment, studentName, className, groupName) {
  el('receiptNo').textContent = receiptNumber(payment.id);
  el('receiptStudent').textContent = studentName;
  el('receiptStudentId').textContent = payment.student_id;
  el('receiptClass').textContent = className + ' · ' + groupName;
  el('receiptMonth').textContent = payment.month;
  el('receiptAmount').innerHTML = '<strong>' + formatAmount(payment.amount) + '</strong>';
  el('receiptDate').textContent = payment.paid_on;
  el('receiptRemarks').textContent = payment.remarks || '—';
  el('receiptView').classList.remove('hidden');
  document.body.classList.add('receipt-open'); // print CSS uses this
}

function closeReceipt() {
  el('receiptView').classList.add('hidden');
  document.body.classList.remove('receipt-open');
}

// Set today's date + current month in the fee form.
function prepareFeeForm() {
  if (!el('feeDate').value) el('feeDate').value = todayDate();
  if (!el('feeMonth').value) {
    const now = new Date();
    el('feeMonth').value = now.toLocaleString('en-US', { month: 'long' }) + ' ' + now.getFullYear();
  }
}

// Teacher/admin: all payments with a Receipt button each.
async function loadFees() {
  try {
    const payments = await getFees();
    if (payments.length === 0) {
      el('feesList').innerHTML =
        '<div class="empty-state"><strong>No fee payments yet</strong>Record the first payment using the form above.</div>';
      return;
    }
    let html = '<div class="table-wrap"><table class="data-table">' +
      '<tr><th>Receipt No</th><th>Student</th><th>Month</th><th>Amount</th><th>Date Paid</th><th></th></tr>';
    payments.forEach(function (payment, index) {
      html += '<tr><td><code>' + receiptNumber(payment.id) + '</code></td><td><strong>' +
        safeText(payment.student_name) + '</strong><br><small class="muted">' + payment.student_id +
        '</small></td><td>' + safeText(payment.month) + '</td><td>' + formatAmount(payment.amount) +
        '</td><td>' + payment.paid_on + '</td>' +
        '<td><button class="btn btn-secondary btn-small" data-receipt-index="' + index + '">Receipt</button></td></tr>';
    });
    html += '</table></div>';
    el('feesList').innerHTML = html;

    el('feesList').querySelectorAll('[data-receipt-index]').forEach(function (button) {
      button.addEventListener('click', function () {
        const payment = payments[Number(button.dataset.receiptIndex)];
        openReceipt(payment, payment.student_name, payment.class_name, payment.group_name);
      });
    });
  } catch (error) {
    showToast(error.message, true);
  }
}

async function handleAddFee(event) {
  event.preventDefault();
  const errorBox = el('feeError');
  errorBox.classList.add('hidden');
  const studentId = el('feeStudent').value;
  const amount = Number(el('feeAmount').value);
  const month = el('feeMonth').value.trim();
  const paidOn = el('feeDate').value;
  const remarks = el('feeRemarks').value.trim();

  if (!studentId) {
    errorBox.textContent = 'Please select a student first.';
    errorBox.classList.remove('hidden');
    return;
  }
  if (amount <= 0) {
    errorBox.textContent = 'Amount must be greater than zero.';
    errorBox.classList.remove('hidden');
    return;
  }
  try {
    const result = await addFee({
      studentId: studentId, amount: amount, month: month,
      paidOn: paidOn, remarks: remarks
    });
    showToast('Fee payment saved. Receipt No: ' + receiptNumber(result.receiptId));
    el('feeForm').reset();
    prepareFeeForm();
    fillStudentDropdowns();
    el('feeStudent').value = studentId;
    loadFees();
    // Open the receipt right away so it can be printed.
    const student = allStudents.find(function (s) { return s.id === studentId; });
    openReceipt(
      { id: result.receiptId, student_id: studentId, amount: amount,
        month: month, paid_on: paidOn, remarks: remarks },
      student ? student.name : studentId,
      student ? student.class_name : '',
      student ? student.group_name : ''
    );
  } catch (error) {
    errorBox.textContent = error.message;
    errorBox.classList.remove('hidden');
  }
}

// Student: own payment history with Receipt buttons.
async function loadMyFees() {
  try {
    const payments = await getMyFees(currentStudent.id);
    if (payments.length === 0) {
      el('myFeesList').innerHTML =
        '<div class="empty-state"><strong>No fee payments yet</strong>Your fee receipts will appear here after payment.</div>';
      return;
    }
    let html = '<div class="table-wrap"><table class="data-table">' +
      '<tr><th>Receipt No</th><th>Month</th><th>Amount</th><th>Date Paid</th><th></th></tr>';
    payments.forEach(function (payment, index) {
      html += '<tr><td><code>' + receiptNumber(payment.id) + '</code></td><td>' +
        safeText(payment.month) + '</td><td>' + formatAmount(payment.amount) + '</td><td>' +
        payment.paid_on + '</td>' +
        '<td><button class="btn btn-secondary btn-small" data-my-receipt-index="' + index + '">Receipt</button></td></tr>';
    });
    html += '</table></div>';
    el('myFeesList').innerHTML = html;

    el('myFeesList').querySelectorAll('[data-my-receipt-index]').forEach(function (button) {
      button.addEventListener('click', function () {
        const payment = payments[Number(button.dataset.myReceiptIndex)];
        openReceipt(payment, currentStudent.name, currentStudent.class_name, currentStudent.group_name);
      });
    });
  } catch (error) {
    showToast(error.message, true);
  }
}

// ============================================================
// CONNECT BUTTONS AND FORMS TO FUNCTIONS
// (index.html has no inline onclick — everything is wired here)
// ============================================================

function bindEvents() {
  // Navigation links/buttons with data-page="..."
  document.querySelectorAll('[data-page]').forEach(function (item) {
    item.addEventListener('click', function (event) {
      event.preventDefault();
      showPage(item.dataset.page);
      if (item.dataset.scroll) scrollToId(item.dataset.scroll);
    });
  });

  // Login buttons with data-login-role="..."
  document.querySelectorAll('[data-login-role]').forEach(function (item) {
    item.addEventListener('click', function (event) {
      event.preventDefault();
      openLogin(item.dataset.loginRole);
    });
  });

  el('menuBtn').addEventListener('click', toggleMenu);

  // Login role tabs
  ['student', 'teacher', 'admin'].forEach(function (role) {
    el('tab-' + role).addEventListener('click', function () { setLoginRole(role); });
  });

  // Forms
  el('loginForm').addEventListener('submit', handleLogin);
  el('registerForm').addEventListener('submit', handleRegister);
  el('addStudentForm').addEventListener('submit', handleAddStudent);
  el('resultForm').addEventListener('submit', handleAddResult);
  el('noticeForm').addEventListener('submit', handleAddNotice);
  el('leaveForm').addEventListener('submit', handleApplyLeave);
  el('feeForm').addEventListener('submit', handleAddFee);
  el('addTeacherForm').addEventListener('submit', handleAddTeacher);
  el('homeworkForm').addEventListener('submit', handleAddHomework);

  // Fee receipt overlay buttons
  el('printReceiptBtn').addEventListener('click', function () { window.print(); });
  el('closeReceiptBtn').addEventListener('click', closeReceipt);
  el('receiptView').addEventListener('click', function (event) {
    if (event.target === el('receiptView')) closeReceipt();
  });

  // Student dashboard side menu
  document.querySelectorAll('[data-student-section]').forEach(function (button) {
    button.addEventListener('click', function () {
      showStudentSection(button.dataset.studentSection);
    });
  });

  // Staff dashboard side menu + quick action buttons
  document.querySelectorAll('[data-staff-section]').forEach(function (button) {
    button.addEventListener('click', function () {
      showStaffSection(button.dataset.staffSection);
    });
  });

  // Logout buttons (both dashboards)
  document.querySelectorAll('.logout-btn').forEach(function (button) {
    button.addEventListener('click', logout);
  });

  // Print result card
  el('printResultBtn').addEventListener('click', function () { window.print(); });

  // Students search box
  el('studentSearch').addEventListener('input', renderStudentsTable);

  // Attendance tabs and controls
  el('attTabGroup').addEventListener('click', function () { setAttendanceMode('group'); });
  el('attTabSingle').addEventListener('click', function () { setAttendanceMode('single'); });
  el('attGroup').addEventListener('change', renderGroupAttendance);
  el('attDate').addEventListener('change', renderGroupAttendance);
  el('singleStudent').addEventListener('change', renderSingleAttendance);
  el('singleDate').addEventListener('change', renderSingleAttendance);
  el('markAllBtn').addEventListener('click', markAllPresent);
  el('saveGroupAttendanceBtn').addEventListener('click', saveGroupAttendance);
  el('saveSingleAttendanceBtn').addEventListener('click', saveSingleAttendance);

  // Single-student status buttons
  el('singleStatusPicker').querySelectorAll('button').forEach(function (button) {
    button.addEventListener('click', function () { setSingleStatus(button.dataset.status); });
  });
}

// ---------- Start the app ----------
document.addEventListener('DOMContentLoaded', function () {
  bindEvents();
  setLoginRole('student');
  showPage('home');
});
