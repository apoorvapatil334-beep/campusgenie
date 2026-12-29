import { AlertCircle, CheckCircle2, Loader2, Play, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  getAdminConnectionsStatus,
  testMongoDbConnection,
  testPineconeDbConnection,
  type ConnectionsStatusSnapshot,
  type ServiceConnectionResult,
} from '../../services/connectionService.ts';
import { Button } from '../ui/Button.tsx';
import { SectionHeader, Surface } from '../ui/Surface.tsx';
import {
  MongoAtlasIcon,
  PineconeIcon,
  ServiceConnectionCard,
} from './ServiceConnectionCard.tsx';

const DEFAULT_MONGO: ServiceConnectionResult = {
  service: 'mongodb',
  name: 'MongoDB Atlas',
  targetName: 'campusgenie',
  configured: false,
  status: 'NOT TESTED',
  responseTimeMs: null,
  testedAt: null,
  message: 'Click Test Connection to verify MongoDB Atlas availability.',
  error: null,
};

const DEFAULT_PINECONE: ServiceConnectionResult = {
  service: 'pinecone',
  name: 'Pinecone Vector Database',
  targetName: 'campusgenie-knowledge',
  configured: false,
  status: 'NOT TESTED',
  responseTimeMs: null,
  testedAt: null,
  message: 'Click Test Connection to verify Pinecone index availability.',
  error: null,
};

