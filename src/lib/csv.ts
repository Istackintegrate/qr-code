/** Quotes every cell and neutralises spreadsheet formula injection. */
export function toCsv(rows: (string | number | null)[][]) {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          let v = String(cell ?? "");
          if (/^[=+\-@\t\r]/.test(v)) v = `'${v}`;
          return `"${v.replace(/"/g, '""')}"`;
        })
        .join(","),
    )
    .join("\r\n");
}
