const fs = require('fs');
const ts = require('typescript');
const file = 'src/components/staff/assigned-tasks.tsx';
const content = fs.readFileSync(file, 'utf8');
const options = { jsx: ts.JsxEmit.Preserve, target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext };
const host = ts.createCompilerHost(options);
host.getSourceFile = (fn, lang) => ts.createSourceFile(fn, fs.readFileSync(fn, 'utf8'), lang, true, ts.ScriptKind.TSX);
host.fileExists = fn => fs.existsSync(fn);
host.readFile = fn => fs.readFileSync(fn, 'utf8');
host.getDefaultLibFileName = () => 'lib.d.ts';
host.writeFile = () => {};
const program = ts.createProgram([file], options, host);
const diags = ts.getPreEmitDiagnostics(program);
for (const d of diags) {
  const message = ts.flattenDiagnosticMessageText(d.messageText, '\n');
  if (d.file) {
    const pos = d.file.getLineAndCharacterOfPosition(d.start);
    console.log(`${d.file.fileName}:${pos.line+1}:${pos.character+1} ${message}`);
  } else {
    console.log(message);
  }
}
