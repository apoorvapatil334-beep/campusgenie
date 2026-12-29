import { Loader2, Pause, Play, Square, Volume2 } from 'lucide-react';
import type { SpeechPlaybackStatus } from '../../hooks/useSpeechSynthesis.ts';

export function VoicePlaybackControls({
  isActive,
  status,
  onPlay,
  onPause,
  onResume,
  onStop,
  compact = false,
  playLabel = 'Listen',
  engineLabel,
}: {
  isActive: boolean;
  status: SpeechPlaybackStatus;
  onPlay: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  compact?: boolean;
  playLabel?: string;
  engineLabel?: string | null;
}) {
  const effectiveStatus: SpeechPlaybackStatus = isActive ? status : 'idle';
  const btnPadding = compact ? 'px-2 py-1 text-[11px]' : 'px-3 py-1.5 text-xs';

  if (effectiveStatus === 'idle') {
    return (
      <button
        type="button"
        onClick={onPlay}
        className={`inline-flex items-center gap-1.5 rounded-md font-medium transition-colors cursor-pointer ${
          compact
            ? 'text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            : 'border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400'
        } ${btnPadding}`}
        aria-label={playLabel}
      >
        <Volume2 className="h-3.5 w-3.5 shrink-0" />
        <span>{playLabel}</span>
      </button>
    );
  }

  return (
    <div className="inline-flex flex-wrap items-center gap-1.5">
      {effectiveStatus === 'loading' && (
        <span
          className={`inline-flex items-center gap-1.5 rounded-md border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-medium ${btnPadding}`}
        >
          <Loader2 className="h-3 w-3 animate-spin" />
          <span>Preparing voice...</span>
        </span>
      )}

      {effectiveStatus === 'playing' && (
        <button
          type="button"
          onClick={onPause}
          className={`inline-flex items-center gap-1 rounded-md border border-blue-300 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 font-medium transition-colors cursor-pointer ${btnPadding}`}
          aria-label="Pause playback"
        >
          <Pause className="h-3 w-3 shrink-0" />
          <span>Pause</span>
        </button>
      )}

      {effectiveStatus === 'paused' && (
        <button
          type="button"
          onClick={onResume}
          className={`inline-flex items-center gap-1 rounded-md border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 font-medium transition-colors cursor-pointer ${btnPadding}`}
          aria-label="Resume playback"
        >
          <Play className="h-3 w-3 shrink-0" />
          <span>Resume</span>
        </button>
      )}

      <button
        type="button"
        onClick={onStop}
        className={`inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-red-600 hover:border-red-400 dark:hover:text-red-400 font-medium transition-colors cursor-pointer ${btnPadding}`}
        aria-label="Stop playback"
      >
        <Square className="h-3 w-3 shrink-0" />
        <span>Stop</span>
      </button>

      {!compact && engineLabel && (
        <span className="text-[11px] text-slate-500 dark:text-slate-400 ml-1">
          {engineLabel}
        </span>
      )}
    </div>
  );
}
