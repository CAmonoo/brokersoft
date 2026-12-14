import { initializeApp } from 'firebase/app';
import { getFirestore, collection, writeBatch, doc } from 'firebase/firestore';

const firebaseConfig = {
  projectId: "gen-lang-client-0174611961",
  appId: "1:723619918931:web:a012f95f428fb71f0582a6",
  apiKey: "AIzaSyAyhLtlcB2gZ_b9izJK4g69V1xGsfBGJCE",
  authDomain: "gen-lang-client-0174611961.firebaseapp.com"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app, "ai-studio-brokerguardinsur-c9686444-a0e2-46c4-a1d2-81b3c08ab4bf");

// --- Master Settings Data ---

const BRANCHES = [
  { id: 'b-accra', name: 'Accra Main Branch', code: 'ACC-01', location: 'Accra, Greater Accra', address: 'Plot 14 Independence Avenue, Ridge', manager: 'Kwaku Mensah', phone: '+233 30 211 4400', email: 'accra@brokerguard.com', status: 'Active' },
  { id: 'b-kumasi', name: 'Kumasi Regional Branch', code: 'KMS-02', location: 'Kumasi, Ashanti', address: 'Harper Road, Adum', manager: 'Abena Osei', phone: '+233 32 209 8810', email: 'kumasi@brokerguard.com', status: 'Active' },
  { id: 'b-takoradi', name: 'Takoradi Oil & Maritime Hub', code: 'TKD-03', location: 'Takoradi, Western', address: 'Harbour Commercial Area', manager: 'Kofi Addo', phone: '+233 31 202 3340', email: 'takoradi@brokerguard.com', status: 'Active' },
  { id: 'b-tema', name: 'Tema Logistics & Shipping Branch', code: 'TMA-04', location: 'Tema, Greater Accra', address: 'Community 1 Commercial Centre', manager: 'Efua Mansa', phone: '+233 30 320 5560', email: 'tema@brokerguard.com', status: 'Active' },
  { id: 'b-tamale', name: 'Tamale Northern Branch', code: 'TML-05', location: 'Tamale, Northern', address: 'Bolga Road Commercial District', manager: 'Yaw Donkor', phone: '+233 37 201 9920', email: 'tamale@brokerguard.com', status: 'Active' },
];

const USERS = [
  { id: 'u-1', name: 'Kwaku Mensah', email: 'kwaku.mensah@brokerguard.com', roleId: 'role-admin', roleName: 'Broker Admin', department: 'Executive Management', status: 'Active', lastActive: '2026-08-04T08:30:00Z', avatarColor: '#0b1460', targetAmount: 5000000, targetYear: '2026' },
  { id: 'u-2', name: 'Abena Osei', email: 'abena.osei@brokerguard.com', roleId: 'role-underwriter', roleName: 'Senior Underwriter', department: 'Corporate Underwriting', status: 'Active', lastActive: '2026-08-04T07:45:00Z', avatarColor: '#059669', targetAmount: 3500000, targetYear: '2026' },
  { id: 'u-3', name: 'Kofi Addo', email: 'kofi.addo@brokerguard.com', roleId: 'role-executive', roleName: 'Account Executive', department: 'Commercial Sales', status: 'Active', lastActive: '2026-08-03T16:20:00Z', avatarColor: '#2563eb', targetAmount: 2800000, targetYear: '2026' },
  { id: 'u-4', name: 'Ama Serwaa', email: 'ama.serwaa@brokerguard.com', roleId: 'role-executive', roleName: 'Account Executive', department: 'Retail & HNW Portfolios', status: 'Active', lastActive: '2026-08-04T08:10:00Z', avatarColor: '#d97706', targetAmount: 2000000, targetYear: '2026' },
  { id: 'u-5', name: 'Yaw Donkor', email: 'yaw.donkor@brokerguard.com', roleId: 'role-claims', roleName: 'Claims Specialist', department: 'Claims Operations', status: 'Active', lastActive: '2026-08-04T06:50:00Z', avatarColor: '#dc2626', targetAmount: 1500000, targetYear: '2026' },
  { id: 'u-6', name: 'Efua Mansa', email: 'efua.mansa@brokerguard.com', roleId: 'role-underwriter', roleName: 'Senior Underwriter', department: 'Marine & Special Risks', status: 'Active', lastActive: '2026-08-03T18:15:00Z', avatarColor: '#7c3aed', targetAmount: 4000000, targetYear: '2026' },
];

