import { CheckCircle2, Download, FileText, FileUp, Languages, Save, Send } from 'lucide-react';
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Button } from '../components/ui/Button.tsx';
import { EmptyState } from '../components/ui/EmptyState.tsx';
import { LanguageSelector } from '../components/ui/LanguageSelector.tsx';
import { MarkdownContent } from '../components/ui/MarkdownContent.tsx';
import { Surface } from '../components/ui/Surface.tsx';
import { TranslateBlockButton } from '../components/ui/TranslateBlockButton.tsx';
import { useAuth } from '../hooks/useAuth.tsx';
import { useLanguage } from '../hooks/useLanguage.tsx';
import { analyzePdfDocument } from '../services/aiService.ts';
import { listPdfAnalyses, savePdfAnalysis } from '../services/firestoreService.ts';
import type { PdfAnalysisMode, PdfAnalysisRecord } from '../types/index.ts';
import { fileToBase64, formatFileSize, formatTimestamp } from '../utils/formatters.ts';

const MODES: Array<{ key: PdfAnalysisMode; label: string; desc: string }> = [
  { key: 'summary', label: 'Executive Summary', desc: 'Comprehensive document overview & thesis' },
  { key: 'concepts', label: 'Key Concepts & Definitions', desc: 'Core academic theories, formulas & glossary' },
  { key: 'questions', label: 'Exam Practice Questions', desc: 'Test questions & detailed answer keys' },
  { key: 'actions', label: 'Deadlines & Deliverables', desc: 'Action items, assignments & schedule dates' },
];

