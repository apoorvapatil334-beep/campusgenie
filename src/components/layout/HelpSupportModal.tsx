import { BookOpen, Building2, FileText, Keyboard, LifeBuoy, Mail, Mic, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../../config/routes.ts';
import { Button } from '../ui/Button.tsx';

export function HelpSupportModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="help-modal-title"
        className="relative z-10 w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xl space-y-5"
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-blue-600 to-violet-600 text-white flex items-center justify-center shrink-0">
              <LifeBuoy className="h-4 w-4" />
            </div>
            <div>
              <h2 id="help-modal-title" className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                CampusGenie Help & Support
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Quick guide, keyboard shortcuts, and campus IT assistance
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close help dialog"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4">
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Keyboard className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              <span>Chat Keyboard Shortcuts</span>
            </h3>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <span className="text-slate-600 dark:text-slate-300">Send message</span>
                <kbd className="font-mono px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px]">
                  Enter
                </kbd>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <span className="text-slate-600 dark:text-slate-300">New line</span>
                <kbd className="font-mono px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px]">
                  Shift+Enter
                </kbd>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Assistant Capabilities
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <Link
                to={ROUTES.STUDY_ASSISTANT}
                onClick={onClose}
                className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-blue-400 transition-colors flex items-start gap-2.5"
              >
                <BookOpen className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-slate-900 dark:text-slate-100">Study Assistant</p>
                  <p className="text-slate-500 dark:text-slate-400">Flashcards & quizzes</p>
                </div>
              </Link>
              <Link
                to={ROUTES.PDF_ANALYZER}
                onClick={onClose}
                className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-violet-400 transition-colors flex items-start gap-2.5"
              >
                <FileText className="h-4 w-4 text-violet-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-slate-900 dark:text-slate-100">PDF Analyzer</p>
                  <p className="text-slate-500 dark:text-slate-400">Syllabi & research Q&A</p>
                </div>
              </Link>
              <Link
                to={ROUTES.VOICE_ASSISTANT}
                onClick={onClose}
                className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-blue-400 transition-colors flex items-start gap-2.5"
              >
                <Mic className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-slate-900 dark:text-slate-100">Voice Assistant</p>
                  <p className="text-slate-500 dark:text-slate-400">Hands-free spoken help</p>
                </div>
              </Link>
              <Link
                to={ROUTES.CAMPUS_INFO}
                onClick={onClose}
                className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-violet-400 transition-colors flex items-start gap-2.5"
              >
                <Building2 className="h-4 w-4 text-violet-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-slate-900 dark:text-slate-100">Campus Directory</p>
                  <p className="text-slate-500 dark:text-slate-400">Buildings & office hours</p>
                </div>
              </Link>
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <Mail className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
              <span>Campus IT Service Desk: helpdesk@campusgenie.edu</span>
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <Button variant="primary" size="sm" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </div>
  );
}
