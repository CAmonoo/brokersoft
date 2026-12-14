const fs = require('fs');
let content = fs.readFileSync('src/components/ClientsView.tsx', 'utf8');

// Use a regular expression to match the documents tab content
content = content.replace(/\{activeClientTab === 'documents' && \([\s\S]*?\}\)[\s\S]*?\{activeClientTab === 'claims'/, "{activeClientTab === 'claims'");

// Use a regular expression to match the audit tab content
content = content.replace(/\{activeClientTab === 'audit' && \([\s\S]*?\}\)[\s\S]*?<\/div>[\s\S]*?\) : \(/, "</div>\n          ) : (");

fs.writeFileSync('src/components/ClientsView.tsx', content);
console.log("Patched tab contents");