const INSURANCE_COMPANIES = [
  { id: 'ic-1', name: 'Enterprise Insurance Ghana', code: 'EIG', rating: 'A+ Excellent', contactEmail: 'underwriting@enterprise.com.gh', phone: '+233 30 266 6847', portalUrl: 'https://portal.enterpriseinsurance.com.gh', status: 'Active' },
  { id: 'ic-2', name: 'Star Assurance Company Ltd', code: 'SAC', rating: 'A (Prime)', contactEmail: 'claims@starassurance.com', phone: '+233 30 224 0632', portalUrl: 'https://portal.starassurance.com', status: 'Active' },
  { id: 'ic-3', name: 'SIC Insurance PLC', code: 'SIC', rating: 'AA- Superior', contactEmail: 'corporate@sic.com.gh', phone: '+233 30 278 0841', portalUrl: 'https://portal.sic.com.gh', status: 'Active' },
  { id: 'ic-4', name: 'Hollard Insurance Ghana', code: 'HIG', rating: 'A+ (Global)', contactEmail: 'brokers@hollard.com.gh', phone: '+233 30 222 0084', portalUrl: 'https://portal.hollard.com.gh', status: 'Active' },
  { id: 'ic-5', name: 'Vanguard Assurance Co Ltd', code: 'VAC', rating: 'A- Strong', contactEmail: 'info@vanguardassurance.com', phone: '+233 30 222 6261', portalUrl: 'https://portal.vanguardassurance.com', status: 'Active' },
  { id: 'ic-6', name: 'Glico General Insurance', code: 'GGI', rating: 'A- Solid', contactEmail: 'underwriting@glicogroup.com', phone: '+233 30 222 1823', portalUrl: 'https://portal.glico.com.gh', status: 'Active' },
  { id: 'ic-7', name: 'Imperial General Assurance', code: 'IGA', rating: 'B++ Stable', contactEmail: 'policy@imperialgeneral.com', phone: '+233 30 225 1199', portalUrl: 'https://portal.imperialgeneral.com', status: 'Active' },
];

const RISK_CATEGORIES = [
  { id: 'rc-1', name: 'Property & Fire', code: 'PFR', description: 'Commercial buildings, industrial property, plants and stocks coverage', status: 'Active' },
  { id: 'rc-2', name: 'Motor & Fleet', code: 'MTR', description: 'Commercial vehicles, haulage trucks, delivery fleets, private motor', status: 'Active' },
  { id: 'rc-3', name: 'Marine & Cargo', code: 'MAR', description: 'Sea freight, air freight, ocean vessel hulls, ocean transit & port cargo', status: 'Active' },
  { id: 'rc-4', name: 'General Liability', code: 'LBL', description: 'Public liability, products liability, employer liability, environmental', status: 'Active' },
  { id: 'rc-5', name: 'Financial & Cyber', code: 'FIN', description: 'Directors & Officers (D&O), Professional Indemnity, Cyber extortion', status: 'Active' },
  { id: 'rc-6', name: 'Engineering & Construction', code: 'ENG', description: 'Contractors All Risk (CAR), Erection All Risk, Plant Breakdown', status: 'Active' },
  { id: 'rc-7', name: 'Group Life & Benefits', code: 'GLB', description: 'Group personal accident, employee medical, keyman life insurance', status: 'Active' },
];

const RISK_TYPES = [
  { id: 'rt-1', name: 'Fire & Allied Perils', category: 'Property & Fire', description: 'Protection against fire, explosion, storm, flood, and earthquake damage.', standardDeductible: 'GH₵ 5,000', status: 'Active', brokeragePercentage: 15 },
  { id: 'rt-2', name: 'Commercial General Liability', category: 'General Liability', description: 'Third-party bodily injury, property damage, and legal defense costs.', standardDeductible: 'GH₵ 2,500', status: 'Active', brokeragePercentage: 12.5 },
  { id: 'rt-3', name: 'Commercial Fleet Policy', category: 'Motor & Fleet', description: 'Comprehensive coverage for corporate haulage, logistics, and staff vehicles.', standardDeductible: 'GH₵ 1,500 per vehicle', status: 'Active', brokeragePercentage: 10 },
  { id: 'rt-4', name: 'Cyber Risk & Ransomware', category: 'Financial & Cyber', description: 'Data breach response, ransomware payment, extortion, business interruption.', standardDeductible: '$10,000', status: 'Active', brokeragePercentage: 20 },
  { id: 'rt-5', name: 'Marine Open Cover & Cargo', category: 'Marine & Cargo', description: 'All-risk transit coverage for imported raw materials and exported goods.', standardDeductible: 'GH₵ 10,000', status: 'Active', brokeragePercentage: 15 },
  { id: 'rt-6', name: 'Contractors All Risk (CAR)', category: 'Engineering & Construction', description: 'Civil engineering, building construction, equipment damage and third party claims.', standardDeductible: 'GH₵ 25,000', status: 'Active', brokeragePercentage: 12.5 },
  { id: 'rt-7', name: 'Directors & Officers (D&O)', category: 'Financial & Cyber', description: 'Liability coverage for board directors and executive management decisions.', standardDeductible: '$25,000', status: 'Active', brokeragePercentage: 17.5 },
  { id: 'rt-8', name: 'Professional Indemnity (E&O)', category: 'Financial & Cyber', description: 'Errors and omissions insurance for legal, accounting, engineering, and medical consultants.', standardDeductible: 'GH₵ 5,000', status: 'Active', brokeragePercentage: 15 },
  { id: 'rt-9', name: 'Private Motor Comprehensive', category: 'Motor & Fleet', description: 'Comprehensive motor insurance for private individual vehicles.', standardDeductible: 'GH₵ 500', status: 'Active', brokeragePercentage: 10 },
  { id: 'rt-10', name: 'Group Personal Accident', category: 'Group Life & Benefits', description: '24/7 global accidental death, permanent disability, and emergency medical expense coverage for staff.', standardDeductible: 'GH₵ 0', status: 'Active', brokeragePercentage: 12.5 },
];

