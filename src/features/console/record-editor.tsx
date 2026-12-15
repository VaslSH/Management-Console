'use client';

import { Icons } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { useState } from 'react';
import { Notice, Panel } from './shell';

type Value = string | number | boolean | null | Record<string, unknown> | unknown[];

export interface SettingGroup {
  title: string;
  keys: string[];
}

function isPlain(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function getAt(source: Record<string, unknown>, path: string): unknown {
  if (path in source) return source[path];
  const parts = path.split('.');
  let current: unknown = source;
  for (const part of parts) {
    if (!isPlain(current)) return undefined;
    current = current[part];
  }
  return current;
}

function setAt(
  source: Record<string, unknown>,
  path: string,
  value: Value
): Record<string, unknown> {
  if (!path.includes('.')) return { ...source, [path]: value };
  const parts = path.split('.');
  const root: Record<string, unknown> = { ...source };
  let current: Record<string, unknown> = root;
  for (let i = 0; i < parts.length - 1; i += 1) {
    const part = parts[i];
    const next = current[part];
    const child = isPlain(next) ? { ...next } : {};
    current[part] = child;
    current = child;
  }
  current[parts[parts.length - 1]] = value;
  return root;
}

function flatten(source: Record<string, unknown>, prefix = ''): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(source)) {
    const path = prefix ? `${prefix}.${key}` : key;
    // Keep arrays and known object-shaped leafs (encoder parameters/maps) as JSON fields.
    if (
      isPlain(value) &&
      !path.startsWith('encoder.parameters') &&
      !path.startsWith('conference.participantVisibilityMatrix') &&
      !path.startsWith('ndi.sources') &&
      !path.startsWith('customSettings')
    ) {
      Object.assign(out, flatten(value, path));
    } else {
      out[path] = value;
    }
  }
  return out;
}

function unflatten(source: Record<string, unknown>): Record<string, unknown> {
  let out: Record<string, unknown> = {};
  for (const [path, value] of Object.entries(source)) {
    out = setAt(out, path, value as Value);
  }
  return out;
}

function isNestedSettings(value: Record<string, unknown>) {
  return [
    'hls',
    'dash',
    'recording',
    'encoder',
    'webRtc',
    'security',
    'streamControl',
    's3',
    'webhook'
  ].some((key) => isPlain(value[key]));
}

const settingLabels: Record<string, string> = {
  'webRtc.enabled': 'WebRTC',
  'webRtc.frameRate': 'Frame rate',
  'encoder.h264Enabled': 'H264',
  'encoder.h265Enabled': 'H265',
  'encoder.vp8Enabled': 'VP8',
  'encoder.vp9Enabled': 'VP9',
  'encoder.av1Enabled': 'AV1',
  'encoder.settingsString': 'Encoder ladder',
  'hls.recordingEnabled': 'HLS',
  'hls.listSize': 'Playlist length',
  'hls.time': 'Segment length',
  'hls.playListType': 'Playlist type',
  'hls.deleteFilesOnEnded': 'Delete HLS when the stream ends',
  'hls.llHlsEnabled': 'Low latency HLS',
  'dash.enabled': 'DASH',
  'dash.segmentDuration': 'Segment length',
  'dash.fragmentDuration': 'Fragment length',
  'dash.deleteFilesOnEnded': 'Delete DASH when the stream ends',
  'dash.llDashEnabled': 'Low latency DASH',
  'dataChannel.enabled': 'Data channel',
  'dataChannel.playerDistribution': 'Distribute to players',
  'recording.mp4Enabled': 'MP4 recording',
  'recording.webMEnabled': 'WebM recording',
  'recording.addDateTimeToMp4FileName': 'Add the date to MP4 names',
  'recording.subfolder': 'VoD folder',
  's3.recordingEnabled': 'Store recordings in S3',
  's3.accessKey': 'S3 access key',
  's3.secretKey': 'S3 secret key',
  's3.bucketName': 'S3 bucket',
  's3.regionName': 'S3 region',
  's3.endpoint': 'S3 endpoint',
  'security.publishTokenControlEnabled': 'Publish token',
  'security.playTokenControlEnabled': 'Play token',
  'security.playJwtControlEnabled': 'Play JWT',
  'security.publishJwtControlEnabled': 'Publish JWT',
  'security.jwtStreamSecretKey': 'Stream JWT secret',
  'webhook.listenerHookURL': 'Webhook URL',
  'streamControl.acceptOnlyStreamsInDataStore': 'Only streams created here',
  serverName: 'Server name',
  logLevel: 'Log level'
};

