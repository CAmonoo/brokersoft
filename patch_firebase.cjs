const fs = require('fs');
let code = fs.readFileSync('src/firebase.ts', 'utf8');

code = `import { getAuth } from 'firebase/auth';\n` + code;
code = code.replace(
  `const app = initializeApp(firebaseConfig);\nexport const db = getFirestore(app, "ai-studio-brokerguardinsur-c9686444-a0e2-46c4-a1d2-81b3c08ab4bf");`,
  `const app = initializeApp(firebaseConfig);\nexport const db = getFirestore(app, "ai-studio-brokerguardinsur-c9686444-a0e2-46c4-a1d2-81b3c08ab4bf");\nexport const auth = getAuth(app);`
);

fs.writeFileSync('src/firebase.ts', code);
console.log("Success");
