const fs = require('fs');
const path = require('path');

/**
 * Senior QA Automation Architect Implementation:
 * Structured Bug Reporting with Performance Metrics and Deduplication.
 */

const {
  JIRA_URL,
  JIRA_EMAIL,
  JIRA_API_TOKEN,
  PROJECT_KEY = 'RMQ',
  XRAY_CLIENT_ID,
  XRAY_CLIENT_SECRET
} = process.env;

const RESULTS_PATH = 'test-results/results.json';
const AUTH_HEADER = `Basic ${Buffer.from(`${JIRA_EMAIL}:${JIRA_API_TOKEN}`).toString('base64')}`;

// Section mapping based on directory structure
const SECTION_MAP = {
  'auth': 'Authentication',
  'buffet': 'Buffet-Management',
  'bookings': 'Bookings',
  'staff': 'Staff-Management',
  'api': 'API-Integration',
  'ui': 'UI-UX',
  'performance': 'Performance',
  'requests': 'Inventory-Requests',
  'utils': 'Utilities'
};

function getSectionName(filePath) {
  const parts = filePath.split(/[\\\/]/);
  const dir = parts.find(p => SECTION_MAP[p.toLowerCase()]);
  return dir ? SECTION_MAP[dir.toLowerCase()] : 'General';
}

function extractMetrics(stdout) {
  if (!stdout || stdout.length === 0) return null;
  const text = stdout.join('\n');
  const metrics = {};

  const fcpMatch = text.match(/First Contentful Paint: ([\d.]+)ms/);
  const loadMatch = text.match(/Dashboard Load Time: (\d+)ms/);
  const interactionMatch = text.match(/Inventory Interaction Time: (\d+)ms/);

  if (fcpMatch) metrics.fcp = parseFloat(fcpMatch[1]);
  if (loadMatch) metrics.loadTime = parseInt(loadMatch[1]);
  if (interactionMatch) metrics.interactionTime = parseInt(interactionMatch[1]);

  return Object.keys(metrics).length > 0 ? metrics : null;
}

async function findExistingBug(summary) {
  const jql = `project = "${PROJECT_KEY}" AND summary ~ "${summary.replace(/"/g, '\\"')}" AND statusCategory != Done`;
  const url = `${JIRA_URL}/rest/api/3/search?jql=${encodeURIComponent(jql)}`;
  
  const response = await fetch(url, { headers: { 'Authorization': AUTH_HEADER } });
  if (!response.ok) return null;
  
  const data = await response.json();
  return data.issues.length > 0 ? data.issues[0] : null;
}

