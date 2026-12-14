const fs = require('fs');
let code = fs.readFileSync('src/components/SettingsView.tsx', 'utf8');

const target = `  const handleToggleUserStatus = (id: string) => {
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id === id) {
          const nextStatus = u.status === 'Active' ? 'Suspended' : 'Active';
          showToast(\`User \${u.name} status updated to \${nextStatus}\`);
          return { ...u, status: nextStatus };
        }
        return u;
      })
    );
  };`;

const replacement = `  const handleToggleUserStatus = async (id: string) => {
    const userToUpdate = users.find(u => u.id === id);
    if (!userToUpdate) return;
    const nextStatus = userToUpdate.status === 'Active' ? 'Suspended' : 'Active';
    const updatedUser = { ...userToUpdate, status: nextStatus };
    await saveToDb('users', updatedUser.id, updatedUser);
    showToast(\`User \${userToUpdate.name} status updated to \${nextStatus}\`);
  };`;

if (code.includes(target)) {
  code = code.replace(target, replacement);
  fs.writeFileSync('src/components/SettingsView.tsx', code);
  console.log("Success");
} else {
  console.log("Not found");
}
