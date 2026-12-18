import React, { useState } from 'react';
import { apiUrl } from '../apiUrl';
import {
  FolderLock,
  Upload,
  FileText,
  Shield,
  Sparkles,
  CheckCircle2,
  Lock,
  Search,
  Eye,
  Download,
  X,
  FileCheck,
  Cpu,
  User,
} from 'lucide-react';
import { Combobox } from './Combobox';
import { DocumentItem, Client, DocumentCategory } from '../types';
import { generateRecordId } from '../utils/recordIds';
import { auth } from '../supabase';
import { SearchFilterCard } from './SearchFilterCard';

interface DocumentsViewProps {
  documents: DocumentItem[];
  clients: Client[];
  onAddDocument: (doc: DocumentItem) => void;
  canManage?: boolean;
}

export const DocumentsView: React.FC<DocumentsViewProps> = ({
  documents,
  clients,
  onAddDocument,
  canManage = true,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [selectedDoc, setSelectedDoc] = useState<DocumentItem | null>(documents[0] || null);

  // Upload Form State
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadCategory, setUploadCategory] = useState<DocumentCategory>('Policy Certificate');
  const [selectedClientId, setSelectedClientId] = useState(clients[0]?.id || '');
  const [pastedText, setPastedText] = useState('');
  const [isParsing, setIsParsing] = useState(false);
  const [parseResult, setParseResult] = useState<any>(null);

  const filteredDocs = documents.filter((d) => {
    const matchesSearch =
      d.title.toLowerCase().includes(search.toLowerCase()) ||
      (d.fileName || '').toLowerCase().includes(search.toLowerCase()) ||
      (d.clientName && d.clientName.toLowerCase().includes(search.toLowerCase()));
    const matchesCategory = categoryFilter === 'all' || d.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  // Call Server Gemini API for Document OCR & Parsing
  const handleParseDocument = async () => {
    if (!pastedText.trim()) {
      setParseResult({ error: 'Paste document text before requesting extraction.' });
      return;
    }
    setIsParsing(true);
    setParseResult(null);
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) throw new Error('Sign in before parsing a document.');
      const res = await fetch(apiUrl('/api/gemini/parse-document'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          textContent: pastedText,
          filename: uploadTitle || 'Uploaded_Document.pdf',
        }),
      });
      const data = await res.json();
      if (data.success) {
        setParseResult(data.extracted);
      } else {
        setParseResult({ error: data.error || 'Document text could not be parsed.' });
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsParsing(false);
    }
  };

  const handleSaveDocument = (e: React.FormEvent) => {
    e.preventDefault();
    const clientObj = clients.find((c) => c.id === selectedClientId);
    if (!clientObj) return;

    const newDocItem: DocumentItem = {
      id: generateRecordId('doc'),
      clientId: selectedClientId,
      clientName: clientObj?.companyName,
      title: uploadTitle || 'Uploaded Policy Document',
      category: uploadCategory,
      fileName: '',
      fileSize: '',
      mimeType: '',
      uploadedAt: new Date().toLocaleString(),
      vaultStatus: 'Metadata only',
      secureHash: '',
      extractedData: parseResult,
    };

    onAddDocument(newDocItem);
    setSelectedDoc(newDocItem);
    setUploadTitle('');
    setPastedText('');
    setParseResult(null);
  };

  return (
    <div className="space-y-6">
      {/* Vault Title Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white border border-black/[0.05] p-5 rounded-2xl shadow-lg">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-normal text-white tracking-tight flex items-center gap-2">
              <FolderLock className="w-5 h-5 text-amber-400" />
              Secure Document Vault & Gemini AI OCR
            </h2>
            <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-micro font-mono font-normal rounded">
              Metadata only
            </span>
          </div>
          <p className="text-xs text-black/30 mt-1">
            Document metadata and parsed text. File upload and encrypted storage are not connected.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-3 py-1.5 bg-black/[0.02] rounded-xl border border-black/[0.05] text-xs font-mono text-black/60 flex items-center gap-2">
            <Lock className="w-3.5 h-3.5 text-emerald-400" />
            <span>File integrity check unavailable</span>
          </div>
        </div>
      </div>

      {/* Grid Layout: Upload & Parse (Left 5) vs Vault Repository (Right 7) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Upload & Gemini AI Document Parser Panel */}
        {canManage ? <div className="lg:col-span-5 bg-white border border-black/[0.05] rounded-2xl p-5 shadow-xl space-y-4">
          <div className="flex items-center justify-between border-b border-black/[0.05] pb-3">
            <h3 className="text-sm font-normal text-white flex items-center gap-2">
              <Upload className="w-4 h-4 text-indigo-400" />
              Upload & Parse Document
            </h3>
            <span className="text-micro bg-indigo-500/20 text-indigo-300 font-normal px-2 py-0.5 rounded">
              Gemini OCR
            </span>
          </div>

          <form onSubmit={handleSaveDocument} className="space-y-3 text-xs">
            <div>
              <Combobox
                label="Assign Client Account"
                options={clients.map((c) => ({ value: c.id, label: c.companyName }))}
                value={selectedClientId}
                onChange={(val) => setSelectedClientId(val)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-black/60 font-normal mb-1">Document Title *</label>
                <input
                  type="text"
                  required
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  placeholder="e.g. ACORD 25 Certificate"
                  className="w-full bg-black/[0.02] border border-black/[0.05] rounded-xl px-3 py-2 text-apple-dark focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <Combobox
                  label="Category"
                  options={[
                    { value: 'Policy Certificate', label: 'Policy Certificate' },
                    { value: 'Loss Run', label: 'Loss Run Report' },
                    { value: 'Inspection Report', label: 'Inspection Report' },
                    { value: 'Endorsement', label: 'Endorsement Binder' },
                    { value: 'Claim Evidence', label: 'Claim Evidence' },
                    { value: 'Tax & Financial', label: 'Tax & Financial' }
                  ]}
                  value={uploadCategory}
                  onChange={(val) => setUploadCategory(val as any)}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-black/60 font-normal">Paste Policy Snippet / Document Text for AI Parsing</label>
                <button
                  type="button"
                  onClick={handleParseDocument}
                  disabled={isParsing}
                  className="text-helper text-teal-700 font-normal flex items-center gap-1 hover:underline cursor-pointer"
                >
                  <Sparkles className="w-3 h-3" />
                  {isParsing ? 'Extracting...' : 'Parse with Gemini'}
                </button>
              </div>
              <textarea
                rows={3}
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                placeholder="Paste binder text (e.g. Policy #: CGL-90021, Insurer: Chubb, Limit: $2M, Expiration: 2026-09-30)..."
                className="w-full bg-black/[0.02] border border-black/[0.05] rounded-xl p-2.5 text-apple-dark text-xs focus:outline-none focus:border-amber-500 font-mono"
              />
            </div>

            {/* AI Extraction Preview */}
            {parseResult && (
              <div className="bg-black/[0.02] p-3 rounded-xl border border-indigo-500/30 text-xs space-y-1.5 animate-fadeIn">
                <div className="flex items-center justify-between border-b border-black/[0.05] pb-1">
                  <span className="font-normal text-amber-400 flex items-center gap-1">
                    <Cpu className="w-3.5 h-3.5 text-indigo-400" /> Extracted Metadata
                  </span>
                  <span className="text-micro text-black/30 font-mono">{parseResult.policyNumber || 'N/A'}</span>
                </div>
                {parseResult.error ? <p role="alert" className="text-rose-600">{parseResult.error}</p> : <div className="grid grid-cols-2 gap-2 text-helper text-black/60">
                  <p>Insurance Company: <strong>{parseResult.insuranceCompanyName || 'Detected'}</strong></p>
                  <p>Limit: <strong>{parseResult.coverageLimit || 'N/A'}</strong></p>
                  <p>Premium: <strong>{parseResult.annualPremium || 'N/A'}</strong></p>
                  <p>Expires: <strong className="text-rose-400">{parseResult.expirationDate || 'N/A'}</strong></p>
                </div>}
                <p className="text-micro text-black/30 italic mt-1">{parseResult.summary}</p>
              </div>
            )}

            <button
              type="submit"
              className="w-full py-2.5 bg-teal-700 hover:bg-teal-700/90 text-white font-normal text-xs rounded-xl shadow-lg shadow-teal-900/20 transition-all cursor-pointer"
            >
              Save Document Metadata
            </button>
          </form>
        </div> : <div className="lg:col-span-5 flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600"><Lock className="mt-0.5 h-4 w-4 shrink-0" /><p>You have read-only access to the document vault. Contact an administrator if you need permission to add document metadata.</p></div>}

        {/* Secure Document Vault Repository */}
        <div className="lg:col-span-7 bg-white border border-black/[0.05] rounded-2xl p-5 shadow-xl space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-black/[0.05] pb-3">
            <h3 className="text-sm font-normal text-white flex items-center gap-2">
              <FolderLock className="w-4 h-4 text-emerald-400" />
              Vault Files Repository ({filteredDocs.length})
            </h3>

            <SearchFilterCard value={search} onChange={setSearch} placeholder="Filter vault..." variant="bare" className="flex w-full items-center gap-2 sm:w-auto" searchClassName="sm:w-48 sm:flex-none">
              <div className="w-32">
                <Combobox
                  options={[
                    { value: 'all', label: 'All Categories' },
                    { value: 'Policy Certificate', label: 'Certificates' },
                    { value: 'Loss Run', label: 'Loss Runs' },
                    { value: 'Inspection Report', label: 'Inspection' },
                    { value: 'Tax & Financial', label: 'Tax/Financial' }
                  ]}
                  value={categoryFilter}
                  onChange={(val) => setCategoryFilter(val)}
                  className="!h-[32px]"
                />
              </div>
            </SearchFilterCard>
          </div>

          <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
            {filteredDocs.map((doc) => (
              <div
                key={doc.id}
                onClick={() => setSelectedDoc(doc)}
                className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                  selectedDoc?.id === doc.id
                    ? 'bg-black/[0.05]/90 border-amber-500/60'
                    : 'bg-black/[0.02]/80 border-black/[0.05]/80 hover:border-black/[0.1]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4 text-indigo-400" />
                  </div>
                  <div className="min-w-0">
                    <span className="font-normal text-xs text-white block truncate">{doc.title}</span>
                    <span className="text-micro text-black/30 block truncate">
                      {doc.clientName} • {doc.category}{doc.fileSize ? ` • ${doc.fileSize}` : ''}
                    </span>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-micro font-mono rounded">
                    {doc.vaultStatus}
                  </span>
                  <p className="text-micro text-black/40 mt-0.5">{doc.uploadedAt}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Selected Document Detailed Vault Inspector */}
          {selectedDoc && (
            <div className="bg-black/[0.02] p-4 rounded-xl border border-black/[0.05] space-y-3 mt-4">
              <div className="flex items-center justify-between border-b border-black/[0.05] pb-2">
                <div>
                  <h4 className="text-xs font-normal text-white">{selectedDoc.title}</h4>
                  <p className="text-micro text-black/30 font-mono">{selectedDoc.fileName ? `File: ${selectedDoc.fileName}` : 'No file attached'}</p>
                </div>
                <button
                  onClick={() =>
                    alert('No file is attached to this document record.')
                  }
                  className="px-3 py-1.5 bg-black/[0.05] hover:bg-black/[0.1] text-apple-dark rounded-lg text-xs font-normal flex items-center gap-1 transition-all"
                >
                  <Download className="w-3.5 h-3.5" /> Download
                </button>
              </div>

              <div className="text-micro font-mono text-black/30 space-y-1">
                <p>SHA-256 Hash Stamp: <span className="text-apple-dark">{selectedDoc.secureHash || 'Unavailable — no file attached'}</span></p>
                <p>Storage Security: <span className="text-apple-dark">{selectedDoc.vaultStatus === 'Encrypted (AES-256)' ? selectedDoc.vaultStatus : 'No encrypted file storage configured'}</span></p>
              </div>

              {selectedDoc.extractedData && (
                <div className="p-3 bg-white rounded-lg border border-indigo-500/30 text-xs space-y-1">
                  <span className="font-normal text-amber-400 block">AI Verified Terms</span>
                  <p className="text-black/60">Insurance Company: {selectedDoc.extractedData.insuranceCompanyName}</p>
                  <p className="text-black/60">Limits: {selectedDoc.extractedData.coverageLimit}</p>
                  <p className="text-black/60">Terms: {selectedDoc.extractedData.keyTerms?.join(', ')}</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
