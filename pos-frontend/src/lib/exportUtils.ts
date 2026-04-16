import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

// Export to PDF
export const exportToPDF = (
  title: string,
  headers: string[],
  data: any[][],
  filename: string = 'report.pdf'
) => {
  const doc = new jsPDF();

  // Title
  doc.setFontSize(18);
  doc.setTextColor(30, 30, 30);
  doc.text(title, 14, 20);

  // Subtitle (date)
  doc.setFontSize(10);
  doc.setTextColor(100, 100, 100);
  doc.text(`Generated: ${new Date().toLocaleString('id-ID')}`, 14, 28);

  // Table
  autoTable(doc, {
    head: [headers],
    body: data,
    startY: 35,
    theme: 'grid',
    headStyles: {
      fillColor: [37, 99, 235],
      textColor: 255,
      fontStyle: 'bold',
      fontSize: 9,
    },
    bodyStyles: {
      fontSize: 8,
      textColor: 50,
    },
    alternateRowStyles: {
      fillColor: [245, 247, 255],
    },
    margin: { top: 35, left: 14, right: 14 },
    styles: { cellPadding: 3, overflow: 'linebreak' },
  });

  // Footer
  const pageCount = (doc as any).internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(150, 150, 150);
    doc.text(
      `Page ${i} of ${pageCount} | Universal POS System`,
      14,
      doc.internal.pageSize.height - 10
    );
  }

  doc.save(filename);
};

// Export to Excel
export const exportToExcel = (
  data: any[],
  filename: string = 'report.xlsx',
  sheetName: string = 'Sheet1'
) => {
  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  
  // Set column widths
  const colWidths = Object.keys(data[0] || {}).map(() => ({ wch: 20 }));
  worksheet['!cols'] = colWidths;

  // Style header row
  const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1');
  for (let c = range.s.c; c <= range.e.c; c++) {
    const address = XLSX.utils.encode_cell({ r: 0, c });
    if (worksheet[address]) {
      worksheet[address].s = {
        font: { bold: true, color: { rgb: 'FFFFFF' } },
        fill: { fgColor: { rgb: '2563EB' } },
        alignment: { horizontal: 'center' },
      };
    }
  }

  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  XLSX.writeFile(workbook, filename);
};

// Common export helpers
export const formatCurrency = (val: number) => {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(val);
};

export const formatDate = (date: string | Date) => {
  return new Date(date).toLocaleDateString('id-ID', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
};

export const formatDateTime = (date: string | Date) => {
  return new Date(date).toLocaleString('id-ID');
};

// Export type enum
export type ExportType = 'pdf' | 'excel';

// Main export handler
export const handleExport = (
  type: ExportType,
  title: string,
  headers: string[],
  data: any[][],
  jsonForExcel: any[],
  baseFilename: string
) => {
  const date = new Date().toISOString().split('T')[0];
  const filename = `${baseFilename}_${date}`;

  if (type === 'pdf') {
    exportToPDF(title, headers, data, `${filename}.pdf`);
  } else {
    exportToExcel(jsonForExcel, `${filename}.xlsx`, title);
  }
};