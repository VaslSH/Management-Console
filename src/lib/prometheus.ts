type PromResponse<T> = {
  status?: string;
  data?: T;
};

type PromSample = {
  metric: Record<string, string>;
  value: [number, string];
};

type PromVector = {
  resultType?: string;
  result?: PromSample[];
};

type PromTarget = {
  health?: string;
  lastError?: string;
  scrapeUrl?: string;
};

type PromTargets = {
  activeTargets?: PromTarget[];
};

export type PromAlert = {
  labels: Record<string, string>;
  annotations: Record<string, string>;
  state: string;
  activeAt?: string;
  value?: string;
};

type PromAlerts = {
  alerts?: PromAlert[];
};

export type HttpRouteStat = {
  method: string;
  path: string;
  status: string;
  count: number;
};

export type ServerMetrics = {
  scrapeUp: boolean | null;
  scrapeError: string;
  source: 'prometheus' | 'metrics' | '';
  goroutines: number | null;
  threads: number | null;
  memoryBytes: number | null;
  heapBytes: number | null;
  cpuSeconds: number | null;
  openFds: number | null;
  netRx: number | null;
  netTx: number | null;
  startTime: number | null;
  httpTotal: number;
  httpErrors: number;
  httpRoutes: HttpRouteStat[];
  alerts: PromAlert[];
};

const emptyMetrics: ServerMetrics = {
  scrapeUp: null,
  scrapeError: '',
  source: '',
  goroutines: null,
  threads: null,
  memoryBytes: null,
  heapBytes: null,
  cpuSeconds: null,
  openFds: null,
  netRx: null,
  netTx: null,
  startTime: null,
  httpTotal: 0,
  httpErrors: 0,
  httpRoutes: [],
  alerts: []
};

async function promJson<T>(path: string): Promise<T> {
  const response = await fetch(`/prometheus/api/v1${path}`, { credentials: 'include' });
  const body = (await response.json()) as PromResponse<T>;
  if (!response.ok || body.status !== 'success' || body.data == null) {
    throw new Error('Prometheus did not return data.');
  }
  return body.data;
}

function sampleValue(sample: PromSample | undefined) {
  if (!sample) return null;
  const value = Number(sample.value?.[1]);
  return Number.isFinite(value) ? value : null;
}

function firstValue(vector: PromVector) {
  return sampleValue(vector.result?.[0]);
}

function sumValues(vector: PromVector) {
  return (vector.result || []).reduce((sum, sample) => sum + (sampleValue(sample) || 0), 0);
}

function routesFromVector(vector: PromVector): HttpRouteStat[] {
  return (vector.result || [])
    .map((sample) => ({
      method: sample.metric.method || '',
      path: sample.metric.path || '/',
      status: sample.metric.status || '',
      count: sampleValue(sample) || 0
    }))
    .filter((row) => row.count > 0)
    .toSorted((a, b) => b.count - a.count);
}

function parseLabels(raw: string) {
  const labels: Record<string, string> = {};
  const pattern = /([a-zA-Z_][a-zA-Z0-9_]*)="((?:\\.|[^"\\])*)"/g;
  let match = pattern.exec(raw);
  while (match) {
    labels[match[1]] = match[2].replace(/\\"/g, '"');
    match = pattern.exec(raw);
  }
  return labels;
}

function parseMetricsText(text: string) {
  const gauges: Record<string, number> = {};
  const routes: HttpRouteStat[] = [];
  for (const line of text.split('\n')) {
    if (!line || line.startsWith('#')) continue;
    const match = line.match(/^([a-zA-Z_:][a-zA-Z0-9_:]*)(?:\{([^}]*)\})?\s+([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)$/);
    if (!match) continue;
    const name = match[1];
    const value = Number(match[3]);
    if (!Number.isFinite(value)) continue;
    if (name === 'http_requests_total') {
      const labels = parseLabels(match[2] || '');
      routes.push({
        method: labels.method || '',
        path: labels.path || '/',
        status: labels.status || '',
        count: value
      });
      continue;
    }
    if (match[2]) continue;
    gauges[name] = value;
  }
  routes.sort((a, b) => b.count - a.count);
  const httpTotal = routes.reduce((sum, row) => sum + row.count, 0);
  const httpErrors = routes.reduce((sum, row) => sum + (row.status.startsWith('4') || row.status.startsWith('5') ? row.count : 0), 0);
  return { gauges, routes, httpTotal, httpErrors };
}

