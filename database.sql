-- ============================================================
-- STUDENT PORTAL — MySQL Database
-- Web Engineering + Database Systems Project
-- University of Mianwali
--
-- HOW TO RUN:
--   1. Open MySQL Workbench and connect to your local MySQL.
--   2. Open this file (File > Open SQL Script).
--   3. Click the lightning (Execute) button.
-- It creates the database and all tables, plus the two staff
-- login accounts (Admin and Teacher) needed to enter the system.
-- Students are added later from the website itself.
-- WARNING: running it again deletes all existing records and
-- rebuilds the database from scratch, so run it only once.
--
-- KEY CONCEPTS USED IN THIS FILE (for viva):
--   PRIMARY KEY    = unique ID of every row. It can never be
--                    empty (NULL) and never repeat.
--   FOREIGN KEY    = a column that links one table to the
--                    PRIMARY KEY of another table. It keeps
--                    the data connected and correct.
--   UNIQUE KEY     = a combination of columns that cannot
--                    repeat, so duplicate records are blocked.
--   AUTO_INCREMENT = MySQL automatically gives the next number
--                    (1, 2, 3, ...) to every new row.
--   NOT NULL       = this column must always have a value.
--   ENUM           = the column can hold only one value from
--                    a fixed list, e.g. 'Present' or 'Absent'.
--   VARCHAR(n)     = text of maximum n characters.
-- ============================================================

CREATE DATABASE IF NOT EXISTS student_portal;
USE student_portal;

-- Drop old tables first (children before parents) so the script
-- can be re-run without errors. Child tables are dropped first
-- because they hold FOREIGN KEYs pointing to parent tables.
DROP TABLE IF EXISTS attendance;
DROP TABLE IF EXISTS leave_requests;
DROP TABLE IF EXISTS fees;
DROP TABLE IF EXISTS results;
DROP TABLE IF EXISTS homework;
DROP TABLE IF EXISTS notices;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS teachers;
DROP TABLE IF EXISTS students;

-- ------------------------------------------------------------
-- Table: students  (the PARENT table)
-- One row per student. This table stores only the student's
-- profile. Attendance and results are stored in separate
-- tables and linked here through FOREIGN KEYs, so the
-- student's name is written only once (normalization).
-- The id (ST-101, ST-102, ...) is also the login ID.
-- ------------------------------------------------------------
CREATE TABLE students (
    id         VARCHAR(20)  PRIMARY KEY,  -- unique ID of each student
    name       VARCHAR(100) NOT NULL,     -- NOT NULL = name is compulsory
    class_name VARCHAR(50)  NOT NULL,
    group_name VARCHAR(100) NOT NULL,     -- batch / group of the student
    phone      VARCHAR(30)                -- optional, may stay empty
);

-- ------------------------------------------------------------
-- Table: teachers  (teacher profiles)
-- One row per teacher. Only the ADMIN adds/removes teachers;
-- a teacher manages students, not the whole website.
-- The id (TCH-001, TCH-002, ...) is also the login ID.
-- A teacher has TWO rows with the SAME id: this profile row
-- here, and a login row in the users table below (password
-- + role 'teacher'). This is a 1-to-1 relationship between
-- teachers and users, connected by the same id value.
-- created_at is a TIMESTAMP filled automatically by MySQL.
-- ------------------------------------------------------------
CREATE TABLE teachers (
    id         VARCHAR(20) PRIMARY KEY,  -- unique ID, e.g. TCH-001
    name       VARCHAR(100) NOT NULL,
    subject    VARCHAR(100) NOT NULL,
    phone      VARCHAR(30),              -- optional, may stay empty
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ------------------------------------------------------------
-- Table: users  (login accounts)
-- One row per login account: student, teacher or admin.
-- role is an ENUM, so only these three values are allowed.
-- student_id is a FOREIGN KEY: for a student account it points
-- to that student's row in the students table (1-to-1
-- relationship). For teacher/admin it stays NULL.
-- NOTE (viva point): passwords are stored as plain text only
-- to keep this academic project simple and easy to explain.
-- A production system must store hashed passwords
-- (for example with bcrypt).
-- ------------------------------------------------------------
CREATE TABLE users (
    id         VARCHAR(20) PRIMARY KEY,          -- login ID, e.g. ST-101
    password   VARCHAR(100) NOT NULL,
    role       ENUM('student', 'teacher', 'admin') NOT NULL,
    name       VARCHAR(100) NOT NULL,
    student_id VARCHAR(20),                      -- only for student accounts
    FOREIGN KEY (student_id) REFERENCES students(id)
);

-- ------------------------------------------------------------
-- Table: attendance  (CHILD table of students)
-- One row = one student's attendance for one day.
-- One student has MANY attendance rows, so this is a
-- 1-to-many relationship (students 1:N attendance).
-- student_id is a FOREIGN KEY, so attendance can only be
-- saved for a student who really exists in students.
-- mode = 'group' (marked with the whole batch) or
--        'individual' (marked for a single student).
-- The UNIQUE KEY on (student_id, att_date, mode) stops
-- duplicate records: the same student cannot be marked
-- twice for the same day in the same mode. Saving again
-- UPDATES the old record instead of creating a duplicate.
-- id is AUTO_INCREMENT: MySQL numbers the rows 1, 2, 3...
-- ------------------------------------------------------------
CREATE TABLE attendance (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    student_id VARCHAR(20) NOT NULL,
    att_date   DATE NOT NULL,
    status     ENUM('Present', 'Absent', 'Leave', 'Late') NOT NULL,
    mode       ENUM('group', 'individual') NOT NULL DEFAULT 'group',
    group_name VARCHAR(100),
    UNIQUE KEY one_record_per_day (student_id, att_date, mode),
    FOREIGN KEY (student_id) REFERENCES students(id)
);

