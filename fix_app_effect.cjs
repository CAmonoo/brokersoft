const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

const target = `  useEffect(() => {
    let unsubs: (() => void)[] = [];
    
    const unsubscribeAuth = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (!currentUser) {
        setLoading(false);
      }
    });
    
    const initDb = async () => {
      await seedDatabase();
      
      unsubs.push(onSnapshot(collection(db, 'clients'), (snap) => {
        if (!snap.empty) setClients(snap.docs.map(d => d.data() as Client));
      }));
      
      unsubs.push(onSnapshot(collection(db, 'policies'), (snap) => {
        if (!snap.empty) setPolicies(snap.docs.map(d => d.data() as Policy));
      }));
      
      unsubs.push(onSnapshot(collection(db, 'claims'), (snap) => {
        if (!snap.empty) setClaims(snap.docs.map(d => d.data() as Claim));
      }));
      
      unsubs.push(onSnapshot(collection(db, 'users'), (snap) => {
        if (!snap.empty) setUsers(snap.docs.map(d => d.data() as UserAccount));
      }));

      setLoading(false);
    };
    
    if (user) {
      initDb();
    }

    return () => {
      unsubscribeAuth();
      unsubs.forEach(unsub => unsub());
    };
  }, []);`;

const replacement = `  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (!currentUser) {
        setLoading(false);
      }
    });
    return () => unsubscribeAuth();
  }, []);

  useEffect(() => {
    let unsubs: (() => void)[] = [];
    
    const initDb = async () => {
      await seedDatabase();
      
      unsubs.push(onSnapshot(collection(db, 'clients'), (snap) => {
        if (!snap.empty) setClients(snap.docs.map(d => d.data() as Client));
      }));
      
      unsubs.push(onSnapshot(collection(db, 'policies'), (snap) => {
        if (!snap.empty) setPolicies(snap.docs.map(d => d.data() as Policy));
      }));
      
      unsubs.push(onSnapshot(collection(db, 'claims'), (snap) => {
        if (!snap.empty) setClaims(snap.docs.map(d => d.data() as Claim));
      }));
      
      unsubs.push(onSnapshot(collection(db, 'users'), (snap) => {
        if (!snap.empty) setUsers(snap.docs.map(d => d.data() as UserAccount));
      }));

      setLoading(false);
    };
    
    if (user) {
      initDb();
    }

    return () => {
      unsubs.forEach(unsub => unsub());
    };
  }, [user]);`;

if (code.includes(target)) {
  code = code.replace(target, replacement);
  fs.writeFileSync('src/App.tsx', code);
  console.log("Success");
} else {
  console.log("Not found");
}
