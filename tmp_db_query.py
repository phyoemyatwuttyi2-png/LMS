import sqlite3

conn = sqlite3.connect('prisma/dev.db')
cur = conn.cursor()

print('HR/MANAGER users:')
rows = cur.execute('SELECT id, employeeId, role, joinDate, employmentType FROM "User" WHERE role IN (\'HR_ADMIN\',\'MANAGER\') ORDER BY role, employeeId LIMIT 20').fetchall()
print(rows)

print('Leave balances:')
rows = cur.execute('SELECT id, userId, leaveType, allocatedDays, remainingDays, usedDays FROM LeaveBalance WHERE userId IN (SELECT id FROM "User" WHERE role IN (\'HR_ADMIN\',\'MANAGER\')) ORDER BY userId, leaveType LIMIT 50').fetchall()
print(rows)

conn.close()
