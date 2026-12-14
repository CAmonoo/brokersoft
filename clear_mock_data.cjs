
const fs = require('fs');

const filePath = 'src/mockData.ts';
let content = fs.readFileSync(filePath, 'utf8');

const constantsToClear = [
  'INITIAL_CLIENTS',
  'INITIAL_POLICIES',
  'INITIAL_DOCUMENTS',
  'INITIAL_CLAIMS',
  'INITIAL_RENEWAL_REMINDERS',
  'INITIAL_NOTIFICATIONS',
  'INITIAL_PROSPECTS',
  'INITIAL_USERS'
];

constantsToClear.forEach(constName => {
  // Use a more robust regex that handles the type correctly
  const regex = new RegExp(`export const ${constName}: ([A-Za-z\\[\\]]+) = \\[([\\s\\S]*?)\\];`, 'g');
  content = content.replace(regex, (match, type) => `export const ${constName}: ${type} = [];`);
});

fs.writeFileSync(filePath, content);
console.log("Mock data cleared.");
