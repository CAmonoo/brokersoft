const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

const target = `  // Add Client Handler
  const handleAddClient = (newClient: Client) => {
    setClients([newClient,  ...clients]);
    triggerToast(\`Client Onboarding Complete: \${newClient.companyName} is now active.\`);
  };

  const handleUpdateClient = (updatedClient: Client) => {
    setClients(clients.map((c) => (c.id === updatedClient.id ? updatedClient : c)));
  };`;

const replacement = `  // Add Client Handler
  const handleAddClient = async (newClient: Client) => {
    await saveToDb('clients', newClient.id, newClient);
    triggerToast(\`Client Onboarding Complete: \${newClient.companyName} is now active.\`);
  };

  const handleUpdateClient = async (updatedClient: Client) => {
    await saveToDb('clients', updatedClient.id, updatedClient);
  };`;

if(code.includes(target)) {
  code = code.replace(target, replacement);
  fs.writeFileSync('src/App.tsx', code);
  console.log("Success");
} else {
  console.log("Not found");
}
