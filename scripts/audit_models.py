"""Audit the Excel models. Run after build: python3 scripts/audit_models.py

Checks (per the model-builder audit checklist):
  1. LibreOffice recalculation: zero formula errors.
  2. Checks tab: balance sheet balances and cash ties in every period (total error = 0).
  3. No hard-coded numbers inside formulas (only the structural constants 0 and 1, and the
     ROUND precision argument, are allowed).
  4. Colour convention: hard-coded numbers are blue; formulas are black or green (green
     when they reference another tab).
  5. Consistency: D&A on the cash-flow statement equals D&A on the income statement;
     capex flows into the PP&E roll-forward; sensitivity centre = base-case DCF value.
  6. Reasonableness flags: terminal value share of EV, growth rates.
Prints a findings table and writes models/audit-report.md. Exit 1 on any Critical finding.
"""
import glob, json, os, re, subprocess, sys
from openpyxl import load_workbook

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RECALC = glob.glob("/root/.claude/skills/synced/*/xlsx/scripts/recalc.py")
findings = []


def add(f, sheet, cell, sev, cat, issue, fix=""):
    findings.append((os.path.basename(f), sheet, cell, sev, cat, issue, fix))


def literals(formula):
    """Numeric literals in a formula, ignoring cell refs, sheet names and ROUND precision."""
    f = re.sub(r"'[^']*'!|[A-Za-z_]+!", "", formula)               # sheet prefixes
    f = re.sub(r"\$?[A-Z]{1,3}\$?\d+", "", f)                     # cell refs
    f = re.sub(r"ROUND\(([^()]*),\s*\d+\)", r"ROUND(\1)", f)       # ROUND digits
    return [x for x in re.findall(r"(?<![A-Za-z_])\d+\.?\d*", f) if float(x) not in (0.0, 1.0)]


def audit(fn):
    if RECALC:
        out = subprocess.run([sys.executable, RECALC[0], fn, "90"], capture_output=True, text=True).stdout
        res = json.loads(out)
        if res.get("status") != "success":
            add(fn, "*", "*", "Critical", "Formula errors", json.dumps(res.get("error_summary", res))[:200], "Fix the named cells")
    else:
        add(fn, "*", "*", "Warning", "Recalc", "recalc.py not found; values not refreshed", "")
    wf, wv = load_workbook(fn), load_workbook(fn, data_only=True)
    n_formulas = 0
    for ws in wf.worksheets:
        for row in ws.iter_rows():
            for c in row:
                v = c.value
                color = (c.font.color.rgb if c.font and c.font.color and c.font.color.type == "rgb" else "FF000000")[-6:]
                if isinstance(v, str) and v.startswith("="):
                    n_formulas += 1
                    lits = literals(v)
                    if lits:
                        add(fn, ws.title, c.coordinate, "Warning", "Hardcode in formula", f"{v[:60]} contains {lits}", "Move constant to an input cell")
                    if color == "0000FF":
                        add(fn, ws.title, c.coordinate, "Info", "Colour", "Formula styled blue (input colour)", "Use black/green")
                    if "!" in v and color not in ("008000",) and ws.title not in ("Checks",) and not v.startswith("=(SUMPRODUCT"):
                        if ws.title != "DCF" or c.column == 3:
                            add(fn, ws.title, c.coordinate, "Info", "Colour", "Cross-tab link not green", "Colour green")
                elif isinstance(v, (int, float)) and not isinstance(v, bool):
                    if color != "0000FF":
                        add(fn, ws.title, c.coordinate, "Warning", "Colour", f"Hard-coded number {v} not blue", "Colour blue / make formula")
    # integrity checks from computed values
    ck = wv["Checks"]
    total = ck["B9"].value
    if total is None or abs(total) > 1e-6:
        add(fn, "Checks", "B9", "Critical", "Integrity", f"Total check error = {total}", "Trace BS/cash")
    for r in (5, 6):
        for col in "BCDEFG":
            val = ck[f"{col}{r}"].value
            if val not in (None, 0) and abs(val) > 1e-6:
                add(fn, "Checks", f"{col}{r}", "Critical", "Integrity", f"{ck[f'A{r}'].value}: {val}", "")
    m, dc = wv["Model"], wv["DCF"]
    labels = {m.cell(r, 1).value: r for r in range(1, m.max_row + 1)}
    da_is, da_cf = labels["D&A (inside EBIT)"], labels["Add: D&A"]
    for col in "CDEFG":
        if abs((m[f"{col}{da_is}"].value or 0) - (m[f"{col}{da_cf}"].value or 0)) > 1e-6:
            add(fn, "Model", f"{col}{da_cf}", "Critical", "Cash flow", "D&A on CF differs from IS", "")
        ppe, prev = labels["PP&E and other non-current assets"], chr(ord(col) - 1)
        roll = m[f"{prev}{ppe}"].value - m[f"{col}{labels['Capital expenditure']}"].value - m[f"{col}{da_is}"].value
        if abs(roll - m[f"{col}{ppe}"].value) > 1e-6:
            add(fn, "Model", f"{col}{ppe}", "Critical", "PP&E roll-forward", "Capex/D&A do not roll PP&E", "")
    if abs(dc["E42"].value - dc["C33"].value) > 1e-6:
        add(fn, "DCF", "E42", "Critical", "Sensitivity", "Centre of table does not equal base-case value", "")
    tv = dc["C36"].value
    if tv > 0.75:
        add(fn, "DCF", "C36", "Info", "Reasonableness", f"Terminal value is {tv:.0%} of EV (>75% yellow flag)", "Note in summary")
    asn = wv["Assumptions"]
    for r in range(5, 10):
        g = asn[f"C{r}"].value
        if g is not None and g > 1:
            add(fn, "Assumptions", f"C{r}", "Warning", "Reasonableness", f"Growth {g:.0%} > 100%", "")
    return n_formulas, {"value_per_share": dc["C33"].value, "price": dc["C34"].value, "upside": dc["C35"].value,
                        "wacc": dc["C22"].value, "tv_share": tv, "ev": dc["C27"].value,
                        "sens_low": min(dc.cell(r, c).value for r in range(40, 45) for c in range(3, 8)),
                        "sens_high": max(dc.cell(r, c).value for r in range(40, 45) for c in range(3, 8))}


if __name__ == "__main__":
    summary = {}
    for fn in sorted(glob.glob(os.path.join(ROOT, "models", "*.xlsx"))):
        n, s = audit(fn)
        summary[os.path.basename(fn)] = dict(s, formulas=n)
    crit = [f for f in findings if f[3] == "Critical"]
    lines = ["# Model audit report", "",
             f"Model type: 3-statement + DCF. Overall: {'Major Issues' if crit else ('Minor Issues' if findings else 'Clean')}. "
             f"{len(crit)} critical, {sum(f[3] == 'Warning' for f in findings)} warnings, {sum(f[3] == 'Info' for f in findings)} info.", "",
             "| # | File | Sheet | Cell | Severity | Category | Issue | Suggested fix |", "|---|---|---|---|---|---|---|---|"]
    lines += [f"| {i} | " + " | ".join(str(x) for x in f) + " |" for i, f in enumerate(findings, 1)] or ["| - | - | - | - | - | - | No findings | - |"]
    lines += ["", "## Outputs", "", "```", json.dumps(summary, indent=1), "```"]
    open(os.path.join(ROOT, "models", "audit-report.md"), "w").write("\n".join(lines) + "\n")
    print("\n".join(lines))
    sys.exit(1 if crit else 0)
