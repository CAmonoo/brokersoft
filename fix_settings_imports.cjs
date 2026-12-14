const fs = require('fs');
let code = fs.readFileSync('src/components/SettingsView.tsx', 'utf8');

code = `import { saveToDb, auth } from '../firebase';
import { sendSignInLinkToEmail } from 'firebase/auth';
` + code;

fs.writeFileSync('src/components/SettingsView.tsx', code);
console.log("Success");
