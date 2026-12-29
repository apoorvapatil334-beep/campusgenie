import { AlertCircle, CheckCircle2, Clock, Loader2, RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
import type { ServiceConnectionResult } from '../../services/connectionService.ts';
import { Button } from '../ui/Button.tsx';
import { Surface } from '../ui/Surface.tsx';

export function MongoAtlasIcon() {
  return (
    <div
      aria-hidden="true"
      className="h-10 w-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 flex items-center justify-center shrink-0 text-emerald-700 dark:text-emerald-400"
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current">
        <path d="M12.35 2.2c-.2-.25-.5-.25-.7 0-.55.7-4.65 5.95-4.65 10.65 0 3.7 2.2 6.35 4.4 7.55l.3 1.45c.05.2.22.35.43.35s.38-.15.43-.35l.3-1.45c2.2-1.2 4.4-3.85 4.4-7.55 0-4.7-4.1-9.95-4.51-10.65zm-.35 16.4c-.3-.2-.45-.45-.45-.85V7.9c0-.25.2-.45.45-.45s.45.2.45.45v9.85c0 .4-.15.65-.45.85z" />
      </svg>
    </div>
  );
}

export function PineconeIcon() {
  return (
    <div
      aria-hidden="true"
      className="h-10 w-10 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-900 flex items-center justify-center shrink-0 text-indigo-700 dark:text-indigo-400"
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <polygon points="12 2 19 7 19 17 12 22 5 17 5 7 12 2" />
        <line x1="12" y1="2" x2="12" y2="22" />
        <line x1="5" y1="7" x2="19" y2="17" />
        <line x1="19" y1="7" x2="5" y2="17" />
      </svg>
    </div>
  );
}

function formatTestedTimestamp(iso: string | null): string {
  if (!iso) return 'Not tested yet';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'Not tested yet';
  return parsed.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function StatusIndicator({ status }: { status: ServiceConnectionResult['status'] }) {
  if (status === 'TESTING') {
    return (
      <span className="inline-flex items-center gap-2 text-xs font-semibold text-blue-700 dark:text-blue-300 whitespace-nowrap shrink-0">
        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        <span>TESTING</span>
      </span>
    );
  }

  if (status === 'CONNECTED') {
    return (
      <span className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap shrink-0">
        <span className="h-2.5 w-2.5 rounded-full bg-emerald-600 dark:bg-emerald-500" aria-hidden="true" />
        <span>CONNECTED</span>
      </span>
    );
  }

  if (status === 'CONNECTION FAILED') {
    return (
      <span className="inline-flex items-center gap-2 text-xs font-semibold text-red-700 dark:text-red-400 whitespace-nowrap shrink-0">
        <span className="h-2.5 w-2.5 rounded-full bg-red-600 dark:bg-red-500" aria-hidden="true" />
        <span>CONNECTION FAILED</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
      <span className="h-2.5 w-2.5 rounded-full bg-slate-400 dark:bg-slate-600" aria-hidden="true" />
      <span>NOT TESTED</span>
    </span>
  );
}

interface ServiceConnectionCardProps {
  result: ServiceConnectionResult;
  targetLabel: string;
  description: string;
  icon: ReactNode;
  isTesting: boolean;
  onTest: () => void;
}

export function ServiceConnectionCard({
  result,
  targetLabel,
  description,
  icon,
  isTesting,
  onTest,
}: ServiceConnectionCardProps) {
  const effectiveStatus = isTesting ? 'TESTING' : result.status;
  const isConnected = effectiveStatus === 'CONNECTED';
  const isFailed = effectiveStatus === 'CONNECTION FAILED';

  return (
    <Surface className="flex flex-col justify-between gap-5 h-full">
      <div className="space-y-5">
        {/* Card Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            {icon}
            <div className="min-w-0">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                {result.name}
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {description}
              </p>
            </div>
          </div>
          <StatusIndicator status={effectiveStatus} />
        </div>

        {/* Key Connection Telemetry Rows */}
        <dl className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800 text-sm">
          <div className="py-2.5 flex items-center justify-between gap-4">
            <dt className="text-slate-500 dark:text-slate-400">{targetLabel}</dt>
            <dd className="font-mono text-xs font-medium text-slate-900 dark:text-slate-100 truncate max-w-[220px]">
              {result.targetName}
            </dd>
          </div>
          <div className="py-2.5 flex items-center justify-between gap-4">
            <dt className="text-slate-500 dark:text-slate-400">Response Time</dt>
            <dd className="font-mono tabular-nums text-xs font-medium text-slate-900 dark:text-slate-100">
              {result.responseTimeMs !== null ? `${result.responseTimeMs} ms` : '—'}
            </dd>
          </div>
          <div className="py-2.5 flex items-center justify-between gap-4">
            <dt className="text-slate-500 dark:text-slate-400">Last Tested</dt>
            <dd className="font-mono tabular-nums text-xs text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
              <span>{formatTestedTimestamp(result.testedAt)}</span>
            </dd>
          </div>
          {result.service === 'mongodb' && result.mongoDetails && isConnected && (
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">Cluster Verification</dt>
              <dd className="font-mono tabular-nums text-xs text-slate-700 dark:text-slate-300">
                Ping OK
                {typeof result.mongoDetails.collectionCount === 'number'
                  ? ` · ${result.mongoDetails.collectionCount} collections`
                  : ''}
              </dd>
            </div>
          )}
          {result.service === 'pinecone' && result.pineconeStats && isConnected && (
            <>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500 dark:text-slate-400">Indexed Vectors</dt>
                <dd className="font-mono tabular-nums text-xs font-medium text-slate-900 dark:text-slate-100">
                  {result.pineconeStats.totalRecordCount.toLocaleString()}
                  {typeof result.pineconeStats.namespaceCount === 'number'
                    ? ` · ${result.pineconeStats.namespaceCount} namespaces`
                    : ''}
                </dd>
              </div>
              {(result.pineconeStats.dimension || result.pineconeStats.metric) && (
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">Index Spec</dt>
                  <dd className="font-mono tabular-nums text-xs text-slate-700 dark:text-slate-300">
                    {result.pineconeStats.dimension ? `${result.pineconeStats.dimension} dims` : 'Configured'}
                    {result.pineconeStats.metric ? ` · ${result.pineconeStats.metric}` : ''}
                  </dd>
                </div>
              )}
            </>
          )}
        </dl>

        {/* Feedback / Error Region */}
        {isFailed && result.error && (
          <div
            role="alert"
            className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-start gap-2.5"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-semibold">{result.message}</p>
              <p className="leading-relaxed">{result.error}</p>
            </div>
          </div>
        )}

        {isConnected && (
          <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300 flex items-start gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="leading-relaxed">{result.message}</p>
          </div>
        )}

        {!isConnected && !isFailed && (
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {isTesting
              ? `Verifying ${result.name} connectivity from the Express backend...`
              : result.message}
          </p>
        )}
      </div>

      {/* Action Footer */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {result.configured ? 'Backend env configured' : 'Env configuration missing'}
        </span>
        <Button
          type="button"
          variant={isFailed ? 'outline' : 'primary'}
          size="sm"
          loading={isTesting}
          onClick={onTest}
        >
          {!isTesting && <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
          <span>
            {isTesting
              ? 'Testing...'
              : isFailed
                ? 'Retry Connection'
                : 'Test Connection'}
          </span>
        </Button>
      </div>
    </Surface>
  );
}
