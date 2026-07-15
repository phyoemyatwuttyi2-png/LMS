from pathlib import Path
text = Path('src/components/staff/assigned-tasks.tsx').read_text(encoding='utf-8')
lines = text.splitlines()
brace = 0
paren = 0
brace_history = []
paren_history = []
for idx, line in enumerate(lines, start=1):
    in_str = None
    escaped = False
    for ch in line:
        if in_str:
            if escaped:
                escaped = False
            elif ch == '\\':
                escaped = True
            elif ch == in_str:
                in_str = None
            continue
        if ch in ('"', "'", '`'):
            in_str = ch
            continue
        if ch == '{':
            brace += 1
        elif ch == '}':
            brace -= 1
        elif ch == '(':
            paren += 1
        elif ch == ')':
            paren -= 1
    brace_history.append((idx, brace, line.strip()))
    paren_history.append((idx, paren))
for idx in range(170, 391):
    if idx <= len(lines):
        b = brace_history[idx-1][1]
        p = paren_history[idx-1][1]
        if idx in {173, 180, 187, 194, 202, 210, 218, 226, 234, 242, 250, 258, 266, 274, 282, 290, 298, 306, 314, 322, 330, 338, 346, 354, 362, 370, 378, 379}:
            print(f"{idx}: brace={b} paren={p} line={lines[idx-1].strip()}")
print('final', brace, paren)
