import sqlite3
import os
path = os.path.abspath(os.path.join('prisma', 'dev.db'))
print('DB_PATH', path)
conn = sqlite3.connect(path)
cur = conn.cursor()
print('\nDepartments:')
for row in cur.execute("SELECT id, name, code, headId FROM Department ORDER BY name LIMIT 50"):
    print(row)
print('\nUsers with department refs:')
for row in cur.execute("SELECT id, name, email, role, departmentId, departmentName FROM User WHERE departmentId IS NOT NULL OR departmentName IS NOT NULL ORDER BY name LIMIT 50"):
    print(row)
print('\nManagers:')
for row in cur.execute("SELECT id, name, email, role, departmentId, departmentName FROM User WHERE role = 'MANAGER' ORDER BY name LIMIT 50"):
    print(row)
conn.close()
