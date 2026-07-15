export function openPrintableTable({
  title,
  tableHtml,
  subtitle,
  logoUrl,
  companyName,
}: {
  title: string;
  tableHtml: string;
  subtitle?: string;
  logoUrl?: string;
  companyName?: string;
}) {
  const printWindow = window.open('', '_blank', 'width=900,height=700');
  if (!printWindow) {
    window.alert('Pop-up blocked. Allow pop-ups to print.');
    return false;
  }

  const safeTitle = String(title).replace(/[<>]/g, "");
  const safeSubtitle = subtitle ? String(subtitle).replace(/[<>]/g, "") : "";
  const styles = `
    body { font-family: Arial, Helvetica, sans-serif; margin: 24px; color: #111827; }
    .print-header { display:flex; align-items:center; gap:12px; margin-bottom:16px; }
    .print-header img { height:48px; width:auto; object-fit:contain; }
    .print-header .company { font-size:18px; font-weight:700; }
    h1 { font-size: 20px; margin-bottom: 8px; }
    p { margin: 0 0 12px; color: #4b5563; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; }
    th, td { border: 1px solid #d1d5db; padding: 8px; text-align: left; font-size: 12px; }
    th { background: #f3f4f6; }
  `;
  const headerHtml = `
    <div class="print-header">
      ${logoUrl ? `<img src="${String(logoUrl).replace(/\"/g, '')}" alt="logo" />` : ''}
      <div>
        <div class="company">${companyName ? String(companyName) : safeTitle}</div>
        ${safeSubtitle ? `<div style="color:#6b7280; font-size:12px;">${safeSubtitle}</div>` : ''}
      </div>
    </div>`;

  printWindow.document.write(`<!doctype html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>${safeTitle}</title>
        <style>${styles}</style>
      </head>
      <body>
        ${headerHtml}
        ${tableHtml}
      </body>
    </html>`);
  printWindow.document.close();
  setTimeout(() => {
    printWindow.focus();
    printWindow.print();
  }, 300);

  return true;
}
