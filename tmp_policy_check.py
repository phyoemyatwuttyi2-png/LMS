import sqlite3
conn = sqlite3.connect('prisma/dev.db')
cur = conn.cursor()
print('Leave policies:')
for row in cur.execute('SELECT id, name, targetRoles, isActive FROM LeavePolicy ORDER BY createdAt'):
    print(row)
print('\nLeave type configs count:')
for row in cur.execute('SELECT policyId, code, maxDaysPerYear FROM LeaveTypeConfig ORDER BY policyId, code'):
    print(row)
conn.close()