const ladderPresets = [
  { height: 2880, video: 8000, audio: 320, label: '2880p' },
  { height: 2160, video: 6000, audio: 256, label: '2160p' },
  { height: 1080, video: 2500, audio: 256, label: '1080p' },
  { height: 720, video: 2000, audio: 128, label: '720p' },
  { height: 640, video: 1800, audio: 96, label: '640p' },
  { height: 540, video: 1500, audio: 96, label: '540p' },
  { height: 480, video: 1000, audio: 96, label: '480p' },
  { height: 360, video: 800, audio: 64, label: '360p' },
  { height: 240, video: 500, audio: 32, label: '240p' }
];

const selectClass = 'border-input h-8 w-full rounded-lg border bg-transparent px-2 text-sm';

type LadderRow = { height: number; videoBitrate: number; audioBitrate: number };

function asLadder(value: unknown): LadderRow[] {
  let source = value;
  if (typeof source === 'string') {
    const trimmed = source.trim();
    if (!trimmed) return [];
    try {
      source = JSON.parse(trimmed);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(source)) return [];
  return source.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const row = item as Record<string, unknown>;
    return [
      {
        height: Number(row.height) || 0,
        videoBitrate: Number(row.videoBitrate) || 0,
        audioBitrate: Number(row.audioBitrate) || 0
      }
    ];
  });
}

function kbps(bps: number) {
  return bps ? String(Math.round(bps / 1000)) : '';
}

