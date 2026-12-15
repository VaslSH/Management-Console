'use client';

import { Icons } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { api, rowsOf } from '@/lib/api';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { act } from './feedback';
import { Metric, Notice, PageTitle, Panel } from './shell';

type Resources = {
  processCpuCores?: number;
  goHeapInUseBytes?: number;
  goGoroutines?: number;
  networkReceiveBytesPerSecond?: number;
  networkTransmitBytesPerSecond?: number;
  gcPauseSecondsPerSecond?: number;
  gcCyclesPerSecond?: number;
  httpRequestsTotal?: number;
  httpRequestsPerSecond?: number;
};

type PrometheusResult = {
  status?: string;
  error?: string;
  data?: {
    resultType?: string;
    result?: Array<{
      metric?: Record<string, string>;
      value?: [number, string];
    }>;
  };
};

const PROMETHEUS_QUERIES: Record<keyof Resources, string> = {
  processCpuCores: 'rate(process_cpu_seconds_total[5m])',
  goHeapInUseBytes: 'go_memstats_heap_inuse_bytes',
  goGoroutines: 'go_goroutines',
  networkReceiveBytesPerSecond: 'rate(process_network_receive_bytes_total[5m])',
  networkTransmitBytesPerSecond: 'rate(process_network_transmit_bytes_total[5m])',
  gcPauseSecondsPerSecond: 'rate(go_gc_duration_seconds_sum[5m])',
  gcCyclesPerSecond: 'rate(go_gc_duration_seconds_count[5m])',
  httpRequestsTotal: 'sum(http_requests_total)',
  httpRequestsPerSecond: 'sum(rate(http_requests_total[5m]))'
};

async function prometheusQuery(query: string): Promise<PrometheusResult> {
  const url = `/prometheus/api/v1/query?query=${encodeURIComponent(query)}`;

  try {
    const response = await fetch(url, {
      cache: 'no-store',
      credentials: 'include'
    });
    const result = (await response.json()) as PrometheusResult;
    if (!response.ok) {
      throw new Error(result.error || `HTTP ${response.status}`);
    }

    if (result.status && result.status !== 'success') {
      throw new Error(result.error || 'Prometheus query failed');
    }

    return result;
  } catch (error) {
    console.error('[PROM] FAILED:', query, error);
    throw error;
  }
}

function firstValue(result: PrometheusResult): number | undefined {
  const raw = result.data?.result?.[0]?.value?.[1];

  if (raw == null) {
    console.warn('[PROM] Empty result:', result);
    return undefined;
  }

  const value = Number(raw);
  return Number.isFinite(value) ? value : undefined;
}

async function loadPrometheusResources(): Promise<Resources> {
  const entries = Object.entries(PROMETHEUS_QUERIES) as [keyof Resources, string][];

  const results = await Promise.all(
    entries.map(async ([key, query]) => {
      try {
        const result = await prometheusQuery(query);
        const value = firstValue(result);
        return [key, value] as const;
      } catch (error) {
        console.error(`[PROM] ${key} failed:`, error);
        return [key, undefined] as const;
      }
    })
  );

  const resources: Resources = {};

  for (const [key, value] of results) {
    resources[key] = value;
  }
  return resources;
}

function gb(bytes?: number) {
  if (bytes == null || !Number.isFinite(bytes)) return '—';
  return (bytes / 1024 / 1024 / 1024).toFixed(2);
}

function formatRate(value?: number) {
  if (value == null || !Number.isFinite(value)) return '—';

  if (value >= 1024 * 1024) {
    return `${(value / 1024 / 1024).toFixed(2)} MB/s`;
  }

  if (value >= 1024) {
    return `${(value / 1024).toFixed(1)} KB/s`;
  }

  return `${value.toFixed(0)} B/s`;
}

function formatCount(value?: number) {
  if (value == null || !Number.isFinite(value)) return '—';
  return Math.round(value).toLocaleString();
}

