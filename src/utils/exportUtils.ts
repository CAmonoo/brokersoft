export function exportToExcel(filename: string, headers: string[], rows: (string | number)[][]) {
  const csvContent = [
    headers.map(h => `"${String(h).replace(/"/g, '""')}"`).join(','),
    ...rows.map(row => row.map(cell => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
  ].join('\r\n');

  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `${filename.toLowerCase().replace(/\s+/g, '_')}_${new Date().toISOString().slice(0,10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function printReport(title: string, headers: string[], rows: (string | number)[][], footers?: (string | number)[]) {
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    alert('Please allow popups for this site to print reports.');
    return;
  }

  const tableHeaderHtml = headers.map(h => `<th style="border: 1px solid #cbd5e1; padding: 10px 12px; background: #f1f5f9; text-align: left; font-size: 11px; font-weight: 600; text-transform: uppercase; color: #475569;">${h}</th>`).join('');
  
  const tableRowsHtml = rows.map((row, idx) => `
    <tr style="background: ${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">
      ${row.map(cell => `<td style="border: 1px solid #e2e8f0; padding: 8px 12px; font-size: 12px; color: #334155;">${cell ?? ''}</td>`).join('')}
    </tr>
  `).join('');

  const tableFooterHtml = footers ? `
    <tfoot>
      <tr style="background: #f1f5f9; font-weight: bold;">
        ${footers.map(cell => `<td style="border: 1px solid #cbd5e1; padding: 10px 12px; font-size: 12px; color: #0f172a;">${cell ?? ''}</td>`).join('')}
      </tr>
    </tfoot>
  ` : '';

  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>${title}</title>
        <style>
          body { font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; margin: 24px; color: #0f172a; }
          h1 { font-size: 22px; font-weight: 700; margin-bottom: 4px; color: #0f172a; }
          p.meta { font-size: 12px; color: #64748b; margin-bottom: 20px; }
          table { width: 100%; border-collapse: collapse; margin-top: 8px; }
          @media print {
            body { margin: 12px; }
            button { display: none; }
          }
        </style>
      </head>
      <body>
        <h1>${title}</h1>
        <p class="meta">Printed on ${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString()}</p>
        <table>
          <thead><tr>${tableHeaderHtml}</tr></thead>
          <tbody>${tableRowsHtml}</tbody>
          ${tableFooterHtml}
        </table>
        <script>
          window.onload = function() {
            setTimeout(function() {
              window.print();
            }, 300);
          };
        </script>
      </body>
    </html>
  `);
  printWindow.document.close();
}
