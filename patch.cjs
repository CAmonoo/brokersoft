const fs = require('fs');
let content = fs.readFileSync('src/components/ProspectingView.tsx', 'utf8');

// 1. Initial State
content = content.replace(
  "clientType: 'Corporate',",
  "clientType: 'Corporate',\n    leadSource: '',"
);

content = content.replace(
  "clientType: 'Corporate',\n        industry:",
  "clientType: 'Corporate',\n        leadSource: '',\n        industry:"
);

content = content.replace(
  "clientType: form.clientType || 'Corporate',",
  "clientType: form.clientType || 'Corporate',\n        leadSource: form.leadSource || 'Direct', // default or keep from form"
);

// 2. Filter logic
content = content.replace(
  "p.lineOfBusiness.toLowerCase().includes(searchTerm.toLowerCase());",
  "(p.leadSource && p.leadSource.toLowerCase().includes(searchTerm.toLowerCase())) ||\n        p.lineOfBusiness.toLowerCase().includes(searchTerm.toLowerCase());"
);

// 3. UI Form
const riskProfileDiv = `<div>
                <label className="block text-black/50 font-bold mb-1.5 text-[11px] uppercase tracking-widest ml-1">Risk Profile</label>
                <select
                  value={form.riskProfile || 'Medium Risk'}
                  onChange={(e) => setForm({ ...form, riskProfile: e.target.value as RiskLevel })}
                  className="w-full bg-black/[0.02] border border-black/[0.08] rounded-2xl px-3 py-3 text-apple-dark font-semibold focus:outline-none focus:ring-2 focus:ring-apple-teal/20 focus:border-apple-teal focus:bg-white transition-all cursor-pointer"
                >
                  <option value="Low Risk">Low Risk</option>
                  <option value="Medium Risk">Medium Risk</option>
                  <option value="High Risk">High Risk</option>
                </select>
              </div>`;

const newRiskAndLeadSource = `<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-black/50 font-bold mb-1.5 text-[11px] uppercase tracking-widest ml-1">Risk Profile</label>
                  <select
                    value={form.riskProfile || 'Medium Risk'}
                    onChange={(e) => setForm({ ...form, riskProfile: e.target.value as RiskLevel })}
                    className="w-full bg-black/[0.02] border border-black/[0.08] rounded-2xl px-3 py-3 text-apple-dark font-semibold focus:outline-none focus:ring-2 focus:ring-apple-teal/20 focus:border-apple-teal focus:bg-white transition-all cursor-pointer"
                  >
                    <option value="Low Risk">Low Risk</option>
                    <option value="Medium Risk">Medium Risk</option>
                    <option value="High Risk">High Risk</option>
                  </select>
                </div>
                <div>
                  <label className="block text-black/50 font-bold mb-1.5 text-[11px] uppercase tracking-widest ml-1">Lead Source</label>
                  <input
                    type="text"
                    placeholder="e.g. Website, Referral, Event..."
                    value={form.leadSource || ''}
                    onChange={(e) => setForm({ ...form, leadSource: e.target.value })}
                    className="w-full bg-black/[0.02] border border-black/[0.08] rounded-2xl px-4 py-3 text-apple-dark font-medium focus:outline-none focus:ring-2 focus:ring-apple-teal/20 focus:border-apple-teal focus:bg-white transition-all"
                  />
                </div>
              </div>`;

content = content.replace(riskProfileDiv, newRiskAndLeadSource);

fs.writeFileSync('src/components/ProspectingView.tsx', content);
console.log("Patched ProspectingView");
