import { Check, Copy, ExternalLink, QrCode, Share2, X } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../ui/Button.tsx';

export function ShareModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const currentUrl = typeof window !== 'undefined' ? window.location.origin : 'https://campusgenie.app';
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=10&data=${encodeURIComponent(currentUrl)}`;

  const linkedInPostText = encodeURIComponent(
    `🚀 Excited to launch CampusGenie – One Platform. Every Campus Need. Powered by AI!\n\n` +
    `CampusGenie is an intelligent smart campus ecosystem connecting students, faculty, and administrators with role-based dashboards, multimodal PDF analysis, timetable management, and multilingual voice assistance in 5 Indian languages.\n\n` +
    `Check it out live: ${currentUrl}\n\n#AI #SmartCampus #Education #EdTech #CampusGenie #FullStack #React #GoogleAIStudio`
  );

  const handleCopyLink = () => {
    navigator.clipboard.writeText(currentUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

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
        aria-labelledby="share-modal-title"
        className="relative z-10 w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-2xl space-y-5 text-center"
      >
        <div className="flex items-start justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5 text-left">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 text-white flex items-center justify-center shrink-0">
              <Share2 className="h-4 w-4" />
            </div>
            <div>
              <h2 id="share-modal-title" className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Share CampusGenie
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Scan with your phone or copy the live link
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* QR Code Card */}
        <div className="flex flex-col items-center justify-center p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="p-2.5 rounded-xl bg-white shadow-xs">
            <img
              src={qrUrl}
              alt="CampusGenie Live App QR Code"
              className="h-44 w-44 object-contain rounded-lg"
              loading="lazy"
            />
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <QrCode className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
            <span>Scan to launch CampusGenie instantly on mobile</span>
          </div>
        </div>

        {/* Copy Link Input */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={currentUrl}
              className="flex-1 text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 select-all"
            />
            <Button
              size="sm"
              variant={copied ? 'primary' : 'outline'}
              onClick={handleCopyLink}
              className="shrink-0"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-white" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy</span>
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="pt-2 flex flex-col sm:flex-row items-center gap-2">
          <a
            href={`https://www.linkedin.com/feed/?shareActive=true&text=${linkedInPostText}`}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white bg-[#0A66C2] hover:bg-[#004182] transition-colors"
          >
            <span>Post on LinkedIn</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <Button variant="ghost" size="sm" onClick={onClose} className="w-full sm:w-auto">
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}
