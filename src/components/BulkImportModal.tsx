import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, FileSpreadsheet, Paperclip, Upload, X } from 'lucide-react';
import { readImportFile } from '../utils/importRows';

interface Props {
  type: 'clients' | 'policies' | 'claims';
  open: boolean;
  onClose: () => void;
  onImport: (file: File) => Promise<string>;
}

const config = {
  clients: { title: 'Clients', description: 'Upload the filled Excel template to add clients in bulk.', template: 'clients-import-template.xlsx' },
  policies: { title: 'Policies', description: 'Upload the filled Excel template to add policies in bulk.', template: 'policies-import-template.xlsx' },
  claims: { title: 'Claims', description: 'Upload the filled Excel template to add claims in bulk.', template: 'claims-import-template.xlsx' },
};

export const BulkImportModal: React.FC<Props> = ({ type, open, onClose, onImport }) => {
  const settings = config[type];
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [rows, setRows] = useState<string[][]>([]);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) { setFile(null); setRows([]); setError(''); setFeedback(''); setSaving(false); }
  }, [open]);

  const selectFile = async (selected?: File) => {
    if (!selected) return;
    setFile(selected); setRows([]); setError(''); setFeedback('');
    if (!/\.(csv|xlsx)$/i.test(selected.name)) { setError('Choose a .csv or .xlsx file.'); return; }
    try {
      const parsed = await readImportFile(selected);
      if (parsed.length < 2) { setError('The selected file has no data rows.'); return; }
      setRows(parsed);
    } catch { setError('Could not read this file. Please choose a valid CSV or Excel .xlsx file.'); }
  };

  const submit = async () => {
    if (!file || rows.length < 2) return;
    setSaving(true); setFeedback(''); setError('');
    try { setFeedback(await onImport(file)); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Import failed.'); }
    finally { setSaving(false); }
  };

  const previewHeaders = rows[0] || [];
  const previewRows = rows.slice(1, 6);
  return <AnimatePresence>
    {open && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onClose(); }}>
      <motion.div initial={{ opacity: 0, y: 16, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.98 }} role="dialog" aria-modal="true" aria-labelledby="bulk-import-title" className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-100 px-6 py-5 sm:px-8">
          <div><h2 id="bulk-import-title" className="text-xl font-semibold text-slate-900">Import {settings.title}</h2><p className="mt-1 text-sm text-slate-500">{settings.description}</p></div>
          <button type="button" aria-label="Close import" onClick={onClose} disabled={saving} className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><X className="h-5 w-5" /></button>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5 sm:px-8">
          <div><label className="mb-1.5 block text-sm font-semibold text-slate-700">Filled template</label><input ref={inputRef} type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="hidden" onChange={(event) => { void selectFile(event.currentTarget.files?.[0]); event.currentTarget.value = ''; }} />
            <button type="button" onClick={() => inputRef.current?.click()} className="flex min-h-14 w-full items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-left hover:border-teal-500"><Paperclip className="h-5 w-5 shrink-0 text-slate-400" /><span className="min-w-0 flex-1 truncate text-sm text-slate-700">{file?.name || 'Choose a filled template file'}</span><Upload className="h-4 w-4 text-slate-400" /></button>
            <p className="mt-1.5 text-xs text-slate-400">Only .csv and .xlsx files are supported. Use the template to match the expected columns.</p>
          </div>
          {rows.length > 1 && <p className="text-sm font-medium text-emerald-700">{rows.length - 1} {type === 'clients' ? 'client' : type === 'policies' ? 'policy' : 'claim'} row{rows.length === 2 ? '' : 's'} ready to import</p>}
          {error && <p role="alert" className="flex items-center gap-2 text-sm text-rose-700"><AlertCircle className="h-4 w-4" />{error}</p>}
          {feedback && <p role="status" className="text-sm font-medium text-emerald-700">{feedback}</p>}
          {rows.length > 0 && <div className="overflow-x-auto rounded-xl border border-slate-200"><table className="w-full min-w-[680px] text-left text-sm"><thead className="bg-slate-50 text-slate-500"><tr><th className="px-4 py-3">Row</th>{previewHeaders.slice(0, 6).map((header, index) => <th key={`${header}-${index}`} className="px-4 py-3">{header || `Column ${index + 1}`}</th>)}<th className="px-4 py-3">Status</th></tr></thead><tbody className="divide-y divide-slate-100">{previewRows.map((row, rowIndex) => <tr key={rowIndex}><td className="px-4 py-3 text-slate-400">{rowIndex + 2}</td>{previewHeaders.slice(0, 6).map((_, columnIndex) => <td key={columnIndex} className="max-w-56 truncate px-4 py-3 text-slate-700">{row[columnIndex] || '—'}</td>)}<td className="px-4 py-3 text-emerald-700">Ready</td></tr>)}</tbody></table>{rows.length > 6 && <p className="border-t border-slate-100 px-4 py-2 text-xs text-slate-500">Showing 5 of {rows.length - 1} rows.</p>}</div>}
        </div>
        <div className="flex flex-col-reverse gap-3 border-t border-slate-100 px-6 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <a href={`/templates/${settings.template}`} download className="inline-flex items-center justify-center gap-2 self-start rounded-xl border border-teal-700 px-4 py-2.5 text-sm font-semibold text-teal-800 hover:bg-teal-50"><FileSpreadsheet className="h-4 w-4" />Template</a>
          <div className="flex justify-end gap-3"><button type="button" onClick={onClose} disabled={saving} className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50">Close</button><button type="button" onClick={() => void submit()} disabled={!file || rows.length < 2 || saving} className="rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50">{saving ? 'Importing…' : `Import ${Math.max(rows.length - 1, 0)} ${type === 'clients' ? 'clients' : type === 'policies' ? 'policies' : 'claims'}`}</button></div>
        </div>
      </motion.div>
    </motion.div>}
  </AnimatePresence>;
};
