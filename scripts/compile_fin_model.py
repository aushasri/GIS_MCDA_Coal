"""Compile the financial-model workbook into JavaScript for the dashboard's Financial Results tab.

Usage: python compile_fin_model.py <workbook.xlsx> <output.js>
Writes the workbook's input values (FM_VALS), number formats (FM_FMT), drop-down lists (FM_DV) and
every formula translated to JavaScript (FM_FNS). dashboard/fin_model_runtime.js recalculates them.
Run automatically by build_dashboard.py.
"""
import json, os, re, sys
import openpyxl
from openpyxl.formula.tokenizer import Tokenizer, Token
from openpyxl.utils.cell import range_boundaries, get_column_letter

SRC = sys.argv[1]; OUT = sys.argv[2]
wb = openpyxl.load_workbook(SRC)
names = {}
for n, dn in wb.defined_names.items():
    dests = list(dn.destinations)
    assert len(dests) == 1, n
    sh, ref = dests[0]
    names[n.upper()] = (sh, ref.replace('$', ''))

class P:
    def __init__(self, toks, sheet):
        self.t = [t for t in toks if t.type != Token.WSPACE]; self.i = 0; self.sheet = sheet
    def peek(self):
        return self.t[self.i] if self.i < len(self.t) else None
    def nxt(self):
        t = self.t[self.i]; self.i += 1; return t
    def isop(self, vals, kind=Token.OP_IN):
        t = self.peek(); return t is not None and t.type == kind and t.value in vals
    def expr(self): return self.cmp()
    def cmp(self):
        a = self.cat()
        while self.isop(('=', '<>', '<', '>', '<=', '>=')):
            op = self.nxt().value; b = self.cat()
            a = f'O.cmp({json.dumps(op)},{a},{b})'
        return a
    def cat(self):
        a = self.add()
        while self.isop(('&',)):
            self.nxt(); b = self.add(); a = f'O.cat({a},{b})'
        return a
    def add(self):
        a = self.mul()
        while self.isop(('+', '-')):
            op = self.nxt().value; b = self.mul()
            a = f'O.{"add" if op == "+" else "sub"}({a},{b})'
        return a
    def mul(self):
        a = self.pw()
        while self.isop(('*', '/')):
            op = self.nxt().value; b = self.pw()
            a = f'O.{"mul" if op == "*" else "div"}({a},{b})'
        return a
    def pw(self):
        a = self.un()
        while self.isop(('^',)):
            self.nxt(); b = self.un(); a = f'O.pow({a},{b})'
        return a
    def un(self):
        t = self.peek()
        if t.type == Token.OP_PRE:
            self.nxt(); a = self.un()
            return f'O.neg({a})' if t.value == '-' else f'O.num({a})'
        a = self.prim()
        while self.isop(('%',), Token.OP_POST):
            self.nxt(); a = f'O.div({a},100)'
        return a
    def ref(self, v):
        sheet = self.sheet
        if '!' in v:
            sheet, v = v.rsplit('!', 1); sheet = sheet.strip("'")
        v = v.replace('$', '')
        if v.upper() in names and not re.fullmatch(r'[A-Z]{1,3}\d+(:[A-Z]{1,3}\d+)?', v.upper()):
            sheet, v = names[v.upper()]
        if ':' in v:
            a, b = v.split(':'); return f'R({json.dumps(sheet)},{json.dumps(a)},{json.dumps(b)})'
        return f'G({json.dumps(sheet)},{json.dumps(v)})'
    def prim(self):
        t = self.nxt()
        if t.type == Token.OPERAND:
            if t.subtype == Token.NUMBER: return repr(float(t.value)) if '.' in t.value or 'E' in t.value.upper() else t.value
            if t.subtype == Token.TEXT: return json.dumps(t.value[1:-1].replace('""', '"'))
            if t.subtype == Token.LOGICAL: return 'true' if t.value.upper() == 'TRUE' else 'false'
            if t.subtype == Token.RANGE: return self.ref(t.value)
            raise ValueError(t.value)
        if t.type == Token.FUNC and t.subtype == Token.OPEN:
            fn = t.value[:-1].upper(); args = []
            if not (self.peek().type == Token.FUNC and self.peek().subtype == Token.CLOSE):
                while True:
                    if self.peek().type == Token.SEP: args.append('null')
                    else: args.append(self.expr())
                    if self.peek().type == Token.SEP: self.nxt(); continue
                    break
            c = self.nxt(); assert c.type == Token.FUNC and c.subtype == Token.CLOSE, c
            return f'F.{fn}(' + ','.join(f'()=>{a}' for a in args) + ')'
        if t.type == Token.PAREN and t.subtype == Token.OPEN:
            a = self.expr(); c = self.nxt(); assert c.type == Token.PAREN; return f'({a})'
        raise ValueError((t.type, t.subtype, t.value))

def rgb(col):
    try:
        v = col.rgb if col is not None else None
    except Exception:
        return None
    return '#' + v[-6:] if isinstance(v, str) and len(v) >= 6 and v not in ('00000000',) else None


def cell_style(c):
    """Fill, font colour, bold, font size (pt) and horizontal alignment, as shown in Excel."""
    fill = rgb(c.fill.fgColor) if c.fill.fill_type == 'solid' else None
    return [fill, rgb(c.font.color), 1 if c.font.b else 0, c.font.sz or 11, c.alignment.horizontal or '']


vals, fns, sheets, fmts, dvs, stys = {}, {}, [], {}, {}, {}
for ws in wb.worksheets:
    sheets.append(ws.title)
    for dv in ws.data_validations.dataValidation:
        if dv.type == 'list' and dv.formula1 and dv.formula1.startswith('"'):
            opts = dv.formula1.strip('"').split(',')
            for rng in str(dv.sqref).split():
                c1, r1, c2, r2 = range_boundaries(rng)
                for r in range(r1, r2 + 1):
                    for cc in range(c1, c2 + 1):
                        dvs[ws.title + '!' + get_column_letter(cc) + str(r)] = opts
    for row in ws.iter_rows():
        for c in row:
            v = c.value
            if v is None: continue
            k = ws.title + '!' + c.coordinate
            if c.number_format != 'General' and ws.title in ('Dashboard', 'Inputs', 'Site_NCL', 'Crops', 'Water', 'Labour'): fmts[k] = c.number_format
            if ws.title in ('Dashboard', 'Inputs', 'Crops', 'Water', 'Labour'): stys[k] = cell_style(c)
            if isinstance(v, str) and v.startswith('='):
                tok = Tokenizer(v); p = P(tok.items, ws.title)
                js = p.expr(); assert p.i == len(p.t), (k, v)
                fns[k] = js
            else:
                vals[k] = v if not isinstance(v, bool) else v
lines = ['/* Generated by compile_xlsx.py from ' + os.path.basename(SRC) + ' — do not edit by hand */',
         'const FM_VALS=' + json.dumps(vals, ensure_ascii=False, separators=(',', ':')) + ';',
         'const FM_FMT=' + json.dumps(fmts, separators=(',', ':')) + ';',
         'const FM_DV=' + json.dumps(dvs, separators=(',', ':')) + ';',
         'const FM_STY=' + json.dumps(stys, separators=(',', ':')) + ';',
         'const FM_FNS={' + ','.join(json.dumps(k) + ':(G,R,F,O)=>' + js for k, js in fns.items()) + '};']
open(OUT, 'w', encoding='utf-8').write('\n'.join(lines))
print(len(vals), 'values', len(fns), 'formulas', sum(len(l) for l in lines) // 1024, 'KB')
