const fs = require('fs');
let code = fs.readFileSync('src/components/SettingsView.tsx', 'utf8');

const importTarget = `import { saveToDb, auth } from '../firebase';`;
const importReplacement = `import { saveToDb, auth, inviteUser } from '../firebase';`;

code = code.replace(importTarget, importReplacement);

const actionTarget = `        // Actually, let's just log that the user was invited.
        console.log("User invited: ", newUser.email);`;
        
const actionReplacement = `        // Invite user via secondary app instance and send password reset
        await inviteUser(newUser.email);
        showToast(\`Provisioned User Account & Sent Invitation to \${newUser.email}\`);`;

code = code.replace(actionTarget, actionReplacement);

fs.writeFileSync('src/components/SettingsView.tsx', code);
console.log("Success");