const CURRENCIES = [
  { id: 'cur-1', code: 'GHS', name: 'Ghana Cedi', symbol: 'GH₵', exchangeRateToBase: 1.0, isBaseCurrency: true, status: 'Active', lastUpdated: '2026-08-04' },
  { id: 'cur-2', code: 'USD', name: 'US Dollar', symbol: '$', exchangeRateToBase: 15.2, isBaseCurrency: false, status: 'Active', lastUpdated: '2026-08-04' },
  { id: 'cur-3', code: 'EUR', name: 'Euro', symbol: '€', exchangeRateToBase: 16.5, isBaseCurrency: false, status: 'Active', lastUpdated: '2026-08-04' },
  { id: 'cur-4', code: 'GBP', name: 'British Pound', symbol: '£', exchangeRateToBase: 19.3, isBaseCurrency: false, status: 'Active', lastUpdated: '2026-08-04' },
];

// --- Generator Helper Arrays ---

const CORPORATE_INDUSTRIES = [
  'Telecommunications & Tech', 'Banking & Financial Services', 'Oil & Gas Exploration',
  'Mining & Minerals Extraction', 'Maritime & Freight Logistics', 'Pharmaceuticals & Healthcare',
  'Construction & Infrastructure', 'Agro-Processing & Food Export', 'FMCG & Wholesale Distribution',
  'Hospitality & Luxury Hotels', 'Real Estate Development', 'Power & Renewable Energy',
  'Manufacturing & Heavy Metals', 'Aviation & Ground Handling', 'Education & Universities'
];