function EncoderLadder({
  value,
  codecs,
  onChange
}: {
  value: unknown;
  codecs: Record<string, unknown>;
  onChange: (next: LadderRow[]) => void;
}) {
  const rows = asLadder(value);
  const both = Boolean(codecs.vp8Enabled || codecs.vp9Enabled) && Boolean(codecs.h264Enabled);

  function write(next: LadderRow[]) {
    onChange(next);
  }

  function update(index: number, patch: Partial<LadderRow>) {
    write(rows.map((row, item) => (item === index ? { ...row, ...patch } : row)));
  }

  return (
    <div className='flex flex-col gap-3 md:col-span-2'>
      {rows.length === 0 ? (
        <Notice tone='info'>
          {both
            ? 'Adaptive streaming is process intensive. Add at least one bitrate if you want both VP8/VP9 and H.264.'
            : 'Adaptive streaming is process intensive. Add a bitrate only if you need it.'}
        </Notice>
      ) : null}
      {rows.length > 0 ? (
        <div className='text-muted-foreground hidden gap-2 text-xs md:grid md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1fr)_2rem]'>
          <span>Resolution</span>
          <span>Video bitrate (kbps)</span>
          <span>Audio bitrate (kbps)</span>
          <span />
        </div>
      ) : null}
      {rows.map((row, index) => {
        const known = ladderPresets.some((preset) => preset.height === row.height);
        return (
          <div
            key={index}
            className='grid items-end gap-2 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1fr)_2rem]'
          >
            <label className='flex flex-col gap-1.5 text-sm' htmlFor={`ladder-${index}-height`}>
              <span className='text-muted-foreground md:sr-only'>Resolution</span>
              <select
                id={`ladder-${index}-height`}
                className={selectClass}
                value={row.height || 0}
                onChange={(event) => {
                  const height = Number(event.target.value);
                  const preset = ladderPresets.find((item) => item.height === height);
                  update(index, {
                    height,
                    videoBitrate: preset ? preset.video * 1000 : row.videoBitrate,
                    audioBitrate: preset ? preset.audio * 1000 : row.audioBitrate
                  });
                }}
              >
                <option value={0}>Choose one</option>
                {row.height && !known ? <option value={row.height}>{row.height}p</option> : null}
                {ladderPresets.map((preset) => (
                  <option key={preset.height} value={preset.height}>
                    {preset.label}
                  </option>
                ))}
              </select>
            </label>
            <label className='flex flex-col gap-1.5 text-sm' htmlFor={`ladder-${index}-video`}>
              <span className='text-muted-foreground md:sr-only'>Video bitrate (kbps)</span>
              <Input
                id={`ladder-${index}-video`}
                type='number'
                min={10}
                value={kbps(row.videoBitrate)}
                onChange={(event) =>
                  update(index, {
                    videoBitrate: Math.round(Number(event.target.value) || 0) * 1000
                  })
                }
              />
            </label>
            <label className='flex flex-col gap-1.5 text-sm' htmlFor={`ladder-${index}-audio`}>
              <span className='text-muted-foreground md:sr-only'>Audio bitrate (kbps)</span>
              <Input
                id={`ladder-${index}-audio`}
                type='number'
                min={10}
                value={kbps(row.audioBitrate)}
                onChange={(event) =>
                  update(index, {
                    audioBitrate: Math.round(Number(event.target.value) || 0) * 1000
                  })
                }
              />
            </label>
            <Button
              type='button'
              variant='ghost'
              size='icon-sm'
              aria-label='Remove bitrate'
              onClick={() => write(rows.filter((_, item) => item !== index))}
            >
              <Icons.close />
            </Button>
          </div>
        );
      })}
      <div>
        <Button
          type='button'
          variant='outline'
          onClick={() => write([...rows, { height: 0, videoBitrate: 0, audioBitrate: 0 }])}
        >
          <Icons.add /> Add bitrate
        </Button>
      </div>
    </div>
  );
}