async function query(expr: string) {
  return promJson<PromVector>(`/query?query=${encodeURIComponent(expr)}`);
}

async function fromPrometheus(): Promise<Partial<ServerMetrics>> {
  const [targets, alerts, goroutines, threads, memory, heap, cpu, fds, rx, tx, start, http] = await Promise.all([
    promJson<PromTargets>('/targets'),
    promJson<PromAlerts>('/alerts'),
    query('go_goroutines'),
    query('go_threads'),
    query('process_resident_memory_bytes'),
    query('go_memstats_heap_inuse_bytes'),
    query('process_cpu_seconds_total'),
    query('process_open_fds'),
    query('process_network_receive_bytes_total'),
    query('process_network_transmit_bytes_total'),
    query('process_start_time_seconds'),
    query('http_requests_total')
  ]);
  const target = targets.activeTargets?.[0];
  const routes = routesFromVector(http);
  return {
    scrapeUp: target ? target.health === 'up' : null,
    scrapeError: target?.lastError || '',
    source: firstValue(goroutines) != null ? 'prometheus' : '',
    goroutines: firstValue(goroutines),
    threads: firstValue(threads),
    memoryBytes: firstValue(memory),
    heapBytes: firstValue(heap),
    cpuSeconds: firstValue(cpu),
    openFds: firstValue(fds),
    netRx: firstValue(rx),
    netTx: firstValue(tx),
    startTime: firstValue(start),
    httpTotal: sumValues(http),
    httpErrors: routes.reduce((sum, row) => sum + (row.status.startsWith('4') || row.status.startsWith('5') ? row.count : 0), 0),
    httpRoutes: routes,
    alerts: alerts.alerts || []
  };
}

async function fromMetrics(): Promise<Partial<ServerMetrics>> {
  let response = await fetch('/metrics', { credentials: 'include' });
  if (!response.ok) response = await fetch('/metrics/', { credentials: 'include' });
  if (!response.ok) throw new Error('Metrics export is unavailable.');
  const parsed = parseMetricsText(await response.text());
  return {
    source: 'metrics',
    goroutines: parsed.gauges.go_goroutines ?? null,
    threads: parsed.gauges.go_threads ?? null,
    memoryBytes: parsed.gauges.process_resident_memory_bytes ?? null,
    heapBytes: parsed.gauges.go_memstats_heap_inuse_bytes ?? null,
    cpuSeconds: parsed.gauges.process_cpu_seconds_total ?? null,
    openFds: parsed.gauges.process_open_fds ?? null,
    netRx: parsed.gauges.process_network_receive_bytes_total ?? null,
    netTx: parsed.gauges.process_network_transmit_bytes_total ?? null,
    startTime: parsed.gauges.process_start_time_seconds ?? null,
    httpTotal: parsed.httpTotal,
    httpErrors: parsed.httpErrors,
    httpRoutes: parsed.routes
  };
}

export async function loadServerMetrics(): Promise<ServerMetrics> {
  const next = { ...emptyMetrics };
  try {
    Object.assign(next, await fromPrometheus());
  } catch (err) {
    next.scrapeError = err instanceof Error ? err.message : 'Prometheus is unavailable.';
  }
  if (next.goroutines == null) {
    try {
      Object.assign(next, await fromMetrics());
    } catch (err) {
      if (!next.scrapeError) {
        next.scrapeError = err instanceof Error ? err.message : 'Metrics export is unavailable.';
      }
    }
  }
  return next;
}
