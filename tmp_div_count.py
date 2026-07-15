from pathlib import Path
text = Path('src/components/staff/assigned-tasks.tsx').read_text(encoding='utf-8')
lines = text.splitlines()
open_count = 0
close_count = 0
for i, line in enumerate(lines, start=1):
    opens = line.count('<div')
    closes = line.count('</div>')
    if 239 <= i <= 380 and (opens or closes):
        open_count += opens
        close_count += closes
        print(f'{i:03}: open+={opens} close+={closes} cum_open={open_count} cum_close={close_count} line={line.strip()}')
print('final', open_count, close_count)
