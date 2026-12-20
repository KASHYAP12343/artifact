import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { format } from 'date-fns';
import type { IpoWithTotals } from '../types';
import { formatINR } from './utils';

export function exportIPOsToPDF(ipos: IpoWithTotals[], categoryFilter: string, profitsVisible: boolean) {
  // Create a new PDF document in landscape mode
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const timestamp = format(new Date(), 'yyyy-MM-dd_HH-mm');
  const title = `IPO_Report_${categoryFilter !== 'all' ? categoryFilter : 'All'}_${timestamp}`;

  // IPOpreneur Branding
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(24);
  doc.setTextColor(20, 20, 20);
  doc.text('IPO', 14, 22);
  
  doc.setFont('helvetica', 'italic');
  doc.setTextColor(200, 150, 40); // Gold
  doc.text('preneur', 29, 22);

  // Add Report Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(40, 40, 40);
  doc.text(`Performance Report: ${categoryFilter === 'all' ? 'All Categories' : categoryFilter}`, 14, 32);
  
  // Metadata
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(100, 100, 100);
  doc.text(`Generated on: ${format(new Date(), 'MMM dd, yyyy HH:mm')}`, 14, 38);
  doc.text(`Total Records: ${ipos.length}`, 14, 43);

  // Prepare table data
  const head = [
    [
      'IPO Name',
      'Listing Date',
      'Type',
      'Retail Apps',
      'Retail P&L',
      'SHNI Apps',
      'SHNI P&L',
      'BHNI Apps',
      'BHNI P&L',
      'SME P&L',
      'Total P&L'
    ]
  ];

  let sumRetailApps = 0;
  let sumRetailProfit = 0;
  let sumShniApps = 0;
  let sumShniProfit = 0;
  let sumBhniApps = 0;
  let sumBhniProfit = 0;
  let sumSmeProfit = 0;
  let sumTotalProfit = 0;

  const body = ipos.map((ipo) => {
    // Accumulate totals
    if (ipo.ipo_type === 'SME') {
      sumSmeProfit += ipo.retail_profit || 0;
      sumTotalProfit += ipo.retail_profit || 0;
    } else {
      sumRetailApps += ipo.retail_alloted || 0;
      sumRetailProfit += ipo.retail_profit || 0;
      sumShniApps += ipo.shni_alloted || 0;
      sumShniProfit += ipo.shni_profit || 0;
      sumBhniApps += ipo.bhni_alloted || 0;
      sumBhniProfit += ipo.bhni_profit || 0;
      const total = (ipo.retail_profit || 0) + (ipo.shni_profit || 0) + (ipo.bhni_profit || 0);
      sumTotalProfit += total;
    }

    return [
      ipo.name,
      format(new Date(ipo.listing_date || ipo.ipo_date), 'dd MMM yyyy'),
      ipo.ipo_type,
      ipo.ipo_type === 'SME' ? '-' : (ipo.retail_alloted || 0).toString(),
      ipo.ipo_type === 'SME' ? '-' : (profitsVisible ? formatINR(ipo.retail_profit || 0) : '***'),
      ipo.ipo_type === 'SME' ? '-' : (ipo.shni_alloted || 0).toString(),
      ipo.ipo_type === 'SME' ? '-' : (profitsVisible ? formatINR(ipo.shni_profit || 0) : '***'),
      ipo.ipo_type === 'SME' ? '-' : (ipo.bhni_alloted || 0).toString(),
      ipo.ipo_type === 'SME' ? '-' : (profitsVisible ? formatINR(ipo.bhni_profit || 0) : '***'),
      ipo.ipo_type === 'SME' ? (profitsVisible ? formatINR(ipo.retail_profit || 0) : '***') : '-',
      profitsVisible ? formatINR(ipo.total_profit) : '***'
    ];
  });

  const foot = [
    [
      'TOTAL',
      '-',
      '-',
      sumRetailApps.toString(),
      profitsVisible ? formatINR(sumRetailProfit) : '***',
      sumShniApps.toString(),
      profitsVisible ? formatINR(sumShniProfit) : '***',
      sumBhniApps.toString(),
      profitsVisible ? formatINR(sumBhniProfit) : '***',
      profitsVisible ? formatINR(sumSmeProfit) : '***',
      profitsVisible ? formatINR(sumTotalProfit) : '***'
    ]
  ];

  autoTable(doc, {
    startY: 50,
    head: head,
    body: body,
    foot: foot,
    theme: 'grid',
    headStyles: { fillColor: [40, 40, 40], textColor: [255, 255, 255], fontStyle: 'bold' },
    footStyles: { fillColor: [220, 220, 220], textColor: [0, 0, 0], fontStyle: 'bold' },
    styles: { fontSize: 8, cellPadding: 2 },
    columnStyles: {
      0: { cellWidth: 40 }, // Name
      3: { halign: 'right' }, // Retail Apps
      4: { halign: 'right' }, // Retail P&L
      5: { halign: 'right' }, // SHNI Apps
      6: { halign: 'right' }, // SHNI P&L
      7: { halign: 'right' }, // BHNI Apps
      8: { halign: 'right' }, // BHNI P&L
      9: { halign: 'right' }, // SME P&L
      10: { halign: 'right', fontStyle: 'bold' }, // Total P&L
    },
    didParseCell: function (data) {
      if (data.section === 'body' || data.section === 'foot') {
        const val = data.cell.raw;
        if (typeof val === 'string' && val.includes('₹')) {
          const numStr = val.replace(/[₹,]/g, '').trim();
          const isNegative = numStr.startsWith('-');
          if (isNegative) {
            data.cell.styles.textColor = [220, 38, 38]; // Red
          } else if (numStr !== '0' && numStr !== '***') {
            data.cell.styles.textColor = [5, 150, 105]; // Green
          }
        }
      }
    }
  });

  doc.save(`${title}.pdf`);
}