const CORPORATE_NAMES = [
  'GoldFields Resources Ghana Ltd', 'MTN Network Infrastructure Corp', 'Kasapreko Distilleries Ltd',
  'Tropenbos Forestry & Timber PLC', 'TotalEnergies Marketing Ghana', 'Kofi Processed Cocoa Exporters',
  'FanMilk West Africa Enterprise', 'Guinness Ghana Breweries PLC', 'Tullow Oil Operations Hub',
  'Kosmos Energy Offshore Corp', 'Puma Energy Distribution', 'Standard Chartered Bank Ghana',
  'Ecobank Transnational Corp', 'GDM Building Contractors Ltd', 'Engineers & Planners Mining Ltd',
  'Consolidated Shipping Agencies', 'Bolloré Transport & Logistics', 'Intermodal Freight Solutions',
  'Ghana Rubber Estates Ltd', 'Benso Oil Palm Plantation PLC', 'Cocoa Processing Co Ltd',
  'PolyTank Polymer Ghana', 'Dentraco Agro-Chemicals', 'Melcom Superstores Group',
  'Palace Supermall Enterprises', 'Kempinski Hotel Gold Coast City', 'Labadi Beach Resort Complex',
  'Airport Hills Realty Development', 'Trasacco Valley Estate Management', 'Zoomlion Waste Management Corp',
  'Jospong Group of Companies', 'Movenpick Ambassador Hotel', 'Nyaho Medical Centre Ltd',
  'Lister Hospital & Fertility Centre', 'M&G Pharmaceuticals Ghana', 'Ernest Chemists Distribution',
  'Tobbinco Pharmaceuticals Ltd', 'Unilever Ghana Manufacturing', 'Pioneer Food Cannery Tema',
  'Volta Aluminum Company (VALCO)', 'Cenpower Generation Terminal', 'Sunon Asogli Power Ghana',
  'Early Power Logistics Terminal', 'Ghana Grid Company (GRIDCo)', 'Electricity Company of Ghana (ECG)',
  'Ghana National Petroleum Corp (GNPC)', 'Bulk Oil Storage & Transportation (BOST)', 'Ghana Airports Company Ltd',
  'Ghana Ports and Harbours Authority (GPHA)', 'Goil Petroleum PLC', 'Star Oil Company Ghana',
  'Allyne Logistics Ghana', 'Strategic Security Systems International', 'Enterprise Computing Ltd',
  'Hubtel Payment Technologies', 'mPharma Health Solutions', 'Swoove Freight Technologies',
  'Esoko Communications Ghana', 'Farmerline Agritech Corp', 'Pegasus Aviation Services',
  'Africa World Airlines (AWA)', 'PassionAir Regional Aviation', 'Rigworld Offshore Oil Services',
  'Seaweld Engineering Offshore', 'Orsam Energies Fabrication', 'Process & Plant Automation Ltd',
  'Stellar Logistics Takoradi', 'B5 Plus Heavy Steel Manufacturing', 'Insaful Cement & Clinker Mills',
  'Cimaf Cement Ghana Ltd', 'Gacome Building Supplies', 'Constructpro Solutions Ltd',
  'Regimanuel Gray Real Estate', 'Laurus Development Partners', 'Imperial Homes Ghana Ltd',
  'Goldkey Properties Cantonments', 'Rendeavour Appolonia City', 'Devtraco Courts Community',
  'Clifton Homes Airport Residential', 'Pharma Nova Manufacturing', 'Danad Pharmaceuticals Ltd',
  'Kinapharma Healthcare Group', 'KAMA Industries Ltd', 'Coral Paints Ghana Enterprise',
  'Azar Chemical Industries', 'Supercare Hygiene & Janitorial', 'Apex Advertising & Media',
  'Vanguard Corporate Security', 'G4S Security Services Ghana', 'Intercon Security Systems',
  'Bayport Financial Services', 'Izwe Savings & Loans', 'Fidelity Bank Ghana', 'CalBank PLC',
  'Republic Bank Ghana', 'Zenith Bank Ghana Ltd', 'First National Bank Ghana', 'United Bank for Africa (UBA)',
  'Access Bank Ghana PLC', 'Prudential Bank Ltd', 'Ghana International Bank', 'ARB Apex Bank Ghana',
  'Enterprise Life Assurance', 'Old Mutual Ghana Group', 'Metropolitan Insurance Corp', 'Activa International Insurance',
  'Sanlam General Insurance', 'Serene Insurance Company', 'Allianz Insurance Ghana', 'Sunu Assurances Ghana',
  'Nsia Insurance Ghana', 'Donewell Insurance Company', 'Saham Insurance Ghana', 'Unique Insurance Company',
  'Bedrock Insurance Ghana', 'Basecamp Software Technologies', 'Spearhead Logistics Freight', 'Trans-Atlantic Shipping Agencies',
  'Golden Ocean Fisheries Tema', 'Pioneer Seafoods Exporters', 'Afko Fisheries Corp', 'Cosmo Seafoods Ghana',
  'West Africa Mills Company (WAMCO)', 'Olam Food Ingredients Ghana', 'Ecom Agroindustrial Ghana', 'Touton Cocoa Ghana Ltd',
  'Barry Callebaut Ghana', 'Cargill Ghana Processing', 'Wilmar Africa Ltd (Frytol)', 'Avnash Industries Ghana',
  'Fortune Rice Mills Tema', 'Dufry Duty Free Shops Ghana', 'Game Discount World Accra', 'Shoprite Ghana Supermarkets',
  'Palace Hypermarket Spintex', 'City Dia Retail Stores', 'Marina Mall Enterprises', 'A&C Mall East Legon',
  'West Hills Mall Complex', 'Kumasi City Mall Hub', 'Takoradi Mall Centre', 'Cape Coast Shopping Centre',
  'Ho Central Mall', 'Tamale City Plaza', 'Sunyani Commercial Arcade', 'Wa Regional Trading Hub',
  'Bolgatanga Transit Terminal', 'Koforidua Plaza Facilities', 'Tema Oil Refinery (TOR)', 'Atuabo Gas Processing Plant',
  'Eni Ghana Exploration', 'Springfield Exploration & Production', 'Eni Offshore Cape Three Points', 'TechnipFMC Ghana Oil Services',
  'Subsea 7 Deepwater Ghana', 'MODEC Offshore Production', 'Yinson Production West Africa', 'Baker Hughes Oilfield Operations',
  'Halliburton Ghana Energy', 'Schlumberger Offshore Services', 'Weatherford Energy Services', 'SGS Ghana Testing & Inspection',
  'Bureau Veritas Ghana', 'Intertek Testing Services', 'Société Générale de Surveillance', 'Supermarine Shipping Tema',
  'Meridian Port Services (MPS Tema)', 'Apex Freight Terminal Tema', 'Container Terminals Ghana', 'DHL Supply Chain Ghana',
  'FedEx Express Delivery Ghana', 'Aramex Courier Services', 'Courier Alliance Ghana', 'Speedline Logistics Hub',
  'Express Freight Network', 'Global Cargo Logistics', 'Pacific Shipping Lines', 'Oceanic Freight Express',
  'Atlantic Container Line Ghana', 'Blue Water Shipping Ghana', 'DSV Air & Sea Logistics', 'Kuehne + Nagel Ghana',
  'Panalpina World Transport', 'CEVA Logistics Ghana', 'DB Schenker Ghana', 'Geodis Freight Forwarding'
];

