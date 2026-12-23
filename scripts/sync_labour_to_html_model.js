/* Copies the Labour sheet, and the few cells elsewhere that go with it, from the compiled workbook into
   dashboard/mine-by-mine/html_model_data.js, so that both models work out jobs and wages the same way.
   Run by hand after changing the Labour sheet, then rebuild:
     python build_dashboard.py && node scripts/sync_labour_to_html_model.js && python build_dashboard.py */
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const SRC = path.join(root, 'build', 'fin_model2_data.js'), DST = path.join(root, 'dashboard', 'mine-by-mine', 'html_model_data.js');
const mine = k => /^Labour!/.test(k) || /^Crops!([EF]27|[FO](2[89]|3[0-8]))$/.test(k) || /^Site_NCL!I\d+$/.test(k)
  || /^Inputs!([BCD]14|A90|D94|D96)$/.test(k) || /^Opex!(A(9|20)|([G-Z]|A[A-E])8)$/.test(k);
const load = f => new Function(fs.readFileSync(f, 'utf8') + ';return{FM_VALS,FM_FMT,FM_DV,FM_STY,FM_FNS}')();
const a = load(SRC), b = load(DST), head = fs.readFileSync(DST, 'utf8').split('const FM_VALS')[0], out = [];
for (const n of ['FM_VALS', 'FM_FMT', 'FM_DV', 'FM_STY', 'FM_FNS']) {
  for (const k of Object.keys(b[n])) if (mine(k)) delete b[n][k];
  for (const k of Object.keys(a[n])) if (mine(k)) b[n][k] = a[n][k];
  out.push(`const ${n}=` + (n === 'FM_FNS' ? '{' + Object.entries(b[n]).map(([k, f]) => JSON.stringify(k) + ':' + f).join(',') + '}' : JSON.stringify(b[n])) + ';');
}
fs.writeFileSync(DST, head + out.join('\n'));
console.log('Labour cells copied:', Object.keys(a.FM_VALS).concat(Object.keys(a.FM_FNS)).filter(mine).length);
