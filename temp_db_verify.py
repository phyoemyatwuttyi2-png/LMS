import sqlite3
import os

path = 'prisma/dev.db'
print('DB exists:', os.path.exists(path))
conn = sqlite3.connect(path)
cur = conn.cursor()
for tbl in ['User', 'EmployeeRecord', 'LeaveRequest', 'LeaveBalance', 'AuditLog']:
    try:
        count = cur.execute(f"SELECT COUNT(*) FROM \"{tbl}\"").fetchone()[0]
    except Exception as e:
        count = f'ERROR: {e}'
    print(f'{tbl} count:', count)

print('User schema:')
for row in cur.execute('PRAGMA table_info("User")'):
    print(row)

print('Sample user rows:')
for row in cur.execute('SELECT employeeId, username, email, role, isActive, mustChangePassword FROM "User" ORDER BY employeeId LIMIT 10'):
    print(row)

conn.close()