const INDIVIDUAL_NAMES = [
  'Dr. Emmanuel Kofi Gyasi', 'Eng. Benjamin Addo-Yobo', 'Mrs. Beatrice Akua Appiah', 'Hon. Samuel Kweku Baah',
  'Rev. Isaac Osei-Tutu', 'Prof. Theresa Mensah-Bonsu', 'Justice Patrick K. Darko', 'Dr. Linda Serwaa Boakye',
  'Mr. Charles Yaw Ahinful', 'Ms. Patricia Naa Sackey', 'Mr. Dennis Kwabena Amoah', 'Dr. Evelyn Afua Boateng',
  'Captain Richard K. Asare', 'Mrs. Victoria Ama Badu', 'Mr. Gerald Kwaku Ofori', 'Ms. Jacqueline Efua Turkson',
  'Dr. Michael Kwame Frimpong', 'Eng. Sarah Akosua Antwi', 'Mr. Robert Kofi Mensah', 'Mrs. Abigail Naa Lamptey',
  'Mr. Kenneth Yaw Owusu', 'Ms. Deborah Abena Sarpong', 'Dr. Francis Kwadwo Agyeman', 'Mrs. Hannah Akua Donkor',
  'Mr. Stephen Kweku Quaye', 'Ms. Christine Naa Adjei', 'Dr. Albert Kofi Koomson', 'Mrs. Florence Ama Hagan',
  'Mr. Joseph Kwabena Blankson', 'Ms. Jennifer Efua Coleman', 'Dr. David Yaw Opoku', 'Mrs. Mary Akosua Tachie',
  'Mr. Andrew Kweku Mensah', 'Ms. Elizabeth Naa Tagoe', 'Dr. Peter Kwame Addai', 'Mrs. Grace Akua Nyarko',
  'Mr. Frank Kwadwo Baffoe', 'Ms. Rebecca Abena Kufuor', 'Dr. George Yaw Poku', 'Mrs. Joyce Akosua Prempeh',
  'Mr. Eric Kweku Twum', 'Ms. Angela Naa Nortey', 'Dr. Simon Kofi Ankrah', 'Mrs. Sandra Ama Bentil',
  'Mr. Martin Kwabena Arthur', 'Ms. Cynthia Efua Dadzie', 'Dr. Thomas Yaw Sarfo', 'Mrs. Rita Akosua Amponsa',
  'Mr. Alexander Kweku Fordjour', 'Ms. Anita Naa Bruce', 'Dr. Henry Kwame Appenteng', 'Mrs. Rose Akua Gyamfi',
  'Mr. Lawrence Kwadwo Asante', 'Ms. Diana Abena Essel', 'Dr. Philip Yaw Boadi', 'Mrs. Gloria Akosua Ampofo',
  'Mr. Victor Kweku Agyare', 'Ms. Janet Naa Vanderpuye', 'Dr. Edward Kofi Kwarteng', 'Mrs. Irene Ama Offei',
  'Mr. Paul Kwabena Danquah', 'Ms. Barbara Efua Pratt', 'Dr. Samuel Yaw Ntim', 'Mrs. Clara Akosua Bio',
  'Mr. Raymond Kweku Yeboah', 'Ms. Martha Naa Quarshie', 'Dr. Daniel Kwame Okyere', 'Mrs. Alice Akua Cobbina',
  'Mr. Matthew Kwadwo Senkyire', 'Ms. Audrey Abena Annan', 'Dr. Vincent Yaw Bediako', 'Mrs. Sylvia Akosua Botchwey',
  'Mr. Bernard Kweku Wood', 'Ms. Irene Naa Hansen', 'Dr. Francis Kofi Tetteh', 'Mrs. Lydia Ama Hammond',
  'Mr. Anthony Kwabena Agbo', 'Ms. Evelyn Efua Hayford', 'Dr. James Yaw Quartey', 'Mrs. Monica Akosua Mills',
  'Mr. Christopher Kweku Lartey', 'Ms. Caroline Naa Aryee', 'Dr. Frederick Kwame Clottey', 'Mrs. Helen Akua Allotey',
  'Mr. Dominic Kwadwo Lamptey', 'Ms. Veronica Abena Mensah', 'Dr. Richard Yaw Addo', 'Mrs. Theresa Akosua Osei',
  'Mr. William Kweku Frimpong', 'Ms. Gladys Naa Ocquaye', 'Dr. Nicholas Kofi Baidoo', 'Mrs. Charlotte Ama Essien',
  'Mr. Douglas Kwabena Ackah', 'Ms. Judith Efua Sey', 'Dr. Lawrence Yaw Graham', 'Mrs. Brenda Akosua Cann',
  'Mr. Stanley Kweku Mills', 'Ms. Pamela Naa Abbey', 'Dr. Raymond Kwame Ocran', 'Mrs. Doris Akua Odoom'
];

const GHANA_LOCATIONS = [
  { city: 'Accra', region: 'Greater Accra', address: 'Airport Residential Area, Airport Bypass' },
  { city: 'Accra', region: 'Greater Accra', address: 'Cantonments, 4th Circular Road' },
  { city: 'Accra', region: 'Greater Accra', address: 'East Legon, Boundary Road' },
  { city: 'Accra', region: 'Greater Accra', address: 'Ridge Commercial District, Independence Avenue' },
  { city: 'Accra', region: 'Greater Accra', address: 'Spintex Road, Industrial Zone' },
  { city: 'Accra', region: 'Greater Accra', address: 'Osu, Oxford Street' },
  { city: 'Accra', region: 'Greater Accra', address: 'Roman Ridge, Extension Link' },
  { city: 'Tema', region: 'Greater Accra', address: 'Heavy Industrial Area, Harbour Road' },
  { city: 'Tema', region: 'Greater Accra', address: 'Community 1 Commercial Centre' },
  { city: 'Kumasi', region: 'Ashanti', address: 'Adum Business District, Harper Road' },
  { city: 'Kumasi', region: 'Ashanti', address: 'Ahodwo Roundabout Area' },
  { city: 'Kumasi', region: 'Ashanti', address: 'Nhyiaeso Residential Area' },
  { city: 'Takoradi', region: 'Western', address: 'Harbour Commercial Area, Liberation Road' },
  { city: 'Takoradi', region: 'Western', address: 'Effia Nkwanta Commercial Zone' },
  { city: 'Tamale', region: 'Northern', address: 'Bolgatanga Highway Commercial District' },
  { city: 'Koforidua', region: 'Eastern', address: 'Central Business Area, Market Circle' },
  { city: 'Cape Coast', region: 'Central', address: 'Commercial Street, Kingsway' }
];

