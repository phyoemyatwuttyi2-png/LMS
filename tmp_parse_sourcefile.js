const fs = require('fs');
const ts = require('typescript');
const file = 'src/components/staff/assigned-tasks.tsx';
const src = fs.readFileSync(file, 'utf8');
const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
console.log('diagnostics', sf.parseDiagnostics.map(diag => {
  const { line, character } = sf.getLineAndCharacterOfPosition(diag.start);
  return `${line+1}:${character+1} ${ts.flattenDiagnosticMessageText(diag.messageText, '\n')}`;
}));
