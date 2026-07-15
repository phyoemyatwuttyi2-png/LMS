import sqlite3
conn = sqlite3.connect('prisma/dev.db')
cur = conn.cursor()
name = 'DAW MI MI'
for row in cur.execute('SELECT id, employeeId, role, joinDate, employmentType, email FROM "User" WHERE name = ? COLLATE NOCASE', (name,)):
    print('USER:', row)
    for bal in cur.execute('SELECT leaveType, allocatedDays, remainingDays, usedDays FROM LeaveBalance WHERE userId = ?', (row[0],)):
        print('BAL:', bal)
conn.close()
