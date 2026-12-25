// Minimal .xlsx reader for Alton Capital: reads the values Excel saved for every cell (the last calculated result of each
// formula), straight from the file's XML. No formula evaluation, so the numbers are exactly what the workbook shows.
// Used by scripts/export_models.ts and by the parity test (tests/parity.test.ts).
import { readFileSync } from "node:fs";
import { unzipSync, strFromU8 } from "fflate";
import { XMLParser } from "fast-xml-parser";

export type Cell = number | string | boolean | null;

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "",
  parseTagValue: false, // keep "00123" as text; numbers are converted below
  trimValues: false,
  htmlEntities: true, // decode numeric codes such as &#8595; (↓)
  isArray: (name, _jpath, _leaf, isAttribute) => !isAttribute && ["sheet", "Relationship", "si", "r", "row", "c"].includes(name),
});

const text = (node: unknown): string => {
  if (node == null) return "";
  if (typeof node === "string") return node;
  if (typeof node === "object" && "#text" in (node as Record<string, unknown>)) return String((node as Record<string, unknown>)["#text"]);
  return "";
};

export const colToNum = (col: string) => [...col].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);
export const numToCol = (n: number) => { let s = ""; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
export const splitRef = (ref: string) => { const m = /^([A-Z]+)(\d+)$/.exec(ref); if (!m) throw new Error(`bad cell ref ${ref}`); return { col: m[1], row: Number(m[2]) }; };

export class Sheet {
  constructor(public name: string, private cells: Map<string, Cell>, public maxRow: number, public maxCol: number) {}
  get(ref: string): Cell { return this.cells.has(ref) ? this.cells.get(ref)! : null; }
  at(col: string | number, row: number): Cell { return this.get(`${typeof col === "number" ? numToCol(col) : col}${row}`); }
  /** First row (from `from`) whose cell in `col` equals `label` after trimming. Throws if not found, so a renamed row fails loudly. */
  findRow(label: string, col = "B", from = 1): number {
    for (let r = from; r <= this.maxRow; r++) if (String(this.at(col, r) ?? "").trim() === label) return r;
    throw new Error(`${this.name}: row "${label}" not found in column ${col}`);
  }
  hasRow(label: string, col = "B", from = 1): boolean { try { this.findRow(label, col, from); return true; } catch { return false; } }
}

export class Workbook {
  private sheets = new Map<string, Sheet>();
  readonly names: string[] = [];
  constructor(public file: string) {
    const zip = unzipSync(new Uint8Array(readFileSync(file)));
    const xml = (p: string) => { const f = zip[p]; if (!f) throw new Error(`${file}: missing ${p}`); return parser.parse(strFromU8(f)); };
    const shared: string[] = zip["xl/sharedStrings.xml"]
      ? (xml("xl/sharedStrings.xml").sst.si || []).map((si: Record<string, unknown>) => si.t != null ? text(si.t) : ((si.r as Record<string, unknown>[]) || []).map((r) => text(r.t)).join(""))
      : [];
    const rels = Object.fromEntries((xml("xl/_rels/workbook.xml.rels").Relationships.Relationship || []).map((r: Record<string, string>) => [r.Id, r.Target]));
    for (const s of xml("xl/workbook.xml").workbook.sheets.sheet) {
      const target = String(rels[s["r:id"]]).replace(/^\/?(xl\/)?/, "");
      const data = xml(`xl/${target}`).worksheet.sheetData;
      const cells = new Map<string, Cell>();
      let maxRow = 0, maxCol = 0;
      for (const row of data?.row || []) {
        for (const c of row.c || []) {
          const v = c.v != null ? text(c.v) : null;
          let val: Cell = null;
          if (c.t === "s") val = shared[Number(v)] ?? null;
          else if (c.t === "inlineStr") val = text(c.is?.t);
          else if (c.t === "b") val = v === "1";
          else if (c.t === "str") val = v;
          else if (c.t === "e") val = `#ERROR ${v}`;
          else if (v != null && v !== "") val = Number(v);
          if (val === null || val === "") continue;
          cells.set(c.r, val);
          const { col, row: rn } = splitRef(c.r);
          maxRow = Math.max(maxRow, rn); maxCol = Math.max(maxCol, colToNum(col));
        }
      }
      this.sheets.set(s.name, new Sheet(s.name, cells, maxRow, maxCol));
      this.names.push(s.name);
    }
  }
  sheet(name: string): Sheet { const s = this.sheets.get(name); if (!s) throw new Error(`${this.file}: no sheet "${name}"`); return s; }
  has(name: string) { return this.sheets.has(name); }
}

/** Excel date serial (1900 system) → "YYYY-MM-DD". */
export const excelDate = (serial: Cell): string | null => {
  if (typeof serial !== "number") return null;
  const ms = Math.round((serial - 25569) * 86400000);
  return new Date(ms).toISOString().slice(0, 10);
};