-- ------------------------------------------------------------
-- Table: results  (CHILD table of students)
-- One row = marks of one student in one subject/test.
-- One student has MANY result rows (1-to-many relationship).
-- marks and total are INT (whole numbers) so we can calculate
-- percentages and averages with SQL aggregate functions.
-- created_at is a TIMESTAMP: MySQL fills it automatically
-- with the current date and time (DEFAULT CURRENT_TIMESTAMP).
-- ------------------------------------------------------------
CREATE TABLE results (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    student_id VARCHAR(20) NOT NULL,
    subject    VARCHAR(100) NOT NULL,
    marks      INT NOT NULL,
    total      INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES students(id)
);

-- ------------------------------------------------------------
-- Table: homework
-- Assignments given to a whole group. This is an independent
-- table: it has no FOREIGN KEY because homework belongs to a
-- group, not to one single student.
-- ------------------------------------------------------------
CREATE TABLE homework (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    title      VARCHAR(200) NOT NULL,
    subject    VARCHAR(100) NOT NULL,
    group_name VARCHAR(100) NOT NULL,
    due_date   DATE
);

-- ------------------------------------------------------------
-- Table: notices
-- Announcements published by the ADMIN for everyone.
-- (Teachers manage students; notices are admin work.)
-- Also an independent table (no FOREIGN KEY needed).
-- message is TEXT because a notice can be longer than
-- VARCHAR allows comfortably.
-- ------------------------------------------------------------
CREATE TABLE notices (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    title      VARCHAR(200) NOT NULL,
    message    TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ------------------------------------------------------------
-- Table: leave_requests  (CHILD table of students)
-- One row = one leave application of one student.
-- One student can apply many times, so this is a 1-to-many
-- relationship (students 1:N leave_requests).
-- student_id is a FOREIGN KEY, so a leave application can
-- only exist for a student who really exists.
-- status is an ENUM with DEFAULT 'Pending': every new
-- application starts as Pending, then the teacher/admin
-- updates it to Approved or Rejected.
-- applied_on is a TIMESTAMP filled automatically by MySQL
-- (DEFAULT CURRENT_TIMESTAMP) when the student applies.
-- ------------------------------------------------------------
CREATE TABLE leave_requests (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    student_id VARCHAR(20) NOT NULL,
    from_date  DATE NOT NULL,
    to_date    DATE NOT NULL,
    reason     VARCHAR(255) NOT NULL,
    status     ENUM('Pending', 'Approved', 'Rejected') NOT NULL DEFAULT 'Pending',
    applied_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES students(id)
);


-- ------------------------------------------------------------
-- Table: fees  (CHILD table of students)
-- One row = one fee payment of one student.
-- One student pays fees many times (every month), so this is
-- a 1-to-many relationship (students 1:N fees).
-- student_id is a FOREIGN KEY, so a payment can only exist
-- for a student who really exists in the students table.
-- id is AUTO_INCREMENT (1, 2, 3, ...). This id is also used
-- as the RECEIPT NUMBER, for example id 7 = Receipt RCP-0007.
-- amount is DECIMAL(10,2): a number with 2 digits after the
-- decimal point, which is the correct type for money.
-- month is stored as text like 'December 2026' so the receipt
-- can print it directly.
-- ------------------------------------------------------------
CREATE TABLE fees (
    id         INT AUTO_INCREMENT PRIMARY KEY,  -- also the receipt number
    student_id VARCHAR(20) NOT NULL,
    amount     DECIMAL(10,2) NOT NULL,
    month      VARCHAR(20) NOT NULL,            -- e.g. 'December 2026'
    paid_on    DATE NOT NULL,
    remarks    VARCHAR(255),                    -- optional note
    FOREIGN KEY (student_id) REFERENCES students(id)
);

-- ============================================================
-- STAFF LOGIN ACCOUNTS
-- Only these two accounts are created by this script, so the
-- system can be entered for the first time. Students register
-- themselves from the website (or are added by the admin) and
-- receive their own Student ID. Keep these staff passwords
-- private — they are not shown anywhere on the website.
-- ============================================================

INSERT INTO users (id, password, role, name, student_id) VALUES
('ADMIN-001', '1234', 'admin',   'Administrator', NULL),
('TCH-001',   '1234', 'teacher', 'Main Teacher', NULL);

-- Profile row for the first teacher (same ID as the login
-- account above). The admin can add more teachers from the
-- website: Admin dashboard > Teachers > Add New Teacher.
INSERT INTO teachers (id, name, subject, phone) VALUES
('TCH-001', 'Main Teacher', 'General', NULL);

-- Quick check: show how many records were created.
-- UNION ALL joins the counts of all 9 tables into one result.
SELECT 'students' AS table_name, COUNT(*) AS records FROM students
UNION ALL SELECT 'teachers', COUNT(*) FROM teachers
UNION ALL SELECT 'users', COUNT(*) FROM users
UNION ALL SELECT 'attendance', COUNT(*) FROM attendance
UNION ALL SELECT 'results', COUNT(*) FROM results
UNION ALL SELECT 'homework', COUNT(*) FROM homework
UNION ALL SELECT 'notices', COUNT(*) FROM notices
UNION ALL SELECT 'leave_requests', COUNT(*) FROM leave_requests
UNION ALL SELECT 'fees', COUNT(*) FROM fees;
