import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export function exportAlertsToCSV(reportData) {
  const alerts = reportData?.alerts || [];
  const headers = [
    'Timestamp',
    'Title',
    'Attack Type',
    'Severity',
    'Status',
    'Source IP',
    'Destination IP',
    'Target Port',
    'Protocol',
    'Device',
    'Origin Mode',
  ];

  const escapeCsv = (val) => {
    const str = String(val ?? '').replace(/"/g, '""');
    return `"${str}"`;
  };

  const rows = alerts.map((a) => [
    new Date(a.createdAt).toISOString(),
    a.title,
    a.attackType,
    a.severity,
    a.status,
    a.sourceIp,
    a.destinationIp || '',
    a.targetPort || '',
    a.protocol,
    a.deviceName || 'Unregistered',
    a.sourceMode === 'simulation' ? 'Simulated Demo' : 'Authorized Sensor',
  ]);

  const csvContent = [headers, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = `netguard-ai-security-report-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportReportToPDF(reportData) {
  const doc = new jsPDF({ orientation: 'landscape' });
  const alerts = reportData?.alerts || [];
  const devices = reportData?.devices || [];
  const attacksByType = reportData?.analytics?.attacksByType || [];

  doc.setFillColor(6, 13, 31);
  doc.rect(0, 0, 297, 32, 'F');
  doc.setTextColor(241, 245, 249);
  doc.setFontSize(18);
  doc.text('NetGuard AI — IoT Network Intrusion Detection Report', 14, 15);
  doc.setFontSize(10);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Generated: ${new Date(reportData.generatedAt || Date.now()).toLocaleString()} | Analyst: ${
      reportData.generatedBy || 'SOC Analyst'
    } | Range: ${reportData.range || '7d'}`,
    14,
    24
  );

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(12);
  doc.text(`Registered Devices: ${devices.length}   |   Total Logged Alerts: ${alerts.length}`, 14, 42);

  if (attacksByType.length > 0) {
    autoTable(doc, {
      startY: 48,
      head: [['Attack Category', 'Detected Count']],
      body: attacksByType.map((item) => [item.attackType, item.count]),
      theme: 'grid',
      headStyles: { fillColor: [30, 58, 138] },
      margin: { left: 14, right: 14 },
    });
  }

  const nextY = doc.lastAutoTable ? doc.lastAutoTable.finalY + 10 : 50;

  autoTable(doc, {
    startY: nextY,
    head: [['Time', 'Attack Type', 'Severity', 'Status', 'Source IP', 'Target', 'Origin Mode']],
    body: alerts.slice(0, 40).map((a) => [
      new Date(a.createdAt).toLocaleString(),
      a.attackType,
      a.severity,
      a.status,
      a.sourceIp,
      `${a.destinationIp || '-'}${a.targetPort ? `:${a.targetPort}` : ''}`,
      a.sourceMode === 'simulation' ? 'Simulated Demo' : 'Sensor',
    ]),
    theme: 'striped',
    headStyles: { fillColor: [15, 29, 56] },
    styles: { fontSize: 8.5 },
    margin: { left: 14, right: 14 },
  });

  doc.save(`netguard-ai-report-${new Date().toISOString().slice(0, 10)}.pdf`);
}
