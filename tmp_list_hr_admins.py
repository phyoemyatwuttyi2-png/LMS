import sqlite3
conn = sqlite3.connect('prisma/dev.db')
cur = conn.cursor()
print('HR admins:')
for row in cur.execute('SELECT id, employeeId, name, role, email, joinDate, employmentType FROM "User" WHERE role = ? ORDER BY employeeId', ('HR_ADMIN',)):
    print(row)
    for bal in cur.execute('SELECT leaveType, allocatedDays, remainingDays, usedDays FROM LeaveBalance WHERE userId = ? ORDER BY leaveType', (row[0],)):
        print('  BAL:', bal)
print('\nHR admins with no leave balances:')
for row in cur.execute('SELECT id, employeeId, name FROM "User" WHERE role = ? AND NOT EXISTS(SELECT 1 FROM LeaveBalance lb WHERE lb.userId = "User".id)', ('HR_ADMIN',)):
    print(row)
conn.close()
