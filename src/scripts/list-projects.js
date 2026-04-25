const { JIRA_URL, JIRA_EMAIL, JIRA_API_TOKEN } = process.env;

async function listProjects() {
  const auth = Buffer.from(`${JIRA_EMAIL}:${JIRA_API_TOKEN}`).toString('base64');
  console.log(`Listing all projects at ${JIRA_URL}...`);

  const response = await fetch(`${JIRA_URL}/rest/api/2/project`, {
    headers: { 'Authorization': `Basic ${auth}` }
  });

  if (!response.ok) {
    console.error(`Failed to list projects: ${response.status}`);
    console.error(await response.text());
    return;
  }

  const projects = await response.json();
  console.log(`\nFound ${projects.length} projects:`);
  projects.forEach(p => {
    console.log(`- ${p.key}: ${p.name}`);
  });
}

listProjects().catch(console.error);