async function createJiraBug(failure, metrics) {
  const section = getSectionName(failure.file || '');
  const summary = `[FAILED] [${section}] ${failure.title}`;
  
  const existingBug = await findExistingBug(summary);
  if (existingBug) {
    console.log(`[Jira] Skipping creation: Open bug already exists (${existingBug.key})`);
    return existingBug;
  }

  console.log(`[Jira] Creating NEW bug for: ${failure.title}...`);
  
  // Construct Description content
  const descriptionContent = [
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'Automated test failure detected in section: ' },
        { type: 'text', text: section, marks: [{ type: 'strong' }] }
      ]
    }
  ];

  // Add Performance Metrics if available
  if (metrics) {
    descriptionContent.push({
      type: 'heading',
      attrs: { level: 3 },
      content: [{ type: 'text', text: '📊 Performance Analytics' }]
    });

    const metricItems = [];
    if (metrics.loadTime) metricItems.push(`Load Time: ${metrics.loadTime}ms ${metrics.loadTime > 3000 ? '⚠️ (Slow)' : '✅'}`);
    if (metrics.fcp) metricItems.push(`First Contentful Paint: ${metrics.fcp}ms ${metrics.fcp > 1500 ? '⚠️ (High)' : '✅'}`);
    if (metrics.interactionTime) metricItems.push(`Interaction Latency: ${metrics.interactionTime}ms ${metrics.interactionTime > 1000 ? '⚠️ (Delayed)' : '✅'}`);

    descriptionContent.push({
      type: 'bulletList',
      content: metricItems.map(m => ({
        type: 'listItem',
        content: [{ type: 'paragraph', content: [{ type: 'text', text: m }] }]
      }))
    });
  }

  descriptionContent.push(
    {
      type: 'heading',
      attrs: { level: 3 },
      content: [{ type: 'text', text: '❌ Error Logs' }]
    },
    {
      type: 'codeBlock',
      attrs: { language: 'text' },
      content: [{ type: 'text', text: failure.error || 'No error message provided.' }]
    },
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'Test File: ' },
        { type: 'text', text: failure.file || 'Unknown' }
      ]
    }
  );

  const issueData = {
    fields: {
      project: { key: PROJECT_KEY },
      summary: summary,
      issuetype: { name: 'Bug' },
      priority: { name: section === 'Performance' || metrics?.loadTime > 5000 ? 'High' : 'Medium' },
      labels: ['automated-failure', `Module-${section}`, 'playwright', 'performance-insights'],
      description: {
        type: 'doc',
        version: 1,
        content: descriptionContent
      }
    }
  };

  const response = await fetch(`${JIRA_URL}/rest/api/3/issue`, {
    method: 'POST',
    headers: { 'Authorization': AUTH_HEADER, 'Content-Type': 'application/json' },
    body: JSON.stringify(issueData)
  });

  if (!response.ok) {
    const err = await response.text();
    console.error(`[Jira] Failed to create bug: ${err}`);
    return null;
  }

  const data = await response.json();
  console.log(`[Jira] Successfully created bug: ${data.key}`);
  return data;
}

async function attachFiles(issueKey, attachments) {
  if (!attachments || attachments.length === 0) return;
  console.log(`[Jira] Attaching ${attachments.length} files to ${issueKey}...`);

  for (const att of attachments) {
    if (!fs.existsSync(att.path)) continue;
    
    const formData = new FormData();
    const blob = new Blob([fs.readFileSync(att.path)]);
    formData.append('file', blob, path.basename(att.path));

    await fetch(`${JIRA_URL}/rest/api/3/issue/${issueKey}/attachments`, {
      method: 'POST',
      headers: {
        'Authorization': AUTH_HEADER,
        'X-Atlassian-Token': 'no-check'
      },
      body: formData
    });
  }
}

async function run() {
  if (!fs.existsSync(RESULTS_PATH)) {
    console.error(`[Error] Results file ${RESULTS_PATH} missing.`);
    process.exit(1);
  }

  const report = JSON.parse(fs.readFileSync(RESULTS_PATH));
  const failureGroups = new Map();

  function findFailures(suite) {
    if (suite.specs) {
      suite.specs.forEach(spec => {
        spec.tests.forEach(test => {
          test.results.forEach(result => {
            if (result.status === 'failed' || result.status === 'timedOut') {
              const failure = {
                browser: test.projectName,
                error: result.errors?.[0]?.message,
                attachments: result.attachments || [],
                stdout: result.stdout // Capture stdout for metrics
              };
              
              if (!failureGroups.has(spec.title)) {
                failureGroups.set(spec.title, {
                  title: spec.title,
                  file: spec.file,
                  failures: [failure]
                });
              } else {
                failureGroups.get(spec.title).failures.push(failure);
              }
            }
          });
        });
      });
    }
    if (suite.suites) suite.suites.forEach(findFailures);
  }

  report.suites.forEach(findFailures);
  console.log(`[Reporter] Processing ${failureGroups.size} unique failed tests...`);

  for (const [title, group] of failureGroups) {
    // Collect all stdout for metric extraction
    const allStdout = group.failures.flatMap(f => f.stdout || []);
    const metrics = extractMetrics(allStdout);

    const mergedFailure = {
      title: title,
      file: group.file,
      error: group.failures.map(f => `[${f.browser}] ${f.error}`).join('\n\n'),
      attachments: group.failures.flatMap(f => f.attachments)
    };

    const bug = await createJiraBug(mergedFailure, metrics);
    if (bug) {
      await attachFiles(bug.key, mergedFailure.attachments);
    }
  }
}

run().catch(console.error);
