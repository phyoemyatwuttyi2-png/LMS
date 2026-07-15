import sqlite3

conn = sqlite3.connect('prisma/dev.db')
cur = conn.cursor()
print('RestrictedDate rows:')
for row in cur.execute('SELECT id, name, date, teamName, managerId FROM RestrictedDate'):
    print(row)
print() 
print('User rows:')
for row in cur.execute('SELECT id, name, employeeId, departmentName, departmentId, role FROM User LIMIT 50'):
    print(row)
conn.close()
