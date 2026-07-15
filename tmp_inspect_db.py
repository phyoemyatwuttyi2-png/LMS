import sqlite3
import os
path = os.path.abspath('prisma/dev.db')
print('DB_PATH', path)
conn = sqlite3.connect(path)
cur = conn.cursor()
cur.execute("PRAGMA table_info('Blacklist')")
rows = cur.fetchall()
print('COLUMNS')
for row in rows:
    print(row)
cur.execute("SELECT sql FROM sqlite_master WHERE type='table' AND name='Blacklist'")
print('TABLE_SQL')
print(cur.fetchone())
conn.close()