export function DatabaseServicesSection() {
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [mongoResult, setMongoResult] = useState<ServiceConnectionResult>(DEFAULT_MONGO);
  const [pineconeResult, setPineconeResult] = useState<ServiceConnectionResult>(DEFAULT_PINECONE);
  const [testingMongo, setTestingMongo] = useState(false);
  const [testingPinecone, setTestingPinecone] = useState(false);
  const [testingAll, setTestingAll] = useState(false);
  const [bannerMessage, setBannerMessage] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);

  const loadStatus = useCallback(async () => {
    setLoadingStatus(true);
    setFetchError(null);
    try {
      const snapshot: ConnectionsStatusSnapshot = await getAdminConnectionsStatus();
      setMongoResult(snapshot.services.mongodb);
      setPineconeResult(snapshot.services.pinecone);
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : 'Unable to fetch service connection status.');
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleTestMongo = async (): Promise<ServiceConnectionResult | null> => {
    setTestingMongo(true);
    setBannerMessage(null);
    try {
      const res = await testMongoDbConnection();
      setMongoResult(res.service);
      setBannerMessage({
        kind: res.ok ? 'success' : 'error',
        text: res.ok
          ? `MongoDB Atlas connected in ${res.service.responseTimeMs ?? 0} ms.`
          : `MongoDB Atlas connection failed: ${res.service.error || res.service.message}`,
      });
      return res.service;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to test MongoDB Atlas connection.';
      const failed: ServiceConnectionResult = {
        ...mongoResult,
        status: 'CONNECTION FAILED',
        testedAt: new Date().toISOString(),
        message: 'MongoDB Atlas request error.',
        error: msg,
      };
      setMongoResult(failed);
      setBannerMessage({ kind: 'error', text: msg });
      return failed;
    } finally {
      setTestingMongo(false);
    }
  };

  const handleTestPinecone = async (): Promise<ServiceConnectionResult | null> => {
    setTestingPinecone(true);
    setBannerMessage(null);
    try {
      const res = await testPineconeDbConnection();
      setPineconeResult(res.service);
      setBannerMessage({
        kind: res.ok ? 'success' : 'error',
        text: res.ok
          ? `Pinecone index connected in ${res.service.responseTimeMs ?? 0} ms.`
          : `Pinecone connection failed: ${res.service.error || res.service.message}`,
      });
      return res.service;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to test Pinecone connection.';
      const failed: ServiceConnectionResult = {
        ...pineconeResult,
        status: 'CONNECTION FAILED',
        testedAt: new Date().toISOString(),
        message: 'Pinecone request error.',
        error: msg,
      };
      setPineconeResult(failed);
      setBannerMessage({ kind: 'error', text: msg });
      return failed;
    } finally {
      setTestingPinecone(false);
    }
  };

  const handleTestAllConnections = async () => {
    setTestingAll(true);
    setTestingMongo(true);
    setTestingPinecone(true);
    setBannerMessage(null);
    setFetchError(null);

    try {
      const [mongoOutcome, pineconeOutcome] = await Promise.allSettled([
        testMongoDbConnection(),
        testPineconeDbConnection(),
      ]);

      let nextMongo: ServiceConnectionResult;
      if (mongoOutcome.status === 'fulfilled') {
        nextMongo = mongoOutcome.value.service;
      } else {
        const msg =
          mongoOutcome.reason instanceof Error
            ? mongoOutcome.reason.message
            : 'Failed to reach MongoDB test endpoint.';
        nextMongo = {
          ...mongoResult,
          status: 'CONNECTION FAILED',
          testedAt: new Date().toISOString(),
          message: 'MongoDB Atlas request error.',
          error: msg,
        };
      }

      let nextPinecone: ServiceConnectionResult;
      if (pineconeOutcome.status === 'fulfilled') {
        nextPinecone = pineconeOutcome.value.service;
      } else {
        const msg =
          pineconeOutcome.reason instanceof Error
            ? pineconeOutcome.reason.message
            : 'Failed to reach Pinecone test endpoint.';
        nextPinecone = {
          ...pineconeResult,
          status: 'CONNECTION FAILED',
          testedAt: new Date().toISOString(),
          message: 'Pinecone request error.',
          error: msg,
        };
      }

      setMongoResult(nextMongo);
      setPineconeResult(nextPinecone);

      const failures: string[] = [];
      if (nextMongo.status !== 'CONNECTED') failures.push('MongoDB Atlas');
      if (nextPinecone.status !== 'CONNECTED') failures.push('Pinecone Vector Database');

      if (failures.length === 0) {
        setBannerMessage({
          kind: 'success',
          text: 'All database and vector services connected successfully.',
        });
      } else {
        setBannerMessage({
          kind: 'error',
          text: `Connection check incomplete. Failed service${failures.length > 1 ? 's' : ''}: ${failures.join(' and ')}.`,
        });
      }
    } finally {
      setTestingMongo(false);
      setTestingPinecone(false);
      setTestingAll(false);
    }
  };

  const anyTesting = testingAll || testingMongo || testingPinecone;
  const bothConnected =
    mongoResult.status === 'CONNECTED' && pineconeResult.status === 'CONNECTED';
  const failedServices: string[] = [];
  if (mongoResult.status === 'CONNECTION FAILED') failedServices.push('MongoDB Atlas');
  if (pineconeResult.status === 'CONNECTION FAILED') failedServices.push('Pinecone');

  let overallLabel = 'Not Tested';
  let overallTone = 'text-slate-600 dark:text-slate-300';
  if (anyTesting) {
    overallLabel = 'Testing Connections...';
    overallTone = 'text-blue-700 dark:text-blue-300';
  } else if (bothConnected) {
    overallLabel = 'All Services Connected';
    overallTone = 'text-emerald-700 dark:text-emerald-400';
  } else if (failedServices.length === 2) {
    overallLabel = 'All Connections Failed';
    overallTone = 'text-red-700 dark:text-red-400';
  } else if (failedServices.length === 1) {
    overallLabel = `Failed: ${failedServices[0]}`;
    overallTone = 'text-red-700 dark:text-red-400';
  } else if (mongoResult.status === 'CONNECTED' || pineconeResult.status === 'CONNECTED') {
    overallLabel = 'Partially Verified';
    overallTone = 'text-slate-800 dark:text-slate-200';
  }

  return (
    <div className="space-y-6">
      <Surface>
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <SectionHeader
            title="Database & AI Services"
            subtitle="Verify live server connectivity to MongoDB Atlas and Pinecone vector storage. Credentials are validated strictly on the Express backend."
          />
          <div className="flex items-center gap-3 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => void loadStatus()}
              disabled={anyTesting || loadingStatus}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Refresh</span>
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              loading={testingAll}
              disabled={anyTesting || loadingStatus}
              onClick={() => void handleTestAllConnections()}
            >
              {!testingAll && <Play className="h-4 w-4" aria-hidden="true" />}
              <span>TEST ALL CONNECTIONS</span>
            </Button>
          </div>
        </div>

        {/* Overall Status Summary Bar */}
        <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2.5">
            <span className="text-slate-500 dark:text-slate-400">Overall Service Health:</span>
            <span className={`inline-flex items-center gap-2 font-semibold ${overallTone}`}>
              {anyTesting && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
              {!anyTesting && bothConnected && (
                <span className="h-2 w-2 rounded-full bg-emerald-600 dark:bg-emerald-500" aria-hidden="true" />
              )}
              {!anyTesting && failedServices.length > 0 && (
                <span className="h-2 w-2 rounded-full bg-red-600 dark:bg-red-500" aria-hidden="true" />
              )}
              {!anyTesting && !bothConnected && failedServices.length === 0 && (
                <span className="h-2 w-2 rounded-full bg-slate-400 dark:bg-slate-600" aria-hidden="true" />
              )}
              <span>{overallLabel}</span>
            </span>
          </div>
          <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            MongoDB: {mongoResult.status} · Pinecone: {pineconeResult.status}
          </span>
        </div>
      </Surface>

      {fetchError && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-4"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{fetchError}</span>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => void loadStatus()}>
            Retry
          </Button>
        </div>
      )}

      {bannerMessage && (
        <div
          role={bannerMessage.kind === 'error' ? 'alert' : 'status'}
          className={`p-4 rounded-xl border text-xs flex items-center justify-between gap-4 ${
            bannerMessage.kind === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300'
              : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900 text-red-700 dark:text-red-300'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {bannerMessage.kind === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{bannerMessage.text}</span>
          </div>
          {bannerMessage.kind === 'error' && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleTestAllConnections()}
              disabled={anyTesting}
            >
              Retry All
            </Button>
          )}
        </div>
      )}

      {loadingStatus ? (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {[0, 1].map((idx) => (
            <Surface key={idx} className="space-y-4">
              <div className="h-10 bg-slate-100 dark:bg-slate-800 rounded-lg animate-pulse" />
              <div className="h-24 bg-slate-100 dark:bg-slate-800 rounded-lg animate-pulse" />
              <div className="h-9 bg-slate-100 dark:bg-slate-800 rounded-lg animate-pulse" />
            </Surface>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-stretch">
          <ServiceConnectionCard
            result={mongoResult}
            targetLabel="Database Name"
            description="Primary operational document store checked via native database ping command."
            icon={<MongoAtlasIcon />}
            isTesting={testingMongo}
            onTest={() => void handleTestMongo()}
          />
          <ServiceConnectionCard
            result={pineconeResult}
            targetLabel="Index Name"
            description="Vector embeddings index checked via index availability and live index statistics."
            icon={<PineconeIcon />}
            isTesting={testingPinecone}
            onTest={() => void handleTestPinecone()}
          />
        </div>
      )}
    </div>
  );
}
