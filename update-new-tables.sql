-- ============================================================
-- STUDENT PORTAL — Update: add 3 new tables
-- (leave_requests + fees + teachers)
--
-- WHY THIS FILE?
-- New features need three new tables:
--   leave_requests = Leave Application feature
--   fees           = Fee Receipt feature
--   teachers       = Admin adds/removes teachers feature
-- If your database is already created and has
-- students/attendance in it, run ONLY this small file.
-- It adds the new tables and touches nothing else,
-- so all your existing data stays safe.
--
-- HOW TO RUN:
--   1. Open MySQL Workbench and connect to your local MySQL.
--   2. Open this file (File > Open SQL Script).
--   3. Click the lightning (Execute) button.
--
-- IMPORTANT:
--   - Do NOT run database.sql again. That file rebuilds the
--     whole database and would DELETE your existing records.
--   - This file is safe to run more than once: CREATE TABLE
--     IF NOT EXISTS means "create only if it is missing",
--     and INSERT IGNORE skips a row that already exists,
--     so running it again changes nothing.
-- ============================================================

USE student_portal;

-- ------------------------------------------------------------
-- Table: leave_requests  (CHILD table of students)
-- One row = one leave application of one student.
-- students 1:N leave_requests (one student, many applications).
-- status starts as 'Pending' (DEFAULT) and the teacher/admin
-- updates it to 'Approved' or 'Rejected'.
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS leave_requests (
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
-- students 1:N fees (one student, many payments).
-- id is AUTO_INCREMENT and is also used as the receipt
-- number, for example id 7 = Receipt RCP-0007.
-- amount is DECIMAL(10,2), the correct type for money.
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS fees (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    student_id VARCHAR(20) NOT NULL,
    amount     DECIMAL(10,2) NOT NULL,
    month      VARCHAR(20) NOT NULL,
    paid_on    DATE NOT NULL,
    remarks    VARCHAR(255),
    FOREIGN KEY (student_id) REFERENCES students(id)
);

-- ------------------------------------------------------------
-- Table: teachers  (teacher profiles)
-- One row per teacher. Only the ADMIN adds/removes teachers.
-- The id (TCH-001, TCH-002, ...) is also the login ID: the
-- matching login row (password + role 'teacher') is in the
-- users table with the SAME id (1-to-1 relationship).
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS teachers (
    id         VARCHAR(20) PRIMARY KEY,
    name       VARCHAR(100) NOT NULL,
    subject    VARCHAR(100) NOT NULL,
    phone      VARCHAR(30),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Profile row for the first teacher, whose login account
-- (TCH-001) already exists in the users table.
-- INSERT IGNORE = insert only if this ID is not there yet,
-- so running this file again will not create a duplicate.
INSERT IGNORE INTO teachers (id, name, subject, phone) VALUES
('TCH-001', 'Main Teacher', 'General', NULL);

-- Keep the login name matching the profile name.
UPDATE users SET name = 'Main Teacher'
WHERE id = 'TCH-001' AND role = 'teacher' AND name = 'Class Teacher';

-- Quick check: all 9 tables should appear in this list.
SHOW TABLES;
