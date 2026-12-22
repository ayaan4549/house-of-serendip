export function csvText(rows: (string | number | undefined)[][]) {
  return rows
    .map((row) =>
      row
        .map((v) => {
          const s = String(v ?? "");
          return (
            '"' +
            (typeof v === "string" && /^[\s]*[=+@\-]/.test(s) ? "'" + s : s).replaceAll('"', '""') +
            '"'
          );
        })
        .join(","),
    )
    .join("\r\n");
}
export function downloadCsv(name: string, rows: (string | number | undefined)[][]) {
  const url = URL.createObjectURL(
    new Blob(["\uFEFF", csvText(rows)], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