export function DashboardView() {
  const [resources, setResources] = useState<Resources | null>(null);
  const [apps, setApps] = useState<Record<string, unknown>[]>([]);
  const [version, setVersion] = useState('');
  const [license, setLicense] = useState<{
    type: string;
    end: string;
    days: string;
  } | null>(null);
  const [shutdown, setShutdown] = useState(false);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState('');

  const [refreshing, setRefreshing] = useState(false);

  const loadAll = useCallback(async () => {
    setRefreshing(true);

    try {
      const [prometheusResources, info, ver, licence] = await Promise.all([
        loadPrometheusResources(),
        api<unknown>('/applications-info'),
        api<Record<string, unknown>>('/version').catch((): Record<string, unknown> => ({})),
        api<Record<string, unknown>>('/last-licence-status').catch(
          (): Record<string, unknown> => ({})
        )
      ]);
      setResources(prometheusResources);
      setApps(rowsOf(info));
      setVersion(String(ver.versionName || ver.version || ''));

      const endValue = licence.endDate;
      const parsedEnd =
        typeof endValue === 'number' ? endValue : Date.parse(String(endValue || ''));

      const endTime = parsedEnd > 0 && parsedEnd < 1e12 ? parsedEnd * 1000 : parsedEnd;

      const days =
        endTime && !Number.isNaN(endTime) ? Math.ceil((endTime - Date.now()) / 86400000) : null;

      setLicense({
        type: String(licence.type || licence.status || ''),
        end: endTime && !Number.isNaN(endTime) ? new Date(endTime).toLocaleDateString() : '',
        days: days == null ? '' : String(days)
      });

      const names = rowsOf(info)
        .map((app) => String(app.name || app.appName || ''))
        .filter(Boolean)
        .join(',');
      if (names) {
        const closed = await api<{ success?: boolean }>(
          `/shutdown-proper-status?appNames=${encodeURIComponent(names)}`
        ).catch((error) => {
          console.error('[DASHBOARD] Shutdown check failed:', error);
          return { success: true };
        });
        setShutdown(closed.success === false);
      } else {
        setShutdown(false);
      }

      setLastUpdated(new Date().toLocaleTimeString());
      setError('');
    } catch (err) {
      console.error('[DASHBOARD] REFRESH FAILED:', err);

      setError(err instanceof Error ? err.message : 'The server did not return system status.');
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- initial async data load + polling
    void loadAll();

    const timer = window.setInterval(() => {
      void loadAll();
    }, 8000);

    return () => {
      window.clearInterval(timer);
    };
  }, [loadAll]);

  return (
    <div>
      <PageTitle
        kicker='Server'
        title=''
        action={
          <Button variant='outline' onClick={() => void loadAll()} disabled={refreshing}>
            <Icons.refresh /> Refresh
          </Button>
        }
      />

      <div className='text-muted-foreground mb-3 text-xs'>
        {lastUpdated
          ? `Last updated: ${lastUpdated} · Auto refresh: 8 seconds`
          : 'Loading server metrics...'}
      </div>

      {error && (
        <div className='mb-4'>
          <Notice tone='bad'>{error}</Notice>
        </div>
      )}

      {shutdown && (
        <div className='mb-4'>
          <Notice
            tone='warn'
            action={
              <Button
                variant='outline'
                onClick={async () => {
                  const names = apps
                    .map((app) => String(app.name || app.appName || ''))
                    .filter(Boolean)
                    .join(',');

                  const outcome = await act(
                    () => api(`/shutdown-properly?appNames=${encodeURIComponent(names)}`),
                    {
                      ok: 'Shutdown marked as clean.',
                      fail: 'The shutdown status was not updated.'
                    }
                  );

                  if (outcome.ok) setShutdown(false);
                }}
              >
                Mark resolved
              </Button>
            }
          >
            <span className='block font-medium'>Unclean shutdown</span>
            <span className='text-muted-foreground'>
              The last shutdown was not clean. Review the logs, then mark this server as shut down
              properly.
            </span>
          </Notice>
        </div>
      )}

      <div className='grid gap-3 sm:grid-cols-2 xl:grid-cols-4'>
        <Metric
          label='Process CPU'
          value={
            resources?.processCpuCores == null
              ? '—'
              : `${resources.processCpuCores.toFixed(2)} cores`
          }
        />

        <Metric label='Go heap in use' value={`${gb(resources?.goHeapInUseBytes)} GB`} />

        <Metric label='Goroutines' value={formatCount(resources?.goGoroutines)} />

        <Metric label='HTTP requests total' value={formatCount(resources?.httpRequestsTotal)} />

        <Metric
          label='HTTP requests/s'
          value={
            resources?.httpRequestsPerSecond == null
              ? '—'
              : resources.httpRequestsPerSecond.toFixed(2)
          }
        />

        <Metric
          label='Network received'
          value={formatRate(resources?.networkReceiveBytesPerSecond)}
        />

        <Metric label='Network sent' value={formatRate(resources?.networkTransmitBytesPerSecond)} />

        <Metric
          label='GC pause rate'
          value={
            resources?.gcPauseSecondsPerSecond == null
              ? '—'
              : `${(resources.gcPauseSecondsPerSecond * 1000).toFixed(2)} ms/s`
          }
        />

        <Metric
          label='GC cycles/s'
          value={
            resources?.gcCyclesPerSecond == null ? '—' : resources.gcCyclesPerSecond.toFixed(3)
          }
        />

        <Metric
          label='Build'
          value={version || '—'}
          hint={
            license?.type
              ? `${license.type}${license.end ? ` until ${license.end}` : ''}${license.days ? ` · ${license.days} days` : ''}`
              : 'No license reported'
          }
        />
      </div>

      <Panel className='mt-6 overflow-hidden'>
        <div className='border-border flex items-center justify-between border-b px-4 py-3'>
          <h2 className='text-sm font-medium'>Applications</h2>
          <Link href='/applications/' className='text-primary text-sm'>
            Manage
          </Link>
        </div>

        <div className='overflow-x-auto'>
          <table className='w-full text-sm'>
            <thead className='text-muted-foreground text-left font-mono text-[11px] tracking-wide uppercase'>
              <tr>
                <th className='px-4 py-2 font-normal'>Name</th>
                <th className='px-4 py-2 font-normal'>Live</th>
                <th className='px-4 py-2 font-normal'>VoD</th>
                <th className='px-4 py-2 font-normal'>Storage</th>
              </tr>
            </thead>
            <tbody>
              {apps.map((app, index) => {
                const name = String(app.name || app.appName || '');

                return (
                  <tr key={name || index} className='border-border border-t'>
                    <td className='px-4 py-2.5'>
                      <Link
                        href={`/applications/?name=${encodeURIComponent(name)}`}
                        className='hover:text-primary'
                      >
                        {name}
                      </Link>
                    </td>
                    <td className='px-4 py-2.5 tabular-nums'>
                      {String(app.liveStreamCount ?? app.liveStreams ?? '—')}
                    </td>
                    <td className='px-4 py-2.5 tabular-nums'>{String(app.vodCount ?? '—')}</td>
                    <td className='px-4 py-2.5 tabular-nums'>
                      {app.storage != null ? `${gb(Number(app.storage))} GB` : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {apps.length === 0 && (
          <p className='text-muted-foreground px-4 py-6 text-sm'>No application stats yet.</p>
        )}
      </Panel>
    </div>
  );
}
