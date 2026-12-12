-- ============================================================
-- STUDENT PORTAL — Useful SQL Queries
-- Database Systems Project | University of Mianwali
--
-- These queries show the main SQL concepts of our syllabus
-- working on the real project database. Open this file in
-- MySQL Workbench, select any one query and press Execute
-- (lightning button) to see its result.
-- First make sure database.sql has been run once.
-- ============================================================

USE student_portal;

-- ------------------------------------------------------------
-- Query 1: SELECT with WHERE
-- Show all students of one group.
-- WHERE filters the rows: only matching rows are shown.
-- ------------------------------------------------------------
SELECT id, name, class_name, phone
FROM students
WHERE group_name = 'Morning Batch';

-- ------------------------------------------------------------
-- Query 2: SELECT with LIKE (search)
-- Search students whose name contains the letter 'a'.
-- % means "any characters", so '%a%' finds 'a' anywhere.
-- This is the same idea as the search box on the website.
-- ------------------------------------------------------------
SELECT id, name, class_name, group_name
FROM students
WHERE name LIKE '%a%';

-- ------------------------------------------------------------
-- Query 3: ORDER BY
-- Show all students in alphabetical order of name.
-- ASC = ascending (A to Z), DESC = descending (Z to A).
-- ------------------------------------------------------------
SELECT id, name, class_name, group_name
FROM students
ORDER BY name ASC;

-- ------------------------------------------------------------
-- Query 4: INSERT (Create — the C of CRUD)
-- Add a new student record. The website does exactly this
-- when a student registers or the admin adds a student.
-- ------------------------------------------------------------
INSERT INTO students (id, name, class_name, group_name, phone)
VALUES ('ST-999', 'Test Student', 'Class 9', 'Morning Batch', '0300-0000000');

-- ------------------------------------------------------------
-- Query 5: UPDATE (the U of CRUD)
-- Change the phone number of one student.
-- Always use WHERE with UPDATE, otherwise every row changes.
-- ------------------------------------------------------------
UPDATE students
SET phone = '0301-1111111'
WHERE id = 'ST-999';

-- ------------------------------------------------------------
-- Query 6: DELETE (the D of CRUD)
-- Remove the test student added in Query 4.
-- Always use WHERE with DELETE, otherwise all rows are deleted.
-- ------------------------------------------------------------
DELETE FROM students
WHERE id = 'ST-999';

-- ------------------------------------------------------------
-- Query 7: JOIN — students + attendance
-- Attendance table stores only student_id, not the name.
-- JOIN connects the two tables through the FOREIGN KEY
-- (attendance.student_id = students.id) so we can show the
-- student's NAME with every attendance record.
-- ------------------------------------------------------------
SELECT s.id, s.name, a.att_date, a.status, a.mode
FROM students s
JOIN attendance a ON a.student_id = s.id
ORDER BY a.att_date DESC;

-- ------------------------------------------------------------
-- Query 8: JOIN — students + results
-- Show every result with the student's name and percentage.
-- Percentage is calculated inside SQL: marks / total * 100.
-- ------------------------------------------------------------
SELECT s.id, s.name, r.subject, r.marks, r.total,
       ROUND(r.marks / r.total * 100, 1) AS percentage
FROM students s
JOIN results r ON r.student_id = s.id
ORDER BY percentage DESC;

-- ------------------------------------------------------------
-- Query 9: GROUP BY with COUNT — attendance percentage
-- GROUP BY collects all rows of one student into one group.
-- COUNT(*) counts total days, and SUM with a condition counts
-- only the Present days. Together they give the percentage.
-- ------------------------------------------------------------
SELECT s.id, s.name,
       COUNT(*) AS total_days,
       SUM(a.status = 'Present') AS present_days,
       ROUND(SUM(a.status = 'Present') / COUNT(*) * 100, 1) AS attendance_percent
