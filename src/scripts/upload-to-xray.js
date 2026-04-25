const fs = require('fs');

const { XRAY_CLIENT_ID, XRAY_CLIENT_SECRET } = process.env;
const INPUT_FILE = 'test-results/xray-results.json';
const XRAY_GRAPHQL_URL = 'https://xray.cloud.getxray.app/api/v2/graphql';

async function getXrayToken() {
  const response = await fetch('https://xray.cloud.getxray.app/api/v2/authenticate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ client_id: XRAY_CLIENT_ID, client_secret: XRAY_CLIENT_SECRET })
  });
  const text = await response.text();
  return text.replace(/^"|"$/g, '');
}

async function uploadViaGraphQL() {
  console.log('Authenticating with Xray Cloud...');
  const token = await getXrayToken();

  if (!fs.existsSync(INPUT_FILE)) {
    throw new Error(`Input file ${INPUT_FILE} not found.`);
  }

  const fullJson = JSON.parse(fs.readFileSync(INPUT_FILE, 'utf8'));

  console.log('Uploading results via Xray GraphQL API...');

  // The importExecution mutation takes the results and optionally info
  const query = `
    mutation importExecution($results: [TestRunInput]!, $info: ExecutionInfoInput) {
      importExecution(results: $results, info: $info) {
        key
        status
        message
      }
    }
  `;

  // Map our JSON structure to GraphQL inputs
  // Note: GraphQL TestRunInput uses slightly different field names than REST in some versions
  // but usually it maps closely. 
  
  const variables = {
    info: fullJson.info,
    results: fullJson.tests.map(t => ({
      testKey: t.testKey,
      testInfo: t.testInfo,
      status: t.status,
      comment: t.comment,
      start: t.start,
      finish: t.finish,
      evidence: t.evidence
    }))
  };

  const response = await fetch(XRAY_GRAPHQL_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      query,
      variables
    })
  });

  const body = await response.json();
  
  if (body.errors) {
    console.error('GraphQL Errors:');
    console.error(JSON.stringify(body.errors, null, 2));
    process.exit(1);
  }

  const result = body.data.importExecution;
  if (result.status === 'FAILED') {
    console.error(`Status: FAILED`);
    console.error(`Message: ${result.message}`);
    process.exit(1);
  }

  console.log('SUCCESS: Execution imported via GraphQL.');
  console.log(`Execution Key: ${result.key}`);
}

uploadViaGraphQL().catch(err => {
  console.error('Pipeline failed:');
  console.error(err.message);
  process.exit(1);
});
