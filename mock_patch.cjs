const fs = require('fs');
let content = fs.readFileSync('src/mockData.ts', 'utf8');

const leadSources = ["Website", "Referral", "Event", "LinkedIn", "Cold Call"];

// Give each prospect in mockData.ts a leadSource if they don't have one
let count = 0;
content = content.replace(/clientType: 'Corporate',/g, () => {
  const source = leadSources[count % leadSources.length];
  count++;
  return "clientType: 'Corporate',\n    leadSource: '" + source + "',";
});

fs.writeFileSync('src/mockData.ts', content);
console.log("Patched mockData");