FROM students s
JOIN attendance a ON a.student_id = s.id
GROUP BY s.id, s.name
ORDER BY attendance_percent DESC;

-- ------------------------------------------------------------
-- Query 10: Aggregate functions AVG, MAX, MIN
-- Class average, highest and lowest marks in each subject.
-- AVG = average, MAX = maximum, MIN = minimum.
-- ------------------------------------------------------------
SELECT subject,
       COUNT(*) AS tests,
       ROUND(AVG(marks), 1) AS average_marks,
       MAX(marks) AS highest_marks,
       MIN(marks) AS lowest_marks
FROM results
GROUP BY subject;

-- ------------------------------------------------------------
-- Query 11: COUNT with GROUP BY — students per group
-- How many students are in each batch/group?
-- ------------------------------------------------------------
SELECT group_name, COUNT(*) AS total_students
FROM students
GROUP BY group_name
ORDER BY total_students DESC;

-- ------------------------------------------------------------
-- Query 12: Today's attendance report
-- CURDATE() returns today's date automatically.
-- This shows who is Present/Absent today, with names (JOIN).
-- ------------------------------------------------------------
SELECT s.id, s.name, s.group_name, a.status
FROM students s
JOIN attendance a ON a.student_id = s.id
WHERE a.att_date = CURDATE()
ORDER BY s.group_name, s.name;

-- ------------------------------------------------------------
-- Query 13: GROUP BY + HAVING — Low Attendance Report
-- This is the exact query behind the Low Attendance Alert
-- on the teacher dashboard.
-- GROUP BY collects each student's attendance rows into one
-- group. COUNT(*) = total days, SUM(...) = present days
-- (Present + Late). HAVING filters AFTER grouping: WHERE
-- cannot be used because the percentage is calculated from
-- the group. HAVING keeps only students below 75%.
-- ------------------------------------------------------------
SELECT s.id, s.name, s.class_name, s.group_name,
       COUNT(*) AS total_days,
       SUM(a.status IN ('Present', 'Late')) AS present_days,
       ROUND(SUM(a.status IN ('Present', 'Late')) / COUNT(*) * 100, 1) AS percentage
FROM students s
JOIN attendance a ON a.student_id = s.id
GROUP BY s.id, s.name, s.class_name, s.group_name
HAVING percentage < 75
ORDER BY percentage ASC;

-- ------------------------------------------------------------
-- Query 14: JOIN — pending leave applications
-- Leave requests store only student_id, so JOIN brings the
-- student name. WHERE shows only applications still waiting
-- for the teacher's decision (status = 'Pending').
-- Approving in the website runs an UPDATE like:
--   UPDATE leave_requests SET status = 'Approved' WHERE id = 1;
-- ------------------------------------------------------------
SELECT l.id, s.name, s.class_name, l.from_date, l.to_date,
       l.reason, l.status, l.applied_on
FROM leave_requests l
JOIN students s ON s.id = l.student_id
WHERE l.status = 'Pending'
ORDER BY l.id DESC;

-- ------------------------------------------------------------
-- Query 15: GROUP BY + SUM — total fee collection per month
-- SUM(amount) adds all payments of one month together.
-- GROUP BY month makes one row per month, so we can see how
-- much fee was collected in each month.
-- ------------------------------------------------------------
SELECT month,
       COUNT(*) AS payments,
       SUM(amount) AS total_collected
FROM fees
GROUP BY month
ORDER BY MIN(paid_on);

-- ------------------------------------------------------------
-- Query 16: Teachers list + role check
-- The teachers table holds teacher profiles; the users table
-- holds their login accounts with the SAME id (1-to-1).
-- JOIN shows each teacher with their login role. Only the
-- admin can add/remove teachers (INSERT/DELETE on both
-- tables together); a teacher manages students only.
-- ------------------------------------------------------------
SELECT t.id, t.name, t.subject, t.phone, u.role
FROM teachers t
JOIN users u ON u.id = t.id
ORDER BY t.id;
