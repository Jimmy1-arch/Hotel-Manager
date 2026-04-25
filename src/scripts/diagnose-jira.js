const { JIRA_URL, JIRA_EMAIL, JIRA_API_TOKEN, PROJECT_KEY = 'RMQ' } = process.env;

async function listIssueTypes() {
  const auth = Buffer.from(`${JIRA_EMAIL}:${JIRA_API_TOKEN}`).toString('base64');
  console.log(`Checking Jira connectivity and issue types for ${JIRA_URL}...`);

  const response = await fetch(`${JIRA_URL}/rest/api/3/issuetype`, {
    headers: { 'Authorization': `Basic ${auth}` }
  });

  if (!response.ok) {
    console.error(`Status: ${response.status}`);
    console.error(await response.text());
    return;
  }

  const types = await response.json();
  console.log('\nAvailable Issue Types:');
  types.forEach(t => console.log(`- ${t.name} (id: ${t.id})`));
}

listIssueTypes().catch(console.error);
