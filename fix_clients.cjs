const fs = require('fs');
let content = fs.readFileSync('src/components/ClientsView.tsx', 'utf8');

// The file currently has this near the end:
/*
              {activeClientTab === 'claims' && (
                <div className="space-y-3">
                  {claims
                    .filter((c) => c.clientId === selectedClient.id)
                    .map((clm) => (
...
                    ))}
                </div>
              )}

          ) : (
            <div className="bg-white border border-black/[0.05] rounded-2xl p-12 text-center text-black/30">
*/

content = content.replace(
  "              )}\n\n          ) : (",
  "              )}\n            </div>\n          ) : ("
);

// Also remove `documents,` from the destructured props
content = content.replace(/  documents,\n/, "");
// And from interface
content = content.replace(/  documents: DocumentItem\[\];\n/, "");

fs.writeFileSync('src/components/ClientsView.tsx', content);
console.log("Fixed missing closing div");
