import { useState, useRef, useId } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { downloadBugTemplate, importBugsFromExcel } from '../api';
import { apiErrorMessage } from '../api/axios';
import useModalA11y from '../hooks/useModalA11y';
import toast from 'react-hot-toast';

const MAX_IMPORT_BYTES = 10 * 1024 * 1024;
const EXCEL_MIME = [
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
  '', // some OS/browsers report no MIME for .xls
];

export default function ImportBugsModal({ open, onClose, onImported, projectId, projectName }) {
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState('');
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [downloading, setDownloading] = useState(false);
  const inputRef = useRef(null);
  const titleId = useId();
  const descId = useId();
  const inputId = useId();

  const handleClose = () => {
    if (loading) return;
    setFile(null);
    setFileError('');
    setResult(null);
    onClose();
  };
  const dialogRef = useModalA11y(open, handleClose);

  const handleDownloadTemplate = async () => {
    setDownloading(true);
    try {
      const res = await downloadBugTemplate();
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'bug-import-template.xlsx';
      a.click();
      window.URL.revokeObjectURL(url);
      toast.success('Template downloaded!');
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Failed to download template'));
    } finally {
      setDownloading(false);
    }
  };

  const handleFileChange = (f) => {
    if (!f) return;
    if (!/\.(xlsx|xls)$/i.test(f.name) || !EXCEL_MIME.includes(f.type)) {
      setFileError('Please select an Excel file (.xlsx or .xls).');
      setFile(null);
      return;
    }
    if (f.size > MAX_IMPORT_BYTES) {
      setFileError(`"${f.name}" is larger than 10MB. Please split it into smaller files.`);
      setFile(null);
      return;
    }
    if (f.size === 0) {
      setFileError('That file is empty.');
      setFile(null);
      return;
    }
    setFileError('');
    setFile(f);
    setResult(null);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    handleFileChange(e.dataTransfer.files[0]);
  };

  const handleImport = async () => {
    if (!file) { setFileError('Please select a file first.'); return; }
    if (!projectId) { setFileError('No project selected for this import.'); return; }
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      // Bugs are imported into the project you are currently viewing;
      // no exact "Project Name" needs to be typed in the spreadsheet.
      fd.append('projectId', projectId);
      const res = await importBugsFromExcel(fd);
      setResult(res.data);
      if (res.data.imported > 0) {
        toast.success(`${res.data.imported} bug${res.data.imported !== 1 ? 's' : ''} imported!`);
        onImported?.();
      }
      if (res.data.failed > 0) {
        toast.error(`${res.data.failed} row${res.data.failed !== 1 ? 's' : ''} failed`);
      }
    } catch (err) {
      setFileError(apiErrorMessage(err, 'Import failed. Please check the file and try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="modal-overlay" onClick={handleClose}>
          <motion.div
            ref={dialogRef}
            role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={descId} tabIndex={-1}
            initial={{ opacity: 0, scale: 0.94, y: 16 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.94, y: 16 }}
            transition={{ type: 'spring', stiffness: 340, damping: 26 }}
            className="modal-box max-w-lg"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-5 border-b border-notion-border">
              <div className="flex items-center gap-2.5">
                <div aria-hidden="true" className="w-8 h-8 rounded-lg bg-emerald-500/15 flex items-center justify-center">
                  <svg className="w-4 h-4 text-emerald-600 dark:text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                  </svg>
                </div>
                <div>
                  <h2 id={titleId} className="text-sm font-semibold text-notion-text">Import Bugs from Excel</h2>
                  <p id={descId} className="text-xs text-notion-muted">
                    Bugs will be imported into {projectName ? <strong>{projectName}</strong> : 'the current project'}.
                  </p>
                </div>
              </div>
              <button type="button" onClick={handleClose} disabled={loading} aria-label="Close import dialog" className="icon-btn">
                <svg aria-hidden="true" className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-notion-border bg-notion-hover/50">
                <div>
                  <p className="text-xs font-medium text-notion-text">Step 1 — Download Template</p>
                  <p className="text-[11px] text-notion-muted mt-0.5">Get the correct column headers & an example row</p>
                </div>
                <button type="button" onClick={handleDownloadTemplate} disabled={downloading}
                  className="flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/25 text-xs font-medium transition-all border border-emerald-500/30 disabled:opacity-50">
                  {downloading ? (
                    <span aria-hidden="true" className="w-3.5 h-3.5 border-2 border-emerald-400/30 border-t-emerald-400 rounded-full animate-spin" />
                  ) : (
                    <svg aria-hidden="true" className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                  )}
                  Download Template
                </button>
              </div>

              <div className="text-[11px] text-notion-muted leading-relaxed bg-notion-bg/60 rounded-lg p-3 border border-notion-border">
                <p className="font-medium text-notion-text mb-1.5">Template Columns:</p>
                <div className="grid grid-cols-2 gap-x-4 gap-y-0.5">
                  {['Title *', 'Description', 'Steps To Reproduce', 'Expected Result', 'Actual Result',
                    'Priority', 'Type', 'Status', 'Module Name', 'Feature Name', 'Tags', 'Date Created'].map(col => (
                    <span key={col} className={col.includes('*') ? 'text-notion-accent font-medium' : ''}>{col}</span>
                  ))}
                </div>
                <p className="mt-2 text-[10px]">
                  * Required &nbsp;|&nbsp; Priority: Blocker/High/Medium/Low &nbsp;|&nbsp; Date format: YYYY-MM-DD.
                  You do <strong>not</strong> need a Project Name column — bugs go into the current project.
                </p>
              </div>

              <div>
                <p className="text-xs font-medium text-notion-text mb-2">Step 2 — Upload your filled Excel file</p>
                <div
                  onDragOver={e => { e.preventDefault(); setDragging(true); }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={handleDrop}
                  className={`flex flex-col items-center justify-center border-2 border-dashed rounded-xl p-6 transition-all ${
                    dragging ? 'border-emerald-400 bg-emerald-400/10'
                      : file ? 'border-emerald-400/50 bg-emerald-400/5'
                      : 'border-notion-border hover:border-notion-accent/40'
                  }`}
                >
                  <label htmlFor={inputId} className="flex flex-col items-center justify-center cursor-pointer text-center min-h-[44px]">
                    {file ? (
                      <>
                        <svg aria-hidden="true" className="w-8 h-8 text-emerald-500 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                        <span className="text-sm font-medium text-emerald-700 dark:text-emerald-400">{file.name}</span>
                        <span className="text-[11px] text-notion-muted mt-1">{(file.size / 1024).toFixed(1)} KB — activate to change file</span>
                      </>
                    ) : (
                      <>
                        <svg aria-hidden="true" className="w-8 h-8 text-notion-muted mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" /></svg>
                        <span className="text-xs text-notion-muted">Drag &amp; drop or choose a file</span>
                        <span className="text-[11px] text-notion-muted mt-1">.xlsx or .xls — max 10MB</span>
                      </>
                    )}
                  </label>
                  <input
                    ref={inputRef} id={inputId} type="file" accept=".xlsx,.xls"
                    className="sr-only"
                    aria-describedby={fileError ? `${inputId}-error` : undefined}
                    onChange={e => { handleFileChange(e.target.files[0]); e.target.value = ''; }}
                  />
                </div>
                {fileError && <p id={`${inputId}-error`} role="alert" className="field-error">{fileError}</p>}
              </div>

              <AnimatePresence>
                {result && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                    <div role="status" className="rounded-xl border border-notion-border overflow-hidden">
                      <div className="flex items-center gap-4 px-4 py-3 bg-notion-hover/50 border-b border-notion-border">
                        <span className="flex items-center gap-1.5">
                          <span aria-hidden="true" className="w-2 h-2 rounded-full bg-emerald-400" />
                          <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{result.imported} imported</span>
                        </span>
                        {result.failed > 0 && (
                          <span className="flex items-center gap-1.5">
                            <span aria-hidden="true" className="w-2 h-2 rounded-full bg-red-400" />
                            <span className="text-xs font-medium text-red-600 dark:text-red-400">{result.failed} failed</span>
                          </span>
                        )}
                      </div>
                      {result.errors?.length > 0 && (
                        <div className="max-h-36 overflow-y-auto divide-y divide-notion-border">
                          {result.errors.map((e, i) => (
                            <div key={i} className="flex items-start gap-2 px-4 py-2">
                              <span className="text-[10px] text-notion-muted whitespace-nowrap">Row {e.row}</span>
                              <span className="text-[10px] text-red-600 dark:text-red-400">{e.error}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="flex items-center gap-3 justify-end px-5 pb-5">
              <button type="button" onClick={handleClose} disabled={loading} className="btn-secondary btn-sm">
                {result ? 'Close' : 'Cancel'}
              </button>
              {!result && (
                <button type="button" onClick={handleImport} disabled={!file || loading}
                  className="flex items-center gap-1.5 px-4 py-1.5 min-h-[36px] rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-medium transition-all">
                  {loading ? (
                    <><span aria-hidden="true" className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />Importing...</>
                  ) : 'Import Bugs'}
                </button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
