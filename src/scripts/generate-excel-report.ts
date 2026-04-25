import * as fs from 'fs';
import * as path from 'path';
import ExcelJS from 'exceljs';

/**
 * Playwright JSON Report to Professional Excel Converter (v2.0)
 * Senior QA Automation Engineer Standard
 */

const JSON_REPORT_PATH = path.join(process.cwd(), 'reports/test-results.json');
const EXCEL_REPORT_PATH = path.join(process.cwd(), 'reports/playwright_test_report.xlsx');

interface PlaywrightReport {
  config: any;
  suites: any[];
  errors: any[];
  stats: {
    total: number;
    expected: number;
    unexpected: number;
    skipped: number;
    flaky: number;
    duration: number;
  };
}

// Module Mapping Configuration
const MODULE_MAPPING: Record<string, string> = {
  'auth': 'Authentication',
  'buffet': 'Buffet Management',
  'requests': 'Transfer Requests',
  'bookings': 'Bookings',
  'staff': 'Staff Management',
  'teamhub': 'Team Hub',
  'analytics': 'Analytics',
  'ui': 'UI Testing',
  'api': 'API Testing',
  'performance': 'Performance',
  'visual': 'Visual Testing',
  'global.setup': 'System Setup'
};

function getModule(filePath: string): string {
  const parts = filePath.split(path.sep);
  const testsIdx = parts.indexOf('tests');
  if (testsIdx !== -1 && parts[testsIdx + 1]) {
    const dir = parts[testsIdx + 1].replace('.spec.ts', '').replace('.ts', '');
    return MODULE_MAPPING[dir] || dir.charAt(0).toUpperCase() + dir.slice(1);
  }
  return 'General';
}

function getSeverity(module: string): string {
  const m = module.toLowerCase();
  if (m.includes('auth') || m.includes('setup')) return 'Critical';
  if (m.includes('ui') || m.includes('visual')) return 'Medium';
  if (m.includes('performance')) return 'Low';
  return 'High'; // Business logic failures (bookings, buffet, etc)
}

