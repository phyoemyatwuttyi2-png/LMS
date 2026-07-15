import sqlite3, os
name = 'prisma/dev.db'
print('DB', name, 'exists', os.path.exists(name))
conn = sqlite3.connect(name)
c = conn.cursor()
print('User schema:')
for row in c.execute('PRAGMA table_info("User")'):
    print(row)
print('EmployeeRecord schema:')
for row in c.execute('PRAGMA table_info("EmployeeRecord")'):
    print(row)
print('User count', c.execute('SELECT COUNT(*) FROM "User"').fetchone()[0])
print('EmployeeRecord count', c.execute('SELECT COUNT(*) FROM EmployeeRecord').fetchone()[0])
print('Sample users:')
for row in c.execute('SELECT employeeId, username, email, role, isActive FROM "User" LIMIT 5'):
    print(row)
conn.close()
