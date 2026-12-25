'use client';

import { Icons } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { api, rowsOf } from '@/lib/api';
import { loadServerMetrics, type ServerMetrics } from '@/lib/prometheus';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Empty, Metric, Notice, PageTitle, Panel } from './shell';

type AppStats = {
  name: string;
  live: number;
  vod: number;
  storage: number | null;
  viewers: number;
};

type ViewerStats = {
  totalRTMPWatchersCount?: number;
  totalHLSWatchersCount?: number;
  totalWebRTCWatchersCount?: number;
  totalDASHWatchersCount?: number;
};

function gb(bytes?: number | null) {
  if (!bytes) return '0';
  return (bytes / 1024 / 1024 / 1024).toFixed(1);
}

function bytes(value: number | null) {
  if (value == null) return '—';
  if (value >= 1024 * 1024 * 1024) return `${(value / 1024 / 1024 / 1024).toFixed(1)} GB`;
  if (value >= 1024 * 1024) return `${(value / 1024 / 1024).toFixed(0)} MB`;
  if (value >= 1024) return `${Math.round(value / 1024)} KB`;
  return `${Math.round(value)} B`;
}

function uptime(start: number | null) {
  if (!start) return '—';
  const seconds = Math.max(0, Math.floor(Date.now() / 1000 - start));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

function viewerTotal(stats: ViewerStats) {
  return (
    (stats.totalRTMPWatchersCount || 0) +
    (stats.totalHLSWatchersCount || 0) +
    (stats.totalWebRTCWatchersCount || 0) +
    (stats.totalDASHWatchersCount || 0)
  );
}

export function DashboardView() {
  const [apps, setApps] = useState<AppStats[]>([]);
  const [version, setVersion] = useState('');
  const [metrics, setMetrics] = useState<ServerMetrics | null>(null);
  const [cpu, setCpu] = useState('—');
  const [error, setError] = useState('');
  const prevCpu = useRef<{ seconds: number; at: number } | null>(null);

  async function loadAll() {
    try {
      const [info, ver, server] = await Promise.all([
        api<unknown>('/applications-info'),
        api<Record<string, unknown>>('/version').catch(() => ({}) as Record<string, unknown>),
        loadServerMetrics()
      ]);
      const rows = rowsOf(info);
      const next = await Promise.all(
        rows.map(async (app) => {
          const name = String(app.name || app.appName || '');
          const path = `/applications/${encodeURIComponent(name)}/broadcasts`;
          const [live, viewers] = await Promise.all([
            api<{ number?: number }>(`${path}/active-live-stream-count`).catch(() => ({ number: 0 })),
            api<ViewerStats>(`${path}/total-broadcast-statistics`).catch(() => ({}) as ViewerStats)
          ]);
          return {
            name,
            live: Number(live.number ?? app.liveStreamCount ?? app.liveStreams ?? 0),
            vod: Number(app.vodCount ?? 0),
            storage: app.storage != null ? Number(app.storage) : null,
            viewers: viewerTotal(viewers)
          };
        })
      );
      if (server.cpuSeconds != null) {
        const now = Date.now();
        const previous = prevCpu.current;
        if (previous && now > previous.at) {
          const used = ((server.cpuSeconds - previous.seconds) / ((now - previous.at) / 1000)) * 100;
          setCpu(`${Math.max(0, used).toFixed(0)}%`);
        } else {
          setCpu(`${server.cpuSeconds.toFixed(1)}s`);
        }
        prevCpu.current = { seconds: server.cpuSeconds, at: now };
      } else {
        setCpu('—');
      }
      setApps(next.filter((app) => app.name));
      setVersion(String(ver.versionName || ver.version || ''));
      setMetrics(server);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The server did not return system status.');
    }
  }

  useEffect(() => {
    loadAll();
    const timer = window.setInterval(loadAll, 8000);
    return () => window.clearInterval(timer);
  }, []);

  const live = apps.reduce((sum, app) => sum + app.live, 0);
  const viewers = apps.reduce((sum, app) => sum + app.viewers, 0);
  const alerts = metrics?.alerts || [];

  return (
    <div>
      <PageTitle
        kicker='Server'
        title=''
        action={
          <Button variant='outline' onClick={loadAll}>
            <Icons.refresh /> Refresh
          </Button>
        }
      />
      {error ? <div className='mb-4'><Notice tone='bad'>{error}</Notice></div> : null}
      {metrics?.scrapeUp === false ? (
        <div className='mb-4'>
          <Notice tone='warn'>
            Prometheus cannot scrape the media server. Live process metrics are shown from the server export.
          </Notice>
        </div>
      ) : null}
      <div className='grid gap-3 sm:grid-cols-2 xl:grid-cols-3'>
        <Metric label='Live streams' value={String(live)} hint='Broadcasting' />
        <Metric label='Viewers' value={String(viewers)} />
        <Metric label='Build' value={version || '—'} />
      </div>
      <div className='mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4'>
        <Metric label='Memory' value={bytes(metrics?.memoryBytes ?? null)} hint='Resident set' />
        <Metric label='Heap' value={bytes(metrics?.heapBytes ?? null)} hint='In use' />
        <Metric label='CPU' value={cpu} hint='Process' />
        <Metric label='Uptime' value={uptime(metrics?.startTime ?? null)} />
      </div>
      <div className='mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4'>
        <Metric label='Goroutines' value={metrics?.goroutines != null ? String(metrics.goroutines) : '—'} />
        <Metric label='Threads' value={metrics?.threads != null ? String(metrics.threads) : '—'} />
        <Metric label='Open files' value={metrics?.openFds != null ? String(metrics.openFds) : '—'} />
        <Metric
          label='HTTP requests'
          value={metrics ? String(metrics.httpTotal) : '—'}
          hint={metrics ? `${metrics.httpErrors} errors` : undefined}
        />
      </div>
      <Panel className='mt-6 overflow-hidden'>
        <div className='border-border flex items-center justify-between border-b px-4 py-3'>
          <h2 className='text-sm font-medium'>Alerts</h2>
          <span className='text-muted-foreground font-mono text-[11px] tracking-wide uppercase'>
            {alerts.length ? `${alerts.length} active` : 'Clear'}
          </span>
        </div>
        {alerts.length ? (
          <ul className='divide-border divide-y'>
            {alerts.map((alert, index) => {
              const name = alert.labels.alertname || 'Alert';
              const detail = alert.annotations.summary || alert.annotations.description || alert.state;
              return (
                <li key={`${name}-${index}`} className='flex items-start gap-3 px-4 py-3'>
                  <Icons.warning className='text-chart-2 mt-0.5 size-4 shrink-0' />
                  <div className='min-w-0'>
                    <p className='text-sm font-medium'>{name}</p>
                    <p className='text-muted-foreground mt-0.5 text-sm'>{detail}</p>
                  </div>
                  <span className='text-muted-foreground ml-auto shrink-0 font-mono text-[11px] uppercase'>{alert.state}</span>
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty>No active alerts.</Empty>
        )}
      </Panel>
      <Panel className='mt-6 overflow-hidden'>
        <div className='border-border flex items-center justify-between border-b px-4 py-3'>
          <h2 className='text-sm font-medium'>Applications</h2>
          <Link href='/applications/' className='text-primary text-sm'>
            Manage
          </Link>
        </div>
        <table className='w-full text-sm'>
          <thead className='text-muted-foreground text-left font-mono text-[11px] tracking-wide uppercase'>
            <tr>
              <th className='px-4 py-2 font-normal'>Name</th>
              <th className='px-4 py-2 font-normal'>Live streams</th>
              <th className='px-4 py-2 font-normal'>VoD</th>
              <th className='px-4 py-2 font-normal'>Viewers</th>
              <th className='px-4 py-2 font-normal'>Storage</th>
            </tr>
          </thead>
          <tbody>
            {apps.map((app) => (
              <tr key={app.name} className='border-border border-t'>
                <td className='px-4 py-2.5'>
                  <Link href={`/applications/?name=${encodeURIComponent(app.name)}`} className='hover:text-primary'>
                    {app.name}
                  </Link>
                </td>
                <td className='px-4 py-2.5 tabular-nums'>{String(app.live)}</td>
                <td className='px-4 py-2.5 tabular-nums'>{String(app.vod)}</td>
                <td className='px-4 py-2.5 tabular-nums'>{String(app.viewers)}</td>
                <td className='px-4 py-2.5 tabular-nums'>{app.storage != null ? gb(app.storage) + ' GB' : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {apps.length === 0 ? <p className='text-muted-foreground px-4 py-6 text-sm'>No application stats yet.</p> : null}
      </Panel>
    </div>
  );
}
