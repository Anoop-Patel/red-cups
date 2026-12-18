/** Build and download a CSV file in the browser. */

const escapeCell = (value: unknown): string => {
  const s = value === null || value === undefined ? '' : String(value);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export const toCSV = (headers: string[], rows: (string | number | null | undefined)[][]): string =>
  [headers, ...rows].map((r) => r.map(escapeCell).join(',')).join('\r\n');

export const downloadCSV = (filename: string, headers: string[], rows: (string | number | null | undefined)[][]) => {
  // BOM so Excel opens UTF-8 (₹, names) correctly
  const blob = new Blob(['\uFEFF' + toCSV(headers, rows)], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
