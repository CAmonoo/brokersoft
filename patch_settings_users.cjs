const fs = require('fs');
let code = fs.readFileSync('src/components/SettingsView.tsx', 'utf8');

const importTarget = `import { DocumentItem, InsuranceCompanySetting, RiskCategorySetting, RiskTypeSetting, UserRole, UserAccount, PermissionKey, CurrencySetting, BranchSetting, Policy } from '../types';`;
const importReplacement = `import { DocumentItem, InsuranceCompanySetting, RiskCategorySetting, RiskTypeSetting, UserRole, UserAccount, PermissionKey, CurrencySetting, BranchSetting, Policy } from '../types';
import { saveToDb, auth } from '../firebase';
import { sendSignInLinkToEmail } from 'firebase/auth';`;

code = code.replace(importTarget, importReplacement);

const saveTarget = `      const newUser: UserAccount = {
        id: \`usr-\${Date.now()}\`,
        name: userForm.name.trim(),
        email: userForm.email.trim(),
        roleId: userForm.roleId,
        roleName: roleName,
        department: userForm.department || 'Brokerage Operations',
        status: userForm.status,
        lastActive: 'Just invited',
        avatarColor: randomColor,
        customPermissions: userForm.customPermissions,
        targetAmount: userForm.targetAmount,
        targetYear: userForm.targetYear,
      };
      setUsers((prev) => [newUser, ...prev]);
      showToast(\`Provisioned User Account & Sent Invitation to \${newUser.email}\`);`;

const saveReplacement = `      const newUser: UserAccount = {
        id: \`usr-\${Date.now()}\`,
        name: userForm.name.trim(),
        email: userForm.email.trim(),
        roleId: userForm.roleId,
        roleName: roleName,
        department: userForm.department || 'Brokerage Operations',
        status: userForm.status,
        lastActive: 'Just invited',
        avatarColor: randomColor,
        customPermissions: userForm.customPermissions,
        targetAmount: userForm.targetAmount,
        targetYear: userForm.targetYear,
      };
      
      try {
        await saveToDb('users', newUser.id, newUser);
        
        // Send email link
        const actionCodeSettings = {
          url: window.location.origin,
          handleCodeInApp: true,
        };
        await sendSignInLinkToEmail(auth, newUser.email, actionCodeSettings);
        showToast(\`Provisioned User Account & Sent Invitation to \${newUser.email}\`);
      } catch(err: any) {
        showToast('Error: ' + err.message);
      }`;

code = code.replace(saveTarget, saveReplacement);

const updateTarget = `    if (userForm.id) {
      setUsers((prev) =>
        prev.map((u) =>
          u.id === userForm.id
            ? {
                ...u,
                name: userForm.name.trim(),
                email: userForm.email.trim(),
                roleId: userForm.roleId,
                roleName: roleName,
                department: userForm.department,
                status: userForm.status,
                customPermissions: userForm.customPermissions,
                targetAmount: userForm.targetAmount,
                targetYear: userForm.targetYear,
              }
            : u
        )
      );
      showToast(\`Updated User: \${userForm.name}\`);
    } else {`;

const updateReplacement = `    if (userForm.id) {
      const updatedUser = {
        ...(users.find(u => u.id === userForm.id) as UserAccount),
        name: userForm.name.trim(),
        email: userForm.email.trim(),
        roleId: userForm.roleId,
        roleName: roleName,
        department: userForm.department,
        status: userForm.status,
        customPermissions: userForm.customPermissions,
        targetAmount: userForm.targetAmount,
        targetYear: userForm.targetYear,
      };
      await saveToDb('users', updatedUser.id, updatedUser);
      showToast(\`Updated User: \${userForm.name}\`);
    } else {`;

code = code.replace(updateTarget, updateReplacement);

const handlerTarget = `  const handleSaveUser = (e: React.FormEvent) => {`;
const handlerReplacement = `  const handleSaveUser = async (e: React.FormEvent) => {`;
code = code.replace(handlerTarget, handlerReplacement);


fs.writeFileSync('src/components/SettingsView.tsx', code);
console.log("Success");
