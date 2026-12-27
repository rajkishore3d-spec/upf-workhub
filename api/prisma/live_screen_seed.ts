import { prisma } from '../src/lib/prisma';

// Helper function to build SVG Data URIs of realistic Windows 11 & macOS screen mockups
function generateDesktopMockup(params: {
  os: 'windows' | 'mac';
  appName: string;
  url?: string;
  employeeName: string;
  location: string;
  code: string;
  themeColor: string;
  type: 'amazon' | 'excel' | 'zendesk' | 'youtube' | 'photoshop' | 'erp' | 'salesforce' | 'vscode';
}): string {
  const { os, appName, url, employeeName, location, code, themeColor, type } = params;

  let contentSvg = '';

  if (type === 'amazon') {
    contentSvg = `
      <!-- Amazon Seller Central UI -->
      <rect x="20" y="80" width="760" height="40" fill="#232f3e"/>
      <text x="40" y="105" fill="#febd69" font-family="sans-serif" font-size="14" font-weight="bold">amazon seller central</text>
      <text x="220" y="105" fill="#ffffff" font-family="sans-serif" font-size="12">Catalog  |  Inventory  |  Pricing  |  Orders  |  Reports</text>

      <rect x="20" y="130" width="760" height="290" fill="#ffffff"/>
      <text x="40" y="160" fill="#0f1111" font-family="sans-serif" font-size="16" font-weight="bold">Manage Inventory: ASIN Product Audit (${employeeName})</text>
      
      <!-- Table Header -->
      <rect x="40" y="180" width="720" height="28" fill="#f0f2f2"/>
      <text x="50" y="198" fill="#565959" font-family="sans-serif" font-size="11" font-weight="bold">Status</text>
      <text x="120" y="198" fill="#565959" font-family="sans-serif" font-size="11" font-weight="bold">Image</text>
      <text x="180" y="198" fill="#565959" font-family="sans-serif" font-size="11" font-weight="bold">SKU / ASIN</text>
      <text x="320" y="198" fill="#565959" font-family="sans-serif" font-size="11" font-weight="bold">Product Name</text>
      <text x="560" y="198" fill="#565959" font-family="sans-serif" font-size="11" font-weight="bold">Price</text>
      <text x="660" y="198" fill="#565959" font-family="sans-serif" font-size="11" font-weight="bold">Est. Sales</text>

      <!-- Row 1 -->
      <rect x="40" y="215" width="720" height="36" fill="#ffffff" stroke="#e7e7e7"/>
      <rect x="50" y="224" width="45" height="18" rx="4" fill="#008a00"/><text x="58" y="237" fill="#fff" font-size="10" font-weight="bold">Active</text>
      <text x="180" y="237" fill="#007185" font-family="monospace" font-size="11">B08N5WRWNW</text>
      <text x="320" y="237" fill="#0f1111" font-family="sans-serif" font-size="12">Wireless Noise Cancelling Headphones</text>
      <text x="560" y="237" fill="#0f1111" font-size="12">₹4,999.00</text>
      <text x="660" y="237" fill="#008a00" font-size="12" font-weight="bold">342 units</text>

      <!-- Row 2 -->
      <rect x="40" y="255" width="720" height="36" fill="#fcfcfc" stroke="#e7e7e7"/>
      <rect x="50" y="264" width="45" height="18" rx="4" fill="#008a00"/><text x="58" y="277" fill="#fff" font-size="10" font-weight="bold">Active</text>
      <text x="180" y="277" fill="#007185" font-family="monospace" font-size="11">B09G9F5T87</text>
      <text x="320" y="277" fill="#0f1111" font-family="sans-serif" font-size="12">Ergonomic Office Gaming Desk Chair</text>
      <text x="560" y="277" fill="#0f1111" font-size="12">₹12,490.00</text>
      <text x="660" y="277" fill="#008a00" font-size="12" font-weight="bold">128 units</text>

      <!-- Row 3 -->
      <rect x="40" y="295" width="720" height="36" fill="#ffffff" stroke="#e7e7e7"/>
      <rect x="50" y="304" width="55" height="18" rx="4" fill="#b12704"/><text x="56" y="317" fill="#fff" font-size="10" font-weight="bold">Flagged</text>
      <text x="180" y="317" fill="#007185" font-family="monospace" font-size="11">B07XJ8C8F5</text>
      <text x="320" y="317" fill="#b12704" font-family="sans-serif" font-size="12">Smart Fitness Tracker Band (Missing Attributes)</text>
      <text x="560" y="317" fill="#0f1111" font-size="12">₹1,999.00</text>
      <text x="660" y="317" fill="#565959" font-size="12">0 units</text>

      <!-- Status Footer -->
      <rect x="40" y="380" width="720" height="30" fill="#f0f2f2"/>
      <text x="50" y="400" fill="#007185" font-family="sans-serif" font-size="11">Session Audit Log: 185 / 200 items verified  |  Location: ${location}</text>
    `;
  } else if (type === 'excel') {
    contentSvg = `
      <!-- Microsoft Excel UI -->
      <rect x="20" y="80" width="760" height="35" fill="#107c41"/>
      <text x="40" y="103" fill="#ffffff" font-family="sans-serif" font-size="13" font-weight="bold">Microsoft Excel: Vendor_Invoices_Q3_Reconciliation.xlsx</text>
      <rect x="20" y="115" width="760" height="30" fill="#f3f2f1"/>
      <text x="40" y="135" fill="#323130" font-family="sans-serif" font-size="12">Home  Insert  Page Layout  Formulas  Data  Review  View</text>
      
      <!-- Formula Bar -->
      <rect x="20" y="145" width="760" height="25" fill="#ffffff" stroke="#e1dfdd"/>
      <text x="30" y="162" fill="#107c41" font-family="monospace" font-size="12" font-weight="bold">fx</text>
      <text x="60" y="162" fill="#323130" font-family="monospace" font-size="11">=SUM(E2:E120) - TAX_DISCREPANCY_CHECK(D2:D120)</text>

      <!-- Spreadsheet Grid -->
      <rect x="20" y="170" width="760" height="250" fill="#ffffff"/>
      
      <!-- Headers -->
      <rect x="20" y="170" width="40" height="22" fill="#e1dfdd" stroke="#d2d0ce"/>
      <rect x="60" y="170" width="120" height="22" fill="#e1dfdd" stroke="#d2d0ce"/><text x="100" y="185" fill="#323130" font-family="sans-serif" font-size="11" font-weight="bold">Invoice ID</text>
      <rect x="180" y="170" width="180" height="22" fill="#e1dfdd" stroke="#d2d0ce"/><text x="230" y="185" fill="#323130" font-family="sans-serif" font-size="11" font-weight="bold">Vendor Name</text>
      <rect x="360" y="170" width="120" height="22" fill="#e1dfdd" stroke="#d2d0ce"/><text x="390" y="185" fill="#323130" font-family="sans-serif" font-size="11" font-weight="bold">GSTIN Tax</text>
      <rect x="480" y="170" width="140" height="22" fill="#e1dfdd" stroke="#d2d0ce"/><text x="520" y="185" fill="#323130" font-family="sans-serif" font-size="11" font-weight="bold">Amount (₹)</text>
      <rect x="620" y="170" width="160" height="22" fill="#e1dfdd" stroke="#d2d0ce"/><text x="660" y="185" fill="#323130" font-family="sans-serif" font-size="11" font-weight="bold">Status</text>

      <!-- Row 1 -->
      <rect x="60" y="192" width="120" height="24" fill="#fff" stroke="#e1dfdd"/><text x="70" y="208" font-family="monospace" font-size="11">INV-2026-081</text>
      <rect x="180" y="192" width="180" height="24" fill="#fff" stroke="#e1dfdd"/><text x="190" y="208" font-size="11">Apex Logistics Pvt Ltd</text>
      <rect x="360" y="192" width="120" height="24" fill="#fff" stroke="#e1dfdd"/><text x="370" y="208" font-size="11">29AAAAA0000A1Z5</text>
      <rect x="480" y="192" width="140" height="24" fill="#fff" stroke="#e1dfdd"/><text x="490" y="208" font-size="11">₹1,45,200.00</text>
      <rect x="620" y="192" width="160" height="24" fill="#e6f4ea" stroke="#e1dfdd"/><text x="630" y="208" fill="#137333" font-size="11" font-weight="bold">Matched</text>

      <!-- Row 2 -->
      <rect x="60" y="216" width="120" height="24" fill="#f8f9fa" stroke="#e1dfdd"/><text x="70" y="232" font-family="monospace" font-size="11">INV-2026-082</text>
      <rect x="180" y="216" width="180" height="24" fill="#f8f9fa" stroke="#e1dfdd"/><text x="190" y="232" font-size="11">Vanguard Packaging Solutions</text>
      <rect x="360" y="216" width="120" height="24" fill="#fce8e6" stroke="#e1dfdd"/><text x="370" y="232" fill="#c5221f" font-size="11" font-weight="bold">MISSING GSTIN</text>
      <rect x="480" y="216" width="140" height="24" fill="#f8f9fa" stroke="#e1dfdd"/><text x="490" y="232" font-size="11">₹88,400.00</text>
      <rect x="620" y="216" width="160" height="24" fill="#fce8e6" stroke="#e1dfdd"/><text x="630" y="232" fill="#c5221f" font-size="11" font-weight="bold">Discrepancy</text>

      <!-- Row 3 -->
      <rect x="60" y="240" width="120" height="24" fill="#fff" stroke="#e1dfdd"/><text x="70" y="256" font-family="monospace" font-size="11">INV-2026-083</text>
      <rect x="180" y="240" width="180" height="24" fill="#fff" stroke="#e1dfdd"/><text x="190" y="256" font-size="11">BlueDart Express Courier</text>
      <rect x="360" y="240" width="120" height="24" fill="#fff" stroke="#e1dfdd"/><text x="370" y="256" font-size="11">27BBBCC1111B2Z8</text>
      <rect x="480" y="240" width="140" height="24" fill="#fff" stroke="#e1dfdd"/><text x="490" y="256" font-size="11">₹32,150.00</text>
      <rect x="620" y="240" width="160" height="24" fill="#e6f4ea" stroke="#e1dfdd"/><text x="630" y="256" fill="#137333" font-size="11" font-weight="bold">Matched</text>
    `;
  } else if (type === 'youtube') {
    contentSvg = `
      <!-- YouTube Studio Dashboard UI -->
      <rect x="20" y="80" width="760" height="40" fill="#282828"/>
      <text x="40" y="105" fill="#ff0000" font-family="sans-serif" font-size="16" font-weight="bold">▶ Studio</text>
      <text x="140" y="105" fill="#ffffff" font-family="sans-serif" font-size="13">Channel Dashboard: ${employeeName}</text>
      
      <rect x="20" y="130" width="760" height="290" fill="#1f1f1f"/>
      <rect x="40" y="150" width="340" height="250" rx="8" fill="#282828"/>
      <text x="60" y="180" fill="#ffffff" font-family="sans-serif" font-size="15" font-weight="bold">Channel Analytics (Real-Time)</text>
      <text x="60" y="210" fill="#aaaaaa" font-size="12">Current Subscribers: 148,290 (+1,240 this week)</text>

      <rect x="60" y="230" width="300" height="120" rx="6" fill="#1f1f1f"/>
      <text x="75" y="255" fill="#10b981" font-size="14" font-weight="bold">SEO Tagging & Metadata Progress</text>
      <text x="75" y="285" fill="#ffffff" font-size="13">30 / 30 Videos Updated & Tagged</text>
      <rect x="75" y="300" width="270" height="10" rx="5" fill="#383838"/>
      <rect x="75" y="300" width="270" height="10" rx="5" fill="#10b981"/>

      <rect x="400" y="150" width="360" height="250" rx="8" fill="#282828"/>
      <text x="420" y="180" fill="#ffffff" font-family="sans-serif" font-size="15" font-weight="bold">Latest Upload Performance</text>
      <text x="420" y="210" fill="#aaaaaa" font-size="12">"Top 10 Productivity Tools for 2026"</text>
      <text x="420" y="240" fill="#3b82f6" font-size="13">Views: 24,890  |  Click-through Rate: 8.4%</text>
    `;
  } else {
    contentSvg = `
      <!-- General Cloud Workspace Dashboard UI -->
      <rect x="20" y="80" width="760" height="45" fill="#1e293b"/>
      <text x="40" y="108" fill="#818cf8" font-family="sans-serif" font-size="15" font-weight="bold">WorkHub Live Operations: ${appName}</text>
      <text x="560" y="108" fill="#94a3b8" font-family="sans-serif" font-size="12">${code}  |  ${location}</text>

      <rect x="20" y="135" width="760" height="285" fill="#0f172a"/>
      
      <!-- Metrics Row -->
      <rect x="40" y="155" width="220" height="90" rx="8" fill="#1e293b" stroke="#334155"/>
      <text x="60" y="185" fill="#94a3b8" font-size="12">Active Session</text>
      <text x="60" y="220" fill="#10b981" font-size="22" font-weight="bold">Connected</text>

      <rect x="280" y="155" width="220" height="90" rx="8" fill="#1e293b" stroke="#334155"/>
      <text x="300" y="185" fill="#94a3b8" font-size="12">Tasks Status</text>
      <text x="300" y="220" fill="#6366f1" font-size="22" font-weight="bold">In Progress</text>

      <rect x="520" y="155" width="230" height="90" rx="8" fill="#1e293b" stroke="#334155"/>
      <text x="540" y="185" fill="#94a3b8" font-size="12">Operator</text>
      <text x="540" y="220" fill="#ffffff" font-size="18" font-weight="bold">${employeeName.split(' ')[0]}</text>

      <!-- Workspace Area -->
      <rect x="40" y="260" width="710" height="140" rx="8" fill="#1e293b" stroke="#334155"/>
      <text x="60" y="295" fill="#f1f5f9" font-size="14" font-weight="bold">Live Workplace Session Monitor (${os.toUpperCase()})</text>
      <text x="60" y="325" fill="#94a3b8" font-size="12">Domain Context: ${url || 'workhub.hrc.internal'}</text>
      <text x="60" y="355" fill="#10b981" font-size="12">Periodic snapshot auto-verified & encrypted</text>
    `;
  }

  // OS Frame (Windows 11 vs macOS)
  let frameSvg = '';
  if (os === 'mac') {
    frameSvg = `
      <!-- macOS Window Header -->
      <rect x="20" y="40" width="760" height="40" fill="#2d3748" rx="8"/>
      <circle cx="40" cy="60" r="6" fill="#ff5f56"/>
      <circle cx="58" cy="60" r="6" fill="#ffbd2e"/>
      <circle cx="76" cy="60" r="6" fill="#27c93f"/>
      <text x="400" y="65" fill="#e2e8f0" font-family="sans-serif" font-size="12" text-anchor="middle" font-weight="600">${appName}: ${url || 'https://workhub.hrc.internal'}</text>

      <!-- macOS Top Menu Bar -->
      <rect x="0" y="0" width="800" height="26" fill="#1a202c"/>
      <text x="15" y="17" fill="#ffffff" font-family="sans-serif" font-size="12" font-weight="bold"> Finder  File  Edit  View  Go  Window  Help</text>
      <text x="680" y="17" fill="#a0aec0" font-family="sans-serif" font-size="11">${location}  |  100%</text>
    `;
  } else {
    frameSvg = `
      <!-- Windows 11 Window Header -->
      <rect x="20" y="40" width="760" height="40" fill="#202020" rx="6"/>
      <text x="40" y="65" fill="#ffffff" font-family="sans-serif" font-size="12" font-weight="500">${appName}: ${url || 'https://workhub.hrc.internal'}</text>
      <!-- Win Controls -->
      <text x="710" y="64" fill="#ffffff" font-family="sans-serif" font-size="14">⎯</text>
      <text x="735" y="64" fill="#ffffff" font-family="sans-serif" font-size="14"></text>
      <text x="760" y="64" fill="#ef4444" font-family="sans-serif" font-size="14" font-weight="bold"></text>

      <!-- Windows 11 Taskbar -->
      <rect x="0" y="440" width="800" height="40" fill="#181818"/>
      <!-- Centered Taskbar Icons -->
      <rect x="360" y="448" width="24" height="24" rx="4" fill="#0078d4"/><text x="366" y="465" fill="#fff" font-size="14"></text>
      <rect x="392" y="448" width="24" height="24" rx="4" fill="#2b579a"/><text x="398" y="465" fill="#fff" font-size="12" font-weight="bold">W</text>
      <rect x="424" y="448" width="24" height="24" rx="4" fill="#107c41"/><text x="430" y="465" fill="#fff" font-size="12" font-weight="bold">X</text>
      <rect x="456" y="448" width="24" height="24" rx="4" fill="#6366f1"/><text x="460" y="465" fill="#fff" font-size="12" font-weight="bold">H</text>
      <text x="710" y="465" fill="#cccccc" font-family="monospace" font-size="11">04:30 PM</text>
    `;
  }

  const svgFull = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="480" viewBox="0 0 800 480"><rect width="100%" height="100%" fill="#0f172a"/>${frameSvg}${contentSvg}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svgFull)}`;
}

async function main() {
  console.log('Updating screenshots with realistic Windows / macOS live screen mockups...');

  const screenshots = await prisma.screenshot.findMany({
    include: { employee: { include: { user: true } } },
  });

  const mockupConfigs: Array<{
    os: 'windows' | 'mac';
    appName: string;
    url: string;
    type: 'amazon' | 'excel' | 'youtube' | 'erp';
  }> = [
    { os: 'windows', appName: 'Amazon Seller Central', url: 'https://sellercentral.amazon.in/inventory', type: 'amazon' },
    { os: 'windows', appName: 'Microsoft Excel (Finance Invoice Sheet)', url: 'file:///C:/Finance/Vendor_Invoices.xlsx', type: 'excel' },
    { os: 'mac', appName: 'YouTube Studio Dashboard', url: 'https://studio.youtube.com/channel/analytics', type: 'youtube' },
    { os: 'windows', appName: 'Enterprise ERP Inventory Portal', url: 'https://erp.hrcworkhub.internal/stock', type: 'erp' },
    { os: 'mac', appName: 'Amazon Customer Reviews Moderation', url: 'https://sellercentral.amazon.in/messaging', type: 'amazon' },
    { os: 'windows', appName: 'Microsoft Excel (Tax Discrepancy Sheet)', url: 'file:///C:/Audit/GST_Reconciliation.xlsx', type: 'excel' },
  ];

  for (let i = 0; i < screenshots.length; i++) {
    const s = screenshots[i];
    const empName = s.employee?.user?.name || 'Employee';
    const location = s.employee?.location || 'Bengaluru, Karnataka';
    const code = s.employee?.employeeCode || 'UPF_BLR_01';

    const cfg = mockupConfigs[i % mockupConfigs.length];

    const liveDataUrl = generateDesktopMockup({
      os: cfg.os,
      appName: cfg.appName,
      url: cfg.url,
      employeeName: empName,
      location,
      code,
      themeColor: '#6366f1',
      type: cfg.type,
    });

    await prisma.screenshot.update({
      where: { id: s.id },
      data: { fileUrl: liveDataUrl },
    });
  }

  console.log(`Successfully updated ${screenshots.length} screenshots with live Windows & macOS desktop UI mockups!`);
}

main()
  .catch(e => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
