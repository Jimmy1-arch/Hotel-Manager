/**
 * Senior QA Automation Architect Implementation:
 * Stable JUnit XML uploader for Xray Cloud.
 */

const fs = require('fs');

const { XRAY_CLIENT_ID, XRAY_CLIENT_SECRET, PROJECT_KEY = 'RMQ' } = process.env;
const XML_FILE = 'test-results/results.xml';
const XRAY_API_URL = 'https://xray.cloud.getxray.app/api/v2';

async function uploadJUnit() {
  if (!XRAY_CLIENT_ID || !XRAY_CLIENT_SECRET) {
    console.error('XRAY_CLIENT_ID or XRAY_CLIENT_SECRET not set in environment.');
    process.exit(1);
  }

  if (!fs.existsSync(XML_FILE)) {
    console.error(`Error: ${XML_FILE} not found. Ensure Playwright ran with the junit reporter.`);
    process.exit(1);
  }

  console.log('Authenticating with Xray Cloud...');
  const authResponse = await fetch(`${XRAY_API_URL}/authenticate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ client_id: XRAY_CLIENT_ID, client_secret: XRAY_CLIENT_SECRET })
  });

  const tokenBody = await authResponse.text();
  const token = tokenBody.replace(/^"|"$/g, '');

  if (authResponse.status !== 200) {
    console.error('Xray Authentication failed:', tokenBody);
    process.exit(1);
  }

  console.log(`Uploading ${XML_FILE} to Xray Cloud (JUnit)...`);
  const xmlData = fs.readFileSync(XML_FILE);

  // Xray JUnit Cloud endpoint: /import/execution/junit?projectKey=XXX
  const response = await fetch(`${XRAY_API_URL}/import/execution/junit?projectKey=${PROJECT_KEY}`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/xml'
    },
    body: xmlData
  });

  const responseBody = await response.text();
  
  if (response.status === 200 || response.status === 201) {
    console.log('SUCCESS: JUnit results imported to Xray Cloud.');
    console.log('Execution Detail:', responseBody);
  } else {
    console.error(`Upload failed (Status ${response.status}):`);
    console.error(responseBody);
    process.exit(1);
  }
}

uploadJUnit().catch(console.error);
