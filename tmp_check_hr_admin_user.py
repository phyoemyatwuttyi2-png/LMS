import sqlite3

conn = sqlite3.connect('prisma/dev.db')
cur = conn.cursor()

print('HR admin by email:')
for row in cur.execute('SELECT id, employeeId, email, name, role, isActive, departmentName FROM "User" WHERE email = ?', ('hr@skylark.com',)):
    print(row)

print('\nHR admin by employeeId:')
for row in cur.execute('SELECT id, employeeId, email, name, role, isActive, departmentName FROM "User" WHERE employeeId = ?', ('HR-0001',)):
    print(row)

print('\nLeave balances for HR admin user:')
for row in cur.execute('SELECT id, leaveType, allocatedDays, usedDays, remainingDays, carriedForward FROM LeaveBalance WHERE userId = (SELECT id FROM "User" WHERE employeeId = ?)', ('HR-0001',)):
    print(row)

print('\nEmployeeRecord for HR admin:')
for row in cur.execute('SELECT employeeId, isActive, joinDate FROM EmployeeRecord WHERE employeeId = ?', ('HR-0001',)):
    print(row)

conn.close()
