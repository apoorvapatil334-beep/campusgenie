import { AlertCircle, CheckCircle2, Database, Loader2, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { checkMongoHealth, type MongoHealthResult } from '../../services/mongoService.ts';
import { Button } from './Button.tsx';
import { Surface } from './Surface.tsx';

export function MongoStatusBanner({ compact = false }: { compact?: boolean }) {
  const [health, setHealth] = useState<MongoHealthResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [networkError, setNetworkError] = useState<string | null>(null);

  const runCheck = useCallback(async () => {
    setLoading(true);
    setNetworkError(null);
    try {
      const result = await checkMongoHealth();
      setHealth(result);
    } catch (err) {
      setHealth(null);
      setNetworkError(err instanceof Error ? err.message : 'Unable to reach /api/health');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void runCheck();
  }, [runCheck]);

  const isConnected = Boolean(health?.ok);
  const exactError = networkError || (!isConnected ? health?.error || health?.message : null);

  return (
    <Surface padding={compact ? 'sm' : 'md'}>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div
            aria-hidden="true"
            className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 border ${
              loading
                ? 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500'
                : isConnected
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-400'
                  : 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-900 text-red-700 dark:text-red-400'
            }`}
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : isConnected ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : (
              <AlertCircle className="h-4 w-4" />
            )}
          </div>

          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                {loading
                  ? 'Checking MongoDB Atlas connection...'
                  : isConnected
                    ? 'MongoDB Connected'
                    : 'MongoDB Connection Error'}
              </span>
              {health?.database && (
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  · {health.database}
                  {typeof health.responseTimeMs === 'number' ? ` · ${health.responseTimeMs} ms` : ''}
                </span>
              )}
            </div>

            {isConnected && health?.counts ? (
              <p className="text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                Collections synced: users ({health.counts.users}) · notices ({health.counts.notices}) · timetable ({health.counts.timetable}) · campus_info ({health.counts.campus_info})
              </p>
            ) : exactError ? (
              <p className="text-xs text-red-700 dark:text-red-300 break-words">
                {exactError}
              </p>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Verifying server connectivity via /api/health...
              </p>
            )}
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          loading={loading}
          onClick={() => void runCheck()}
          className="shrink-0"
        >
          {!loading && (isConnected ? <RefreshCw className="h-3.5 w-3.5" /> : <Database className="h-3.5 w-3.5" />)}
          <span>{loading ? 'Checking...' : 'Test Connection'}</span>
        </Button>
      </div>
    </Surface>
  );
}
