const fs = require('fs');

const XRAY_CLIENT_ID = process.env.XRAY_CLIENT_ID;
const XRAY_CLIENT_SECRET = process.env.XRAY_CLIENT_SECRET;
const XRAY_API_URL = 'https://xray.cloud.getxray.app/api/v2';

async function testFormat(payload, label) {
  console.log(`\nTesting format: ${label}...`);
  
  const authResponse = await fetch(`${XRAY_API_URL}/authenticate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ client_id: XRAY_CLIENT_ID, client_secret: XRAY_CLIENT_SECRET })
  });
  const token = (await authResponse.text()).replace(/^"|"$/g, '');

  const response = await fetch(`${XRAY_API_URL}/import/execution`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  const body = await response.text();
  console.log(`Status: ${response.status}`);
  console.log(`Response: ${body}`);
  return response.status < 300;
}

async function runDiagnostics() {
  // Test 1: projectKey in testInfo, clear info
  await testFormat({
    info: { summary: "Diagnostic Final attempt" },
    tests: [
      {
        testInfo: { 
          summary: "Diagnostic Correct Combination", 
          projectKey: "RMQ",
          testType: "Generic"
        },
        status: "PASSED"
      }
    ]
  }, "projectKey in testInfo, clean info");
}

runDiagnostics().catch(console.error);