// --- Main Seed Execution Function ---

async function runPopulate() {
  console.log("Starting 300 Clients Data Population...");

  // 1. Seed Master Settings First
  console.log("Seeding Master Settings (Branches, Users, Insurance Companies, Risk Categories/Types, Currencies)...");
  
  const settingsBatch = writeBatch(db);
  BRANCHES.forEach(b => settingsBatch.set(doc(db, 'branches', b.id), b, { merge: true }));
  USERS.forEach(u => settingsBatch.set(doc(db, 'users', u.id), u, { merge: true }));
  INSURANCE_COMPANIES.forEach(ic => settingsBatch.set(doc(db, 'insurance_companies', ic.id), ic, { merge: true }));
  RISK_CATEGORIES.forEach(rc => settingsBatch.set(doc(db, 'risk_categories', rc.id), rc, { merge: true }));
  RISK_TYPES.forEach(rt => settingsBatch.set(doc(db, 'risk_types', rt.id), rt, { merge: true }));
  CURRENCIES.forEach(c => settingsBatch.set(doc(db, 'currencies', c.id), c, { merge: true }));
  await settingsBatch.commit();
  console.log("Settings successfully written to Firestore.");

  // 2. Generate ~300 Clients with realistic distribution
  // Total Target: 300 Clients
  // - Corporate: ~200 (66%)
  // - Individual: ~100 (34%)
  // - Active Clients (Paid / Active policies): 185
  // - Onboarding / Pending Review Clients: 45
  // - Prospecting Pipeline Clients: 70
  
  console.log("Generating 300 Client records...");

  const clientsList: any[] = [];
  const policiesList: any[] = [];
  const prospectsList: any[] = [];
  const claimsList: any[] = [];

  let clientCounter = 1;

  for (let i = 0; i < 300; i++) {
    const isCorporate = i < 200; // First 200 Corporate, remaining 100 Individual
    const clientId = `c-${1000 + clientCounter}`;
    const ein = isCorporate ? `98-${Math.floor(1000000 + Math.random() * 9000000)}` : `GHA-${Math.floor(10000000 + Math.random() * 90000000)}-${i % 9}`;
    
    let companyName = '';
    let primaryContact = '';
    let industry = '';

    if (isCorporate) {
      companyName = CORPORATE_NAMES[i % CORPORATE_NAMES.length];
      // Append number if duplicate name cycle
      if (i >= CORPORATE_NAMES.length) {
        companyName = `${companyName} (${Math.floor(i / CORPORATE_NAMES.length) + 1})`;
      }
      primaryContact = INDIVIDUAL_NAMES[i % INDIVIDUAL_NAMES.length];
      industry = CORPORATE_INDUSTRIES[i % CORPORATE_INDUSTRIES.length];
    } else {
      const indName = INDIVIDUAL_NAMES[(i - 200) % INDIVIDUAL_NAMES.length];
      companyName = indName;
      primaryContact = indName;
      industry = 'Individual / High Net Worth Personal Lines';
    }

    const loc = GHANA_LOCATIONS[i % GHANA_LOCATIONS.length];
    const officer = USERS[i % USERS.length];
    const branch = BRANCHES[i % BRANCHES.length];

    // Status distribution:
    // 0..184 -> Active (Has Active/Paid Policies)
    // 185..229 -> Onboarding / Pending Review
    // 230..299 -> Prospecting (In Sales Pipeline)
    let status: 'Active' | 'Onboarding' | 'Pending Review' | 'Inactive' = 'Active';
    let isProspecting = false;

    if (i >= 230) {
      status = 'Onboarding';
      isProspecting = true;
    } else if (i >= 185) {
      status = i % 2 === 0 ? 'Onboarding' : 'Pending Review';
    } else {
      status = 'Active';
    }

    const riskLevels: ('Low Risk' | 'Medium Risk' | 'High Risk')[] = ['Low Risk', 'Medium Risk', 'High Risk'];
    const riskProfile = riskLevels[i % 3];
    const channels: ('Email' | 'SMS' | 'Phone' | 'Both')[] = ['Email', 'SMS', 'Phone', 'Both'];
    const preferredChannel = channels[i % 4];

    // Dates between Jan 2024 and Aug 2026
    const createdYear = 2024 + (i % 3);
    const createdMonth = String((i % 12) + 1).padStart(2, '0');
    const createdDay = String((i % 28) + 1).padStart(2, '0');
    const createdAt = `${createdYear}-${createdMonth}-${createdDay}`;

    const annualRevenue = isCorporate ? Math.floor(500000 + Math.random() * 25000000) : Math.floor(80000 + Math.random() * 500000);
    const employeeCount = isCorporate ? Math.floor(15 + Math.random() * 450) : 1;

    const emailDomain = isCorporate ? companyName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 15) + '.com' : 'gmail.com';
    const email = `${primaryContact.toLowerCase().replace(/[^a-z]/g, '.').slice(0, 15)}@${emailDomain}`;
    const phone = `+233 ${24 + (i % 5)} ${Math.floor(100 + Math.random() * 899)} ${Math.floor(1000 + Math.random() * 8999)}`;

    const clientDoc = {
      id: clientId,
      name: companyName,
      companyName: companyName,
      clientType: isCorporate ? 'Corporate' : 'Individual',
      industry: industry,
      ein: ein,
      email: email,
      phone: phone,
      address: loc.address,
      location: `${loc.city}, ${loc.region}`,
      relationshipOfficerId: officer.id,
      status: status,
      riskProfile: riskProfile,
      preferredChannel: preferredChannel,
      onboardingStep: isProspecting ? Math.floor(1 + Math.random() * 3) : 5,
      createdAt: createdAt,
      primaryContact: primaryContact,
      annualRevenue: annualRevenue,
      employeeCount: employeeCount,
      notes: `${isCorporate ? 'Corporate underwriting account.' : 'Individual personal portfolio.'} Assigned officer: ${officer.name}.`,
    };

    clientsList.push(clientDoc);

    // 3. Generate Policies for Active & Onboarding clients
    if (!isProspecting) {
      // 1 to 3 policies per active client
      const numPolicies = (i % 3) + 1;
      for (let pIdx = 0; pIdx < numPolicies; pIdx++) {
        const policyId = `pol-${10000 + (clientCounter * 10) + pIdx}`;
        const riskTypeObj = RISK_TYPES[(i + pIdx) % RISK_TYPES.length];
        const companyObj = INSURANCE_COMPANIES[(i + pIdx) % INSURANCE_COMPANIES.length];

        // Payment status distribution:
        // ~65% Paid, ~20% Part Payment, ~15% Outstanding
        let paymentStatus: 'Paid' | 'Outstanding' | 'Part Payment' = 'Paid';
        if ((i + pIdx) % 5 === 0) paymentStatus = 'Part Payment';
        else if ((i + pIdx) % 7 === 0) paymentStatus = 'Outstanding';

        const annualPremium = isCorporate ? Math.floor(15000 + Math.random() * 180000) : Math.floor(2500 + Math.random() * 12000);
        let paidAmount = annualPremium;
        if (paymentStatus === 'Part Payment') paidAmount = Math.round(annualPremium * 0.5);
        if (paymentStatus === 'Outstanding') paidAmount = 0;

        // Policy Dates
        const startYear = 2025 + (pIdx % 2);
        const startMonth = String(((i + pIdx) % 12) + 1).padStart(2, '0');
        const startDay = String(((i + pIdx) % 28) + 1).padStart(2, '0');
        const effectiveDate = `${startYear}-${startMonth}-${startDay}`;
        const expirationDate = `${startYear + 1}-${startMonth}-${startDay}`;

        // Days remaining check
        const expDateObj = new Date(expirationDate);
        const todayObj = new Date('2026-08-04');
        const diffDays = Math.ceil((expDateObj.getTime() - todayObj.getTime()) / (1000 * 3600 * 24));

        let polStatus: 'Active' | 'Expiring Soon' | 'In Renewal' | 'Expired' = 'Active';
        if (diffDays < 0) polStatus = 'Expired';
        else if (diffDays <= 30) polStatus = 'Expiring Soon';
        else if (diffDays <= 60) polStatus = 'In Renewal';

        const coverageCaps = ['GH₵ 1,000,000', 'GH₵ 5,000,000', 'GH₵ 15,000,000', 'GH₵ 50,000,000', 'GH₵ 100,000,000'];
        const deductibles = ['GH₵ 1,000', 'GH₵ 2,500', 'GH₵ 5,000', 'GH₵ 10,000', 'GH₵ 25,000'];

        const policyDoc = {
          id: policyId,
          clientId: clientId,
          clientName: companyName,
          policyNumber: `BG-${companyObj.code}-${2025 + pIdx}-${Math.floor(1000 + Math.random() * 9000)}`,
          riskType: riskTypeObj.name,
          insuranceCompany: companyObj.name,
          effectiveDate: effectiveDate,
          expirationDate: expirationDate,
          annualPremium: annualPremium,
          coverageLimit: coverageCaps[(i + pIdx) % coverageCaps.length],
          deductible: deductibles[(i + pIdx) % deductibles.length],
          status: polStatus,
          paymentStatus: paymentStatus,
          autoRenewal: pIdx % 2 === 0,
          documentIds: [`doc-${policyId}-cert`],
          daysRemaining: diffDays,
          inceptionDate: effectiveDate,
          currency: 'GHS',
          businessType: pIdx === 0 ? 'Renewal' : 'New',
          exchangeRate: 1.0,
          nicCharges: Math.round(annualPremium * 0.01),
          nicPercentage: 1.0,
          brokeragePercentage: riskTypeObj.brokeragePercentage || 12.5,
          paidAmount: paidAmount,
          brokeragePaidByCompany: paymentStatus === 'Paid',
          brokeragePaidAmount: paymentStatus === 'Paid' ? Math.round(annualPremium * ((riskTypeObj.brokeragePercentage || 12.5) / 100)) : 0,
          riskDescription: `Comprehensive ${riskTypeObj.name} underwriting placement with ${companyObj.name}.`,
          relationshipOfficer: officer.name,
          relationshipOfficerId: officer.id,
          branchId: branch.id,
          branchName: branch.name,
        };

        policiesList.push(policyDoc);

        // Generate a claim for some policies (~10% of policies)
        if ((i + pIdx) % 9 === 0) {
          const claimId = `clm-${5000 + claimsList.length + 1}`;
          const claimStatuses: ('Under Review' | 'Approved' | 'Paid' | 'Repudiated' | 'Outstanding')[] = [
            'Under Review', 'Approved', 'Paid', 'Outstanding', 'Repudiated'
          ];
          const clmStatus = claimStatuses[claimsList.length % claimStatuses.length];
          const claimedAmount = Math.floor(5000 + Math.random() * 120000);
          const approvedAmount = clmStatus === 'Approved' || clmStatus === 'Paid' ? Math.round(claimedAmount * 0.9) : 0;

          const claimDoc = {
            id: claimId,
            claimNumber: `CLM-${2026}-${Math.floor(1000 + Math.random() * 9000)}`,
            policyId: policyId,
            policyNumber: policyDoc.policyNumber,
            clientId: clientId,
            clientName: companyName,
            incidentDate: '2026-06-15',
            filedDate: '2026-06-20',
            claimedAmount: claimedAmount,
            approvedAmount: approvedAmount,
            status: clmStatus,
            title: `${riskTypeObj.name} Incident Claim`,
            description: `Loss report submitted for unexpected ${riskTypeObj.name.toLowerCase()} event at ${loc.city}.`,
            lossLocation: `${loc.address}, ${loc.city}`,
            adjusterName: officer.name,
            adjusterNotes: `Preliminary survey conducted by ${officer.name}. Documentation reviewed.`,
            documents: [`doc-${claimId}-evidence`],
            riskType: riskTypeObj.name,
          };

          claimsList.push(claimDoc);
        }
      }
    }

    // 4. Generate Prospects for Prospecting clients + additional sales leads
    if (isProspecting || i % 4 === 0) {
      const prospectId = `prsp-${7000 + prospectsList.length + 1}`;
      const stages: ('Prospecting' | 'Qualification' | 'Proposal' | 'Negotiation' | 'Closed Won' | 'Closed Lost')[] = [
        'Prospecting', 'Qualification', 'Proposal', 'Negotiation', 'Closed Won', 'Closed Lost'
      ];
      const stage = isProspecting ? stages[prospectsList.length % 4] : stages[prospectsList.length % 6];
      const estimatedPremium = isCorporate ? Math.floor(25000 + Math.random() * 250000) : Math.floor(3000 + Math.random() * 15000);

      const prospectDoc = {
        id: prospectId,
        companyName: companyName,
        contactName: primaryContact,
        email: email,
        phone: phone,
        clientType: isCorporate ? 'Corporate' : 'Individual',
        leadSource: (i % 2 === 0) ? 'Direct Brokerage Referral' : 'Industry Conference & Marketing',
        industry: industry,
        ein: ein,
        address: loc.address,
        location: `${loc.city}, ${loc.region}`,
        riskProfile: riskProfile,
        preferredChannel: preferredChannel,
        lineOfBusiness: RISK_TYPES[i % RISK_TYPES.length].name,
        estimatedPremium: estimatedPremium,
        probability: stage === 'Proposal' ? 70 : stage === 'Negotiation' ? 85 : stage === 'Closed Won' ? 100 : 35,
        stage: stage,
        expectedCloseDate: '2026-09-30',
        assignedOfficer: officer.name,
        notes: `Prospecting engagement managed by ${officer.name}. Underwriting proposal prepared.`,
        lastContactDate: '2026-08-01',
      };

      prospectsList.push(prospectDoc);
    }

    clientCounter++;
  }

  console.log(`Generated Summary:
  - Clients: ${clientsList.length}
  - Policies: ${policiesList.length}
  - Prospects: ${prospectsList.length}
  - Claims: ${claimsList.length}
  `);

  // Write to Firestore in batches of 400 (Firestore max batch size is 500)
  const batchWriteDocs = async (collectionName: string, items: any[]) => {
    console.log(`Writing ${items.length} items to collection '${collectionName}'...`);
    const BATCH_SIZE = 400;
    for (let b = 0; b < items.length; b += BATCH_SIZE) {
      const chunk = items.slice(b, b + BATCH_SIZE);
      const batch = writeBatch(db);
      chunk.forEach(item => {
        batch.set(doc(db, collectionName, item.id), item, { merge: true });
      });
      await batch.commit();
      console.log(`Committed chunk ${Math.floor(b / BATCH_SIZE) + 1} / ${Math.ceil(items.length / BATCH_SIZE)} for ${collectionName}`);
    }
  };

  await batchWriteDocs('clients', clientsList);
  await batchWriteDocs('policies', policiesList);
  await batchWriteDocs('prospects', prospectsList);
  await batchWriteDocs('claims', claimsList);

  console.log("Population completed successfully!");
  process.exit(0);
}

runPopulate().catch((err) => {
  console.error("Error populating database:", err);
  process.exit(1);
});
