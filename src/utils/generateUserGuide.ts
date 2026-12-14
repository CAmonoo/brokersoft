import { jsPDF } from 'jspdf';

export const generateUserGuide = () => {
  const doc = new jsPDF();
  const primaryColor = [16, 185, 129]; // Emerald
  const darkColor = [15, 23, 42]; // Slate 900

  // Helper for adding headers
  const addHeader = (text: string, y: number) => {
    doc.setFontSize(22);
    doc.setTextColor(darkColor[0], darkColor[1], darkColor[2]);
    doc.setFont('helvetica', 'bold');
    doc.text(text, 20, y);
    doc.setDrawColor(primaryColor[0], primaryColor[1], primaryColor[2]);
    doc.setLineWidth(1);
    doc.line(20, y + 2, 60, y + 2);
  };

  // Helper for adding subheaders
  const addSubHeader = (text: string, y: number) => {
    doc.setFontSize(16);
    doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
    doc.setFont('helvetica', 'bold');
    doc.text(text, 20, y);
  };

  // Helper for adding body text
  const addBodyText = (text: string, y: number) => {
    doc.setFontSize(11);
    doc.setTextColor(100, 100, 100);
    doc.setFont('helvetica', 'normal');
    const splitText = doc.splitTextToSize(text, 170);
    doc.text(splitText, 20, y);
    return y + (splitText.length * 6);
  };

  // --- Title Page ---
  doc.setFillColor(darkColor[0], darkColor[1], darkColor[2]);
  doc.rect(0, 0, 210, 297, 'F');
  
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(36);
  doc.setFont('helvetica', 'bold');
  doc.text('SMARTBROKER', 105, 120, { align: 'center' });
  
  doc.setFontSize(14);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(180, 180, 180);
  doc.text('INSURANCE TECHNOLOGY', 105, 130, { align: 'center' });
  
  doc.setFontSize(24);
  doc.setTextColor(255, 255, 255);
  doc.text('User Guidelines & Manual', 105, 160, { align: 'center' });
  
  doc.setFontSize(10);
  doc.setTextColor(150, 150, 150);
  doc.text(`Generated on ${new Date().toLocaleDateString()}`, 105, 270, { align: 'center' });

  // --- Introduction ---
  doc.addPage();
  addHeader('Introduction', 30);
  let y = addBodyText(
    'Welcome to the SmartBroker Insurance platform. This application is designed to streamline your insurance brokerage operations, providing a comprehensive suite of tools for client management, policy tracking, claims handling, and strategic marketing.',
    50
  );

  addSubHeader('Key Objectives', y + 15);
  y = addBodyText(
    '• Centralize all client and policy data.\n• Automate renewal reminders and outreach.\n• Streamline the claims reporting and tracking process.\n• Provide real-time data insights via dynamic dashboards.',
    y + 25
  );

  // --- Dashboard ---
  doc.addPage();
  addHeader('1. Dashboard & Analytics', 30);
  y = addBodyText(
    'The Dashboard is your command center. It provides an immediate overview of your business health.',
    50
  );

  addSubHeader('Core Components:', y + 10);
  y = addBodyText(
    '• Performance Metrics: Track total premiums, active policies, and claim ratios.\n• Quick Actions: Access frequently used tools like onboarding new clients or issuing policies.\n• Renewal Radar: View policies expiring within the next 30-90 days.\n• Claims Pipeline: Monitor the status of all open claims in real-time.',
    y + 20
  );

  // --- Clients & Policies ---
  doc.addPage();
  addHeader('2. Client & Policy Management', 30);
  y = addBodyText(
    'Manage your entire book of business with detailed client profiles and multi-line policy tracking.',
    50
  );

  addSubHeader('Client Onboarding:', y + 10);
  y = addBodyText(
    'When onboarding a client, you can categorize them as Corporate or Individual. This classification is vital for targeted marketing segments.',
    y + 20
  );

  addSubHeader('Policy Lifecycle:', y + 10);
  y = addBodyText(
    'Policies are tracked through various stages: Active, Expiring Soon, In Renewal, and Expired. The system automatically highlights urgent renewals to prevent coverage gaps.',
    y + 20
  );

  // --- Claims Management ---
  doc.addPage();
  addHeader('3. Claims Handling', 30);
  y = addBodyText(
    'The Claims module allows you to record incidents, track settlement progress, and manage documentation.',
    50
  );

  addSubHeader('Workflow:', y + 10);
  y = addBodyText(
    '1. Report Incident: Create a new claim linked to an existing client and policy.\n2. Tracking: Update claims through status phases: Reported, Under Adjustment, Offer Received, and Settled.\n3. Documentation: Attach relevant documents for adjuster review.',
    y + 20
  );

  // --- Marketing & Campaigns ---
  doc.addPage();
  addHeader('4. Campaigns & Outreach', 30);
  y = addBodyText(
    'Engage your clients effectively through automated SMS and Email campaigns.',
    50
  );

  addSubHeader('Smart Segmentation:', y + 10);
  y = addBodyText(
    'The platform automatically segments clients into groups like "Corporate Clients" or "Individual Clients" based on their registration profile.',
    y + 20
  );

  addSubHeader('Dispatching Campaigns:', y + 10);
  y = addBodyText(
    'Choose between Email, SMS, or Newsletters. You can schedule campaigns for a future date or dispatch them instantly.',
    y + 20
  );

  // --- Settings & User Management ---
  doc.addPage();
  addHeader('5. Settings & Security', 30);
  y = addBodyText(
    'Configure the application to match your brokerage\'s operational structure.',
    50
  );

  addSubHeader('Team Onboarding:', y + 10);
  y = addBodyText(
    'Invite new team members by providing their email and assigning a role.',
    y + 20
  );

  addSubHeader('Configuration:', y + 10);
  y = addBodyText(
    '• Roles & Permissions: Define granular access for Admin, Managers, and Advisors.\n• Lookups: Manage lists for Insurance Companies and Branch locations.',
    y + 20
  );

  // --- Footer on all pages ---
  const pageCount = (doc as any).internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(150, 150, 150);
    doc.text(`SmartBroker Insurance Platform - User Guideline v1.0 | Page ${i} of ${pageCount}`, 105, 287, { align: 'center' });
  }

  doc.save('SmartBroker_User_Guideline.pdf');
};
