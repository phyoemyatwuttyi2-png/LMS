import sqlite3
import os

files = [
    'prisma/dev.db',
    'prisma/dev.db.backup',
    'prisma/dev.db.backup.20260621202836',
    'prisma/dev.db.backup.20260621203743',
    'prisma/dev.db.pre-reset-backup',
]

for path in files:
    print('FILE:', path, os.path.exists(path))
    if not os.path.exists(path):
        continue
    try:
        conn = sqlite3.connect(path)
        cur = conn.cursor()
        print('USER SCHEMA:')
        for row in cur.execute('PRAGMA table_info("User")'):
            print(row)
        print('EMPLOYEERECORD SCHEMA:')
        for row in cur.execute('PRAGMA table_info("EmployeeRecord")'):
            print(row)
        print('USER COUNT:', cur.execute('SELECT COUNT(*) FROM "User"').fetchone()[0])
        print('SAMPLE USERS:')
        for row in cur.execute('SELECT employeeId, username, email, role, isActive FROM "User" LIMIT 5'):
            print(row)
        conn.close()
    except Exception as e:
        print('ERROR:', repr(e))
    print('---')
