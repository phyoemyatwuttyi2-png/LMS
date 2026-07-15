from pathlib import Path
import re
text = Path('src/components/staff/assigned-tasks.tsx').read_text(encoding='utf-8')
lines = text.splitlines()
open_re = re.compile(r'<([A-Za-z0-9_:\.]+)(?=[\s>/])')
close_re = re.compile(r'</([A-Za-z0-9_:\.]+)>')
self_close_re = re.compile(r'<([A-Za-z0-9_:\.]+)([^>]*)/>')
stack=[]
for i,line in enumerate(lines,1):
    # remove JS expressions inside braces for this simplistic parser, to avoid confusing tags in JS
    stripped=line
    # find self-closing tags first
    for m in self_close_re.finditer(line):
        # ignore self closing
        pass
    # remove content of self closing tags from line
    line2=self_close_re.sub('', line)
    # close tags
    for m in close_re.finditer(line2):
        tag=m.group(1)
        if stack and stack[-1]==tag:
            stack.pop()
        else:
            print(f'{i}: stray close </{tag}> stack={stack}')
    # open tags, excluding those that are actually close tags already processed or self closing
    for m in open_re.finditer(line2):
        tag = m.group(1)
        if line2[m.start():].startswith('</'):
            continue
        if line2[m.end()-1] == '/':
            continue
        if tag in ('input','img','br','hr','meta','link'):
            continue
        stack.append(tag)
    if i>=239 and i<=380 and len(stack)>40:
        print(f'{i}: stack size {len(stack)} top {stack[-5:]}')
print('final stack size', len(stack), stack[:10], stack[-10:])
