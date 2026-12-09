function toCsv(rows: string[][]): string {
  return rows.map((row) => row.map((value) => (/[";\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value)).join(";")).join("\r\n")
}

export function downloadCsv(filename: string, rows: string[][]): void {
  const blob = new Blob(["\uFEFF" + toCsv(rows)], { type: "text/csv;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value)
    return true
  } catch {
    return false
  }
}
