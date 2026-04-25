const { JIRA_URL, JIRA_EMAIL, JIRA_API_TOKEN, PROJECT_KEY = 'RMQ' } = process.env;

async function checkProjectMeta() {
  const auth = Buffer.from(`${JIRA_EMAIL}:${JIRA_API_TOKEN}`).toString('base64');
  console.log(`Fetching project metadata for: ${PROJECT_KEY}...`);

  // Use the 'createmeta' endpoint (rest/api/2/issue/createmeta or similar)
  // Or just list issue types for the project
  const response = await fetch(`${JIRA_URL}/rest/api/2/project/${PROJECT_KEY}`, {
    headers: { 'Authorization': `Basic ${auth}` }
  });

  if (!response.ok) {
    console.error(`Failed to fetch project info: ${response.status}`);
    return;
  }

  const project = await response.json();
  console.log(`\nIssue Types available in project ${PROJECT_KEY}:`);
  project.issueTypes.forEach(t => {
    console.log(`- ${t.name} (id: ${t.id}, subtask: ${t.subtask})`);
  });
}

checkProjectMeta().catch(console.error);
