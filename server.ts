import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import dotenv from 'dotenv';
import { prisma } from './src/prisma';
import { createRecordRouter } from './src/api/recordRoutes';
import { createFirebaseAuthMiddleware } from './src/api/auth';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT ?? 3000);
  const firebaseAdminApp = getApps().find((firebaseApp) => firebaseApp.name === 'smartbroker-api')
    ?? initializeApp(
      { projectId: process.env.FIREBASE_PROJECT_ID || 'gen-lang-client-0174611961' },
      'smartbroker-api',
    );
  const firebaseAdminAuth = getAuth(firebaseAdminApp);
  const requireFirebaseAuth = createFirebaseAuthMiddleware(async (token) => {
    const decodedToken = await firebaseAdminAuth.verifyIdToken(token);
    return { uid: decodedToken.uid, email: decodedToken.email };
  });

  app.use(express.json({ limit: '10mb' }));

  app.get('/api/prisma/health', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      return res.json({ success: true, database: 'connected' });
    } catch (error) {
      console.error('Prisma database health check failed:', error);
      return res.status(503).json({ success: false, database: 'unavailable' });
    }
  });

  app.use(createRecordRouter({
    prisma,
    verifyIdToken: async (token) => (await firebaseAdminAuth.verifyIdToken(token)),
  }));
  app.use('/api/gemini', requireFirebaseAuth);
  app.use('/api/reminders/send', requireFirebaseAuth);

  // Initialize Gemini client lazily/safely
  const getAiClient = () => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return null;
    return new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  };

  // API Route: Document Parser via Gemini
  app.post('/api/gemini/parse-document', async (req, res) => {
    try {
      const { textContent, filename } = req.body;
      if (typeof textContent !== 'string' || !textContent.trim()) {
        return res.status(400).json({ success: false, error: 'Document text is required.' });
      }
      const ai = getAiClient();

      if (!ai) return res.status(503).json({ success: false, error: 'Document analysis is not configured.' });

      const prompt = `You are an expert insurance document analyst. Analyze the following document snippet or text from file "${filename || 'document.txt'}":
      
      "${textContent}"

      Extract structured JSON with fields:
      - documentType: string (e.g. Policy Certificate, Loss Run Report, Endorsement, Claim Evidence, Tax/Legal)
      - policyNumber: string
      - insuranceCompanyName: string
      - policyType: string
      - coverageLimit: string
      - annualPremium: string
      - effectiveDate: string (YYYY-MM-DD format if possible)
      - expirationDate: string (YYYY-MM-DD format if possible)
      - keyTerms: array of strings
      - summary: string concise 2-sentence summary
      `;

      const response = await ai.models.generateContent({
        model: 'gemini-3.6-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
        },
      });

      const extracted = JSON.parse(response.text || '{}');
      return res.json({ success: true, extracted });
    } catch (error: any) {
      console.error('Error parsing document:', error);
      return res.status(500).json({
        success: false,
        error: error.message || 'Failed to analyze document',
      });
    }
  });

  // API Route: Draft Renewal Reminder Copy
  app.post('/api/gemini/draft-reminder', async (req, res) => {
    try {
      const { clientName, policyName, policyNumber, insuranceCompany, daysToExpiry, expirationDate, premium } = req.body;
      const ai = getAiClient();

      if (!ai) return res.status(503).json({ success: false, error: 'Reminder drafting is not configured.' });

      const prompt = `You are a professional insurance broker assistant. Draft a personalized renewal reminder email and SMS for:
      - Client Name: ${clientName}
      - Policy Name: ${policyName}
      - Policy #: ${policyNumber}
      - Insurance Company: ${insuranceCompany}
      - Days Until Expiry: ${daysToExpiry} days
      - Expiration Date: ${expirationDate}
      - Estimated Premium: $${premium}

      Return a JSON object with:
      - email: { subject: string, body: string }
      - sms: string (under 160 characters, direct and actionable)
      `;

      const response = await ai.models.generateContent({
        model: 'gemini-3.6-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
        },
      });

      const draft = JSON.parse(response.text || '{}');
      return res.json({ success: true, ...draft });
    } catch (error: any) {
      console.error('Error drafting reminder:', error);
      return res.status(500).json({ success: false, error: error.message });
    }
  });

  // API Route: Assess Claim Risk
  app.post('/api/gemini/assess-claim', async (req, res) => {
    try {
      const { claimTitle, lossDescription, claimedAmount, policyType, policyLimit } = req.body;
      const ai = getAiClient();

      if (!ai) return res.status(503).json({ success: false, error: 'Claim assessment is not configured.' });

      const prompt = `Analyze this insurance claim for risk assessment and coverage alignment:
      - Claim Title: ${claimTitle}
      - Policy Type: ${policyType}
      - Policy Limit: ${policyLimit}
      - Claimed Loss Amount: $${claimedAmount}
      - Description: ${lossDescription}

      Return JSON with:
      - riskLevel: "Low Risk" | "Moderate Risk" | "High Risk" | "Potential Fraud Warning"
      - coverageScopeScore: number 0 to 100
      - recommendation: string
      - keyFactors: array of strings
      - suggestedNextSteps: array of strings
      `;

      const response = await ai.models.generateContent({
        model: 'gemini-3.6-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
        },
      });

      const assessment = JSON.parse(response.text || '{}');
      return res.json({ success: true, assessment });
    } catch (error: any) {
      console.error('Error assessing claim:', error);
      return res.status(500).json({ success: false, error: error.message });
    }
  });

  // API Route: Continuous Coverage Audit / Gap Analysis
  app.post('/api/gemini/coverage-audit', async (req, res) => {
    try {
      const { clientName, industry, annualRevenue, employeeCount, currentPolicies } = req.body;
      const ai = getAiClient();

      if (!ai) return res.status(503).json({ success: false, error: 'Coverage audit is not configured.' });

      const prompt = `Evaluate coverage gaps for client:
      - Name: ${clientName}
      - Industry: ${industry}
      - Revenue: $${annualRevenue}
      - Employees: ${employeeCount}
      - Active Policies: ${JSON.stringify(currentPolicies || [])}

      Return JSON with:
      - overallHealthScore: number 0 to 100
      - riskGrade: string (e.g. A, B+, B, C)
      - identifiedGaps: array of objects { coverageType: string, gapReason: string, priority: "High"|"Medium"|"Low", estimatedCost: string }
      - recommendations: array of strings
      `;

      const response = await ai.models.generateContent({
        model: 'gemini-3.6-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
        },
      });

      const audit = JSON.parse(response.text || '{}');
      return res.json({ success: true, audit });
    } catch (error: any) {
      console.error('Error conducting coverage audit:', error);
      return res.status(500).json({ success: false, error: error.message });
    }
  });

  // Simulated Email/SMS Delivery Dispatch
  app.post('/api/reminders/send', (req, res) => {
    const { clientEmail, clientPhone, channel, subject, message, policyId } = req.body;
    const sentAt = new Date().toISOString();
    return res.json({
      success: true,
      dispatchId: `DISP-${Math.floor(100000 + Math.random() * 900000)}`,
      status: 'Delivered',
      sentAt,
      channel,
      recipient: channel === 'SMS' ? clientPhone : clientEmail,
      messagePreview: message.substring(0, 100) + '...',
    });
  });

  // Vite middleware for dev or Static serve for prod
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SmartBroker Express server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
