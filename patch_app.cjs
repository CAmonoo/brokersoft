const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

const importTarget = `import { Sidebar } from './components/Sidebar';`;
const importReplacement = `import { onAuthStateChanged, User } from 'firebase/auth';
import { auth } from './firebase';
import { LoginView } from './components/LoginView';
import { Sidebar } from './components/Sidebar';`;

code = code.replace(importTarget, importReplacement);

const stateTarget = `export default function App() {
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<string>('dashboard');`;

const stateReplacement = `export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<string>('dashboard');`;

code = code.replace(stateTarget, stateReplacement);

const effectTarget = `  useEffect(() => {
    let unsubs: (() => void)[] = [];
    
    const initDb = async () => {`;

const effectReplacement = `  useEffect(() => {
    let unsubs: (() => void)[] = [];
    
    const unsubscribeAuth = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (!currentUser) {
        setLoading(false);
      }
    });
    
    const initDb = async () => {`;

code = code.replace(effectTarget, effectReplacement);

const cleanupTarget = `    return () => {
      unsubs.forEach(unsub => unsub());
    };
  }, []);`;

const cleanupReplacement = `    return () => {
      unsubscribeAuth();
      unsubs.forEach(unsub => unsub());
    };
  }, []);`;

code = code.replace(cleanupTarget, cleanupReplacement);

const initCallTarget = `    initDb();`;
const initCallReplacement = `    if (user) {
      initDb();
    }`;
code = code.replace(initCallTarget, initCallReplacement);


const renderTarget = `  if (loading) {
    return <Preloader />;
  }`;
const renderReplacement = `  if (loading) {
    return <Preloader />;
  }

  if (!user) {
    return <LoginView />;
  }`;

code = code.replace(renderTarget, renderReplacement);

fs.writeFileSync('src/App.tsx', code);
console.log("Success");
