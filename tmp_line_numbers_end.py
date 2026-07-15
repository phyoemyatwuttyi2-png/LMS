from pathlib import Path
lines = Path('src/components/staff/assigned-tasks.tsx').read_text(encoding='utf-8').splitlines()
for i in range(380, 401):
    print(f'{i}: {lines[i-1]}')