function labelFor(key: string) {
  if (settingLabels[key]) return settingLabels[key];
  const leaf = key.includes('.') ? key.split('.').pop()! : key;
  const spaced = leaf
    .replace(/([A-Z])/g, ' $1')
    .replace(/[_-]+/g, ' ')
    .trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function FieldControl({
  name,
  value,
  onChange
}: {
  name: string;
  value: unknown;
  onChange: (next: Value) => void;
}) {
  const label = labelFor(name);
  if (typeof value === 'boolean') {
    return (
      <label className='border-border flex items-center justify-between gap-3 rounded-md border px-3 py-2.5 text-sm'>
        <span>{label}</span>
        <input
          type='checkbox'
          checked={value}
          onChange={(event) => onChange(event.target.checked)}
        />
      </label>
    );
  }
  if (typeof value === 'number') {
    return (
      <label className='flex flex-col gap-1.5 text-sm'>
        <span className='text-muted-foreground'>{label}</span>
        <Input
          type='number'
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
        />
      </label>
    );
  }
  if (name === 'logLevel' && (typeof value === 'string' || value == null)) {
    const current = String(value || 'INFO');
    const options = ['INFO', 'WARN', 'ERROR', 'OFF'];
    if (!options.includes(current)) options.unshift(current);
    return (
      <label className='flex flex-col gap-1.5 text-sm'>
        <span className='text-muted-foreground'>{label}</span>
        <select
          className='border-input h-8 rounded-lg border bg-transparent px-2 text-sm'
          value={current}
          onChange={(event) => onChange(event.target.value)}
        >
          {options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </label>
    );
  }
  if (typeof value === 'string' || value == null) {
    return (
      <label className='flex flex-col gap-1.5 text-sm'>
        <span className='text-muted-foreground'>{label}</span>
        <Input value={value ?? ''} onChange={(event) => onChange(event.target.value)} />
      </label>
    );
  }
  return (
    <label className='flex flex-col gap-1 text-sm md:col-span-2'>
      <span className='text-muted-foreground'>{labelFor(name)}</span>
      <textarea
        className='border-input bg-transparent min-h-24 rounded-lg border px-2.5 py-2 font-mono text-xs'
        value={JSON.stringify(value, null, 2)}
        onChange={(event) => {
          try {
            onChange(JSON.parse(event.target.value) as Value);
          } catch {
            /* keep typing until the JSON is valid */
          }
        }}
      />
    </label>
  );
}

export const serverSettingGroups: SettingGroup[] = [
  { title: 'Server', keys: ['serverName', 'logLevel'] }
];

export const appSettingGroups: SettingGroup[] = [
  {
    title: 'WebRTC codecs',
    keys: [
      'webRtc.enabled',
      'webRtc.frameRate',
      'encoder.h264Enabled',
      'encoder.h265Enabled',
      'encoder.vp8Enabled',
      'encoder.vp9Enabled',
      'encoder.av1Enabled'
    ]
  },
  { title: 'Adaptive streaming', keys: ['encoder.settingsString'] },
  {
    title: 'HLS',
    keys: [
      'hls.recordingEnabled',
      'hls.listSize',
      'hls.time',
      'hls.playListType',
      'hls.deleteFilesOnEnded',
      'hls.llHlsEnabled'
    ]
  },
  {
    title: 'DASH',
    keys: [
      'dash.enabled',
      'dash.segmentDuration',
      'dash.fragmentDuration',
      'dash.deleteFilesOnEnded',
      'dash.llDashEnabled'
    ]
  },
  { title: 'Data channel', keys: ['dataChannel.enabled', 'dataChannel.playerDistribution'] },
  {
    title: 'Recording and S3',
    keys: [
      'recording.mp4Enabled',
      'recording.webMEnabled',
      'recording.addDateTimeToMp4FileName',
      'recording.subfolder',
      's3.recordingEnabled',
      's3.accessKey',
      's3.secretKey',
      's3.bucketName',
      's3.regionName',
      's3.endpoint'
    ]
  },
  {
    title: 'Tokens and hooks',
    keys: [
      'security.publishTokenControlEnabled',
      'security.playTokenControlEnabled',
      'security.playJwtControlEnabled',
      'security.publishJwtControlEnabled',
      'security.jwtStreamSecretKey',
      'webhook.listenerHookURL',
      'streamControl.acceptOnlyStreamsInDataStore'
    ]
  }
];

export function RecordEditor({
  value,
  onSave,
  groups
}: {
  value: Record<string, unknown>;
  onSave: (next: Record<string, unknown>) => Promise<void>;
  groups?: SettingGroup[];
}) {
  const nested = isNestedSettings(value);
  const base = nested ? flatten(value) : { ...value };
  // encoder.settingsString is a JSON string in the API; parse for the ladder editor.
  let initial: Record<string, unknown> = base;
  if (nested && typeof base['encoder.settingsString'] === 'string') {
    const raw = (base['encoder.settingsString'] as string).trim();
    if (raw) {
      try {
        initial = { ...base, 'encoder.settingsString': JSON.parse(raw) as unknown[] };
      } catch {
        initial = base;
      }
    } else {
      initial = { ...base, 'encoder.settingsString': [] };
    }
  }
  const [draft, setDraft] = useState<Record<string, unknown>>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showRest, setShowRest] = useState(false);

  function update(key: string, next: Value) {
    setDraft((current) => ({ ...current, [key]: next }));
  }

  async function save() {
    setBusy(true);
    setError('');
    const ladderKey =
      'encoder.settingsString' in draft
        ? 'encoder.settingsString'
        : 'encoderSettings' in draft
          ? 'encoderSettings'
          : '';
    const ladder = ladderKey ? asLadder(getAt(draft, ladderKey)) : [];
    if (
      ladderKey &&
      ladder.some((row) => !row.height || row.videoBitrate < 10000 || row.audioBitrate < 10000)
    ) {
      const message =
        'Each bitrate needs a resolution, and video and audio must be at least 10 kbps.';
      setError(message);
      toast.error(message);
      setBusy(false);
      return;
    }
    try {
      const next = { ...draft };
      // API expects encoder.settingsString as a JSON string (per schema comment).
      if (ladderKey === 'encoder.settingsString') {
        const raw = next['encoder.settingsString'];
        if (Array.isArray(raw))
          next['encoder.settingsString'] = raw.length ? JSON.stringify(raw) : '';
      }
      await onSave(nested ? unflatten(next) : next);
      toast.success('Saved.');
    } catch (err) {
      const message = err instanceof Error && err.message ? err.message : 'Save failed.';
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  const claimed = new Set((groups || []).flatMap((group) => group.keys));
  const grouped = (groups || [])
    .map((group) => ({
      title: group.title,
      keys: group.keys.filter((key) => getAt(draft, key) !== undefined)
    }))
    .filter((group) => group.keys.length > 0);
  const rest = Object.keys(draft)
    .filter((key) => !claimed.has(key))
    .toSorted();
  const sections = groups?.length ? grouped : [{ title: 'Settings', keys: rest }];

  return (
    <div className='flex flex-col gap-4'>
      {sections.map((section) => (
        <Panel key={section.title} className='p-6 md:p-8'>
          <h3 className='mb-4 text-sm font-medium'>{section.title}</h3>
          <div className='grid gap-3 md:grid-cols-2'>
            {section.keys.map((key) =>
              key === 'encoderSettings' || key === 'encoder.settingsString' ? (
                <EncoderLadder
                  key={key}
                  value={getAt(draft, key)}
                  codecs={{
                    vp8Enabled: getAt(draft, 'encoder.vp8Enabled') ?? getAt(draft, 'vp8Enabled'),
                    vp9Enabled: getAt(draft, 'encoder.vp9Enabled') ?? getAt(draft, 'vp9Enabled'),
                    h264Enabled: getAt(draft, 'encoder.h264Enabled') ?? getAt(draft, 'h264Enabled')
                  }}
                  onChange={(next) => update(key, next)}
                />
              ) : (
                <FieldControl
                  key={key}
                  name={key}
                  value={getAt(draft, key)}
                  onChange={(next) => update(key, next)}
                />
              )
            )}
          </div>
        </Panel>
      ))}
      {groups?.length && rest.length ? (
        <Panel className='p-4'>
          <button
            type='button'
            className='text-sm font-medium'
            onClick={() => setShowRest((value) => !value)}
          >
            {showRest ? (
              <Icons.chevronUp className='mr-1 inline size-4' />
            ) : (
              <Icons.chevronDown className='mr-1 inline size-4' />
            )}
            {showRest ? 'Hide advanced settings' : `Advanced settings (${rest.length})`}
          </button>
          {showRest ? (
            <div className='mt-4 grid gap-3 md:grid-cols-2'>
              {rest.map((key) => (
                <FieldControl
                  key={key}
                  name={key}
                  value={getAt(draft, key)}
                  onChange={(next) => update(key, next)}
                />
              ))}
            </div>
          ) : null}
        </Panel>
      ) : null}
      {error ? <Notice tone='bad'>{error}</Notice> : null}
      <div>
        <Button type='button' onClick={save} disabled={busy}>
          {busy ? <Icons.spinner className='animate-spin' /> : <Icons.check />}
          {busy ? 'Saving…' : 'Save settings'}
        </Button>
      </div>
    </div>
  );
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return isPlain(value);
}