async function generateReport() {
  if (!fs.existsSync(JSON_REPORT_PATH)) {
    console.error(`Error: JSON report not found at ${JSON_REPORT_PATH}. Run 'npx playwright test' first.`);
    process.exit(1);
  }

  const reportData: PlaywrightReport = JSON.parse(fs.readFileSync(JSON_REPORT_PATH, 'utf-8'));
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'QA Automation Lead';
  workbook.lastModifiedBy = 'Hotel Manager CI';
  workbook.created = new Date();

  // --- SHEET 1: Test Results ---
  const resultsSheet = workbook.addWorksheet('Test Results');
  resultsSheet.columns = [
    { header: 'Test ID', key: 'id', width: 10 },
    { header: 'Test Name', key: 'name', width: 45 },
    { header: 'Module', key: 'module', width: 22 },
    { header: 'Test File', key: 'file', width: 35 },
    { header: 'Browser', key: 'browser', width: 15 },
    { header: 'Environment', key: 'env', width: 15 },
    { header: 'Status', key: 'status', width: 12 },
    { header: 'Execution Time (ms)', key: 'duration', width: 18 },
    { header: 'Error Message', key: 'error', width: 60 },
    { header: 'Screenshot Path', key: 'screenshot', width: 25 },
    { header: 'Video Path', key: 'video', width: 25 },
    { header: 'Trace Path', key: 'trace', width: 25 },
    { header: 'Execution Date', key: 'date', width: 20 },
  ];

  // --- SHEET 2: Bug Reports (Jira Ready) ---
  const bugSheet = workbook.addWorksheet('Bug Reports (Jira Ready)');
  bugSheet.columns = [
    { header: 'Bug ID', key: 'bid', width: 10 },
    { header: 'Title', key: 'title', width: 50 },
    { header: 'Module', key: 'module', width: 20 },
    { header: 'Browser', key: 'browser', width: 15 },
    { header: 'Environment', key: 'env', width: 15 },
    { header: 'Steps to Reproduce', key: 'steps', width: 60 },
    { header: 'Expected Result', key: 'expected', width: 40 },
    { header: 'Actual Result', key: 'actual', width: 40 },
    { header: 'Severity', key: 'severity', width: 12 },
    { header: 'Priority', key: 'priority', width: 12 },
    { header: 'Status', key: 'bstatus', width: 12 },
    { header: 'Reporter', key: 'reporter', width: 15 },
    { header: 'Screenshot Evidence', key: 'screenshot', width: 25 },
    { header: 'Video Evidence', key: 'video', width: 25 },
    { header: 'Trace File Link', key: 'trace', width: 25 },
  ];

  const moduleStats: Record<string, { total: number, passed: number, failed: number }> = {};
  const browserList: Set<string> = new Set();
  
  let testCounter = 1;
  let bugCounter = 1;

  const processSuite = (suite: any, browser: string = 'unknown') => {
    if (suite.metadata?.browserName) browser = suite.metadata.browserName;
    browserList.add(browser);

    suite.specs?.forEach((spec: any) => {
      const moduleName = getModule(spec.file);
      if (!moduleStats[moduleName]) {
        moduleStats[moduleName] = { total: 0, passed: 0, failed: 0 };
      }

      spec.tests.forEach((test: any) => {
        moduleStats[moduleName].total++;
        const result = test.results[0] || {};
        const isPassed = result.status === 'expected' || result.status === 'passed';
        const statusText = isPassed ? 'Pass' : 'Fail';
        
        if (isPassed) moduleStats[moduleName].passed++;
        else moduleStats[moduleName].failed++;

        const attachments = result.attachments || [];
        const screenshot = attachments.find((a: any) => a.name === 'screenshot' || a.contentType === 'image/png')?.path || '';
        const video = attachments.find((a: any) => a.name === 'video' || a.contentType === 'video/webm')?.path || '';
        const trace = attachments.find((a: any) => a.name === 'trace' || a.path?.endsWith('.zip'))?.path || '';

        // Extract Steps/Logs for Bug Report
        const stepsToReproduce = result.steps?.map((s: any, i: number) => `${i + 1}. ${s.title}`).join('\n') || `1. Navigate to page\n2. Execute test ${spec.title}`;

        // Row addition
        resultsSheet.addRow({
          id: `T-${testCounter++}`,
          name: spec.title,
          module: moduleName,
          file: spec.file,
          browser: browser,
          env: 'Local / Dev',
          status: statusText,
          duration: result.duration,
          error: result.error?.message || '',
          screenshot: screenshot,
          video: video,
          trace: trace,
          date: new Date().toLocaleDateString()
        });

        if (!isPassed) {
          const severity = getSeverity(moduleName);
          bugSheet.addRow({
            bid: `BUG-${bugCounter++}`,
            title: `[FAIL] ${spec.title} in ${moduleName} - ${browser}`,
            module: moduleName,
            browser: browser,
            env: 'Local / Dev',
            steps: stepsToReproduce,
            expected: 'Action executes successfully without timeouts or errors.',
            actual: result.error?.message?.split('\n')[0] || 'Functional failure observed.',
            severity: severity,
            priority: severity === 'Critical' ? 'P0' : severity === 'High' ? 'P1' : 'P2',
            bstatus: 'New',
            reporter: 'Antigravity Automation',
            screenshot: screenshot,
            video: video,
            trace: trace
          });
        }
      });
    });

    suite.suites?.forEach((s: any) => processSuite(s, browser));
  };

  reportData.suites.forEach(suite => processSuite(suite));

  // --- SHEET 3: Execution Summary ---
  const summarySheet = workbook.addWorksheet('Execution Summary');
  summarySheet.addRow(['Playwright Test Execution Summary Report']);
  summarySheet.mergeCells('A1:C1');
  summarySheet.getRow(1).font = { size: 18, bold: true };
  summarySheet.getRow(1).alignment = { horizontal: 'center' };

  const summaryData = [
    ['Metric', 'Value', 'Details'],
    ['Total Tests', reportData.stats.total, 'Includes all projects'],
    ['Passed', reportData.stats.expected, `${((reportData.stats.expected / reportData.stats.total) * 100).toFixed(1)}% Success Rate`],
    ['Failed', reportData.stats.unexpected, 'Investigation Required'],
    ['Skipped', reportData.stats.skipped, 'Check configuration'],
    ['Flaky', reportData.stats.flaky, 'Potential performance issues'],
    ['Total Execution Time', `${(reportData.stats.duration / 1000 / 60).toFixed(2)} minutes`, 'Aggregated wall time'],
    ['Environment', 'Localhost / Development', 'Internal test environment'],
    ['Browsers Tested', Array.from(browserList).join(', '), 'Cross-browser coverage'],
    ['Test Run Date', new Date().toLocaleString(), 'Timestamp of report generation']
  ];

  summaryData.forEach(row => summarySheet.addRow(row));
  summarySheet.getRow(2).font = { bold: true };
  summarySheet.getColumn(1).width = 25;
  summarySheet.getColumn(2).width = 25;
  summarySheet.getColumn(3).width = 40;

  // --- SHEET 4: Module Coverage ---
  const coverageSheet = workbook.addWorksheet('Module Coverage');
  coverageSheet.columns = [
    { header: 'Module Name', key: 'name', width: 25 },
    { header: 'Total Tests', key: 'total', width: 15 },
    { header: 'Passed', key: 'passed', width: 15 },
    { header: 'Failed', key: 'failed', width: 15 },
    { header: 'Pass Rate', key: 'prate', width: 15 },
    { header: 'Fail Rate', key: 'frate', width: 15 },
  ];

  Object.entries(moduleStats).forEach(([name, stats]) => {
    const prate = stats.total > 0 ? `${((stats.passed / stats.total) * 100).toFixed(1)}%` : '0%';
    const frate = stats.total > 0 ? `${((stats.failed / stats.total) * 100).toFixed(1)}%` : '0%';
    coverageSheet.addRow({
      name,
      total: stats.total,
      passed: stats.passed,
      failed: stats.failed,
      prate,
      frate
    });
  });

  // PROFESSIONAL STYLING (Theming)
  [resultsSheet, bugSheet, coverageSheet].forEach(s => {
    s.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    s.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF3B2A45' } };
    s.autoFilter = `A1:${String.fromCharCode(64 + s.columnCount)}1`;
  });

  // Conditional Highlighting
  resultsSheet.eachRow((row, rowNumber) => {
    if (rowNumber > 1) {
      const statusCell = row.getCell('status');
      if (statusCell.value === 'Fail') {
        statusCell.font = { color: { argb: 'FFFF0000' }, bold: true };
      }
    }
  });

  await workbook.xlsx.writeFile(EXCEL_REPORT_PATH);
  console.log(`\n✨ Enterprise Excel Report Generated: ${EXCEL_REPORT_PATH}`);
}

generateReport().catch(err => {
  console.error('Failed to generate professional report:', err);
  process.exit(1);
});
