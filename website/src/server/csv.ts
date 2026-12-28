/** RFC 4180 parser: quoted fields, doubled quotes, separators and line breaks inside quotes, optional BOM. Excel in Egypt often writes ; or tabs, so the header line decides what separates the fields. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const s = text.replace(/^\uFEFF/, "");
  const head = s.split(/\r?\n/, 1)[0]!.replace(/"[^"]*"/g, ""); const between = [",", ";", "\t"].sort((a, b) => head.split(b).length - head.split(a).length)[0]!;
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!;
    if (quoted) {
      if (c !== '"') cell += c;
      else if (s[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"' && cell === "") quoted = true;
    else if (c === between) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((x) => x.trim())) rows.push(row);
      row = [];
    } else cell += c;
  }
  if (quoted) throw new SyntaxError("A quoted field is not closed");
  row.push(cell);
  if (row.some((x) => x.trim())) rows.push(row);
  return rows;
}