export function PdfAnalyzerPage() {
  const { user, authReady } = useAuth();
  const { language, setLanguage } = useLanguage();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [base64Pdf, setBase64Pdf] = useState<string>('');
  const [mode, setMode] = useState<PdfAnalysisMode>('summary');
  const [question, setQuestion] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [analysisText, setAnalysisText] = useState<string>('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<PdfAnalysisRecord[]>([]);

  useEffect(() => {
    if (!authReady || !user) {
      setHistory([]);
      return;
    }
    listPdfAnalyses(user.uid)
      .then(setHistory)
      .catch((err) => console.error(err));
  }, [authReady, user]);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setSavedNotice(null);

    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      setError('Please select a valid PDF document (.pdf).');
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setError('PDF exceeds the 20 MB upload limit.');
      return;
    }

    setSelectedFile(file);
    try {
      const encoded = await fileToBase64(file);
      setBase64Pdf(encoded);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to read PDF file.');
    }
  };

  const runAnalysis = async (customQuestion?: string) => {
    if (!selectedFile || !base64Pdf) {
      setError('Upload a PDF document first.');
      return;
    }
    setAnalyzing(true);
    setError(null);
    setSavedNotice(null);

    try {
      const result = await analyzePdfDocument({
        base64Data: base64Pdf,
        fileName: selectedFile.name,
        mode,
        question: customQuestion,
        language,
      });
      setAnalysisText(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to analyze PDF.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleAskQuestion = (e: FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;
    const q = question.trim();
    setQuestion('');
    void runAnalysis(q);
  };

  const handleSaveAnalysis = async () => {
    if (!user || !selectedFile || !analysisText) return;
    setSaving(true);
    setError(null);
    try {
      await savePdfAnalysis({
        uid: user.uid,
        fileName: selectedFile.name,
        mode,
        resultText: analysisText,
      });
      const refreshed = await listPdfAnalyses(user.uid);
      setHistory(refreshed);
      setSavedNotice('PDF analysis saved to your account history.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save PDF analysis.');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadNotes = () => {
    if (!analysisText) return;
    const blob = new Blob([analysisText], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${(selectedFile?.name || 'document').replace(/\.[^/.]+$/, '')}_analysis_${mode}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Upload & Focus Panel */}
      <div className="lg:col-span-4 space-y-6">
        <Surface className="space-y-4">
          <div>
            <h1 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              AI PDF Analyzer
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Upload syllabi, textbooks, research papers, or exam notes (up to 20 MB).
            </p>
          </div>

          <label
            htmlFor="pdf-upload"
            className="block border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-6 text-center hover:border-blue-500 dark:hover:border-blue-500 bg-slate-50/60 dark:bg-slate-950/60 transition-colors cursor-pointer"
          >
            <FileUp className="h-6 w-6 text-blue-600 dark:text-blue-400 mx-auto" />
            <p className="mt-2 text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
              {selectedFile ? selectedFile.name : 'Choose a PDF file'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {selectedFile ? formatFileSize(selectedFile.size) : 'PDF document up to 20 MB'}
            </p>
            <input
              id="pdf-upload"
              type="file"
              accept="application/pdf,.pdf"
              onChange={handleFileChange}
              className="sr-only"
            />
          </label>

          <div className="space-y-2">
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">Analysis Focus Mode</p>
            <div className="space-y-2">
              {MODES.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setMode(m.key)}
                  className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                    mode === m.key
                      ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-900 dark:text-blue-200'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-slate-400'
                  }`}
                >
                  <p className="text-xs font-semibold">{m.label}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{m.desc}</p>
                </button>
              ))}
            </div>
          </div>

          <LanguageSelector
            id="pdf-language"
            label="Analysis Output Language"
            value={language}
            onChange={setLanguage}
          />

          <Button
            type="button"
            variant="primary"
            className="w-full"
            disabled={!selectedFile}
            loading={analyzing}
            onClick={() => void runAnalysis()}
          >
            Run Document Analysis
          </Button>
        </Surface>

        {/* Saved PDF History */}
        <Surface padding="sm" className="space-y-3">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Document History
          </h2>
          {!user ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Sign in to save document analyses to your account.
            </p>
          ) : history.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No saved analyses yet.
            </p>
          ) : (
            <ul className="space-y-2 max-h-72 overflow-y-auto">
              {history.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => setAnalysisText(item.resultText)}
                    className="w-full text-left p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 hover:border-blue-400 transition-colors cursor-pointer"
                  >
                    <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                      {item.fileName}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {item.mode} · {formatTimestamp(item.createdAt)}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Surface>
      </div>

      {/* Right Analysis Output & Follow-Up Chat Panel */}
      <div className="lg:col-span-8 space-y-5">
        {error && (
          <div className="p-4 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {savedNotice && (
          <div className="p-4 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{savedNotice}</span>
          </div>
        )}

        <Surface className="min-h-[460px] flex flex-col justify-between space-y-6">
          {!analysisText ? (
            <div className="my-auto py-12">
              <EmptyState
                icon={<FileText className="h-5 w-5" />}
                title="PDF Analysis & Insights Ready"
                description="Upload an academic PDF on the left and click 'Run Document Analysis' to extract summaries, key concepts, exam questions, or action items."
              />
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <p className="text-xs text-violet-700 dark:text-violet-400 font-medium">
                    Analysis Mode: {mode.toUpperCase()}
                  </p>
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                    {selectedFile?.name || 'Document Insight'}
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={handleDownloadNotes}>
                    <Download className="h-3.5 w-3.5" />
                    <span>Download Notes</span>
                  </Button>
                  {user && selectedFile && (
                    <Button variant="primary" size="sm" loading={saving} onClick={handleSaveAnalysis}>
                      <Save className="h-3.5 w-3.5" />
                      <span>Save</span>
                    </Button>
                  )}
                </div>
              </div>

              <div className="prose dark:prose-invert max-w-none text-sm text-slate-800 dark:text-slate-200">
                <MarkdownContent content={analysisText} />
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                <TranslateBlockButton sourceText={analysisText} kind="academic" />
              </div>
            </div>
          )}
        </Surface>

        {/* AI Chat & Follow-Up Q&A Panel */}
        <Surface padding="sm">
          <form onSubmit={handleAskQuestion} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              disabled={!selectedFile || analyzing}
              placeholder={
                selectedFile
                  ? `Ask a specific question grounded in ${selectedFile.name}...`
                  : 'Upload and analyze a PDF above to ask targeted document questions...'
              }
              className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 disabled:opacity-50"
            />
            <Button type="submit" variant="purple" disabled={!selectedFile || !question.trim() || analyzing} loading={analyzing}>
              <Send className="h-3.5 w-3.5" />
              <span>Ask Document</span>
            </Button>
          </form>
        </Surface>
      </div>
    </div>
  );
}
