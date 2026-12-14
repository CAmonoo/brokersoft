const fs = require('fs');
let code = fs.readFileSync('src/components/Header.tsx', 'utf8');

const importTarget = `import {
  Shield,
  Search,
  Users,
  AlertTriangle,
  FileSpreadsheet,
  Clock,
  Plus,
  Settings,
  Menu,
  X,
  Sun,
  Moon,
} from 'lucide-react';`;
const importReplacement = `import {
  Shield,
  Search,
  Users,
  AlertTriangle,
  FileSpreadsheet,
  Clock,
  Plus,
  Settings,
  Menu,
  X,
  Sun,
  Moon,
  LogOut,
} from 'lucide-react';
import { auth } from '../firebase';
import { signOut } from 'firebase/auth';`;

code = code.replace(importTarget, importReplacement);

const actionTarget = `          <div className="h-10 w-10 rounded-full bg-apple-blue flex items-center justify-center text-white font-bold text-xs cursor-pointer shadow-md shadow-apple-blue/20">
            JD
          </div>`;

const actionReplacement = `          <div className="h-10 w-10 rounded-full bg-apple-blue flex items-center justify-center text-white font-bold text-xs cursor-pointer shadow-md shadow-apple-blue/20">
            JD
          </div>
          <button
            onClick={() => signOut(auth)}
            className="p-2 rounded-xl text-black/40 hover:bg-black/[0.04] hover:text-rose-500 transition-colors"
            title="Sign out"
          >
            <LogOut className="w-5 h-5" />
          </button>`;

code = code.replace(actionTarget, actionReplacement);

fs.writeFileSync('src/components/Header.tsx', code);
console.log("Success");
