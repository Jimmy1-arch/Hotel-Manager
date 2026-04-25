const fs = require('fs');
const path = require('path');

/**
 * Senior QA Automation Architect Implementation:
 * Hardened JSON for Jira/Xray schema compliance.
 */

const INPUT_FILE = 'test-results/results.json';
const OUTPUT_FILE = 'test-results/xray-results.json';
const PROJECT_KEY = process.env.PROJECT_KEY || 'RMQ';

function getXrayStatus(pwStatus) {
  switch (pwStatus) {
    case 'passed': return 'PASSED';
    case 'failed':
    case 'unexpected':
    case 'timedOut':
      return 'FAILED';
    case 'skipped': return 'SKIPPED';
    default: return 'FAILED';
  }
}

function formatDate(dateStr) {
  const date = dateStr ? new Date(dateStr) : new Date();
  return date.toISOString().split('.')[0] + 'Z'; 
}

async function convert() {
  console.log(`[Xray] Converting with enhanced schema for Project: ${PROJECT_KEY}...`);
  
  if (!fs.existsSync(INPUT_FILE)) {
    console.error(`Error: ${INPUT_FILE} not found.`);
    process.exit(1);
  }

  const report = JSON.parse(fs.readFileSync(INPUT_FILE));
  const xrayTests = [];

  function processSuite(suite) {
    if (suite.specs) {
      suite.specs.forEach(spec => {
        spec.tests.forEach(test => {
          test.results.forEach(result => {
            const status = getXrayStatus(result.status);
            
            xrayTests.push({
              status: status,
              comment: `Test: ${spec.title}`,
              testInfo: {
                summary: spec.title.substring(0, 250),
                projectKey: PROJECT_KEY,
                testType: 'Generic'
              }
            });
          });
        });
      });
    }
    if (suite.suites) suite.suites.forEach(processSuite);
  }

  report.suites.forEach(processSuite);

  const xrayResults = {
    info: {
      projectKey: PROJECT_KEY,
      summary: `Automated Execution - ${new Date().toISOString().split('T')[0]}`,
      description: `Playwright Automated execution. Failures: ${report.stats.unexpected}`,
      // Addingissuetype as it is often mandatory for issue creation in some Jira setups
      issuetype: { name: 'Test Execution' },
      startDate: formatDate(report.stats.startTime),
      finishDate: formatDate(new Date())
    },
    tests: xrayTests.slice(0, 50) // Limit to 50 tests for initial stability
  };

  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(xrayResults, null, 2));
  console.log(`[Xray] JSON ready at ${OUTPUT_FILE}`);
}

convert().catch(console.error);
