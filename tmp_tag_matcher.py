from pathlib import Path
import re
text = Path('src/components/staff/assigned-tasks.tsx').read_text(encoding='utf-8')
lines = text.splitlines()
open_tags = re.compile(r'<([A-Za-z0-9_:\.]+)(?=[\s>])')
close_tags = re.compile(r'</([A-Za-z0-9_:\.]+)>')
self_close = re.compile(r'<([A-Za-z0-9_:\.]+)([^>]*)/>' )
for i, line in enumerate(lines, 1):
    opens = open_tags.findall(line)
    closes = close_tags.findall(line)
    selfs = self_close.findall(line)
    # filter out open tags that are actually closing tags and self-closing tags
    filtered_opens = [t for t in opens if not line.strip().startswith(f'</{t}') and not f'<{t}' in [f'<{s[0]}' for s in selfs]]
    if opens or closes:
        print(f'{i:03}: opens={opens} closes={closes} selfs={[s[0] for s in selfs]} line={line.strip()}')
