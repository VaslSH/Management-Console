'use client';

import { Icons } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { useId, useState } from 'react';
import { Notice, Panel } from './shell';

type Value = string | number | boolean | null | Record<string, unknown> | unknown[];

export interface SettingGroup {
  title: string;
  keys: string[];
  fields?: Record<string, string[]>;
}

const hiddenSettingKeys = new Set(['createdAt', 'updatedAt']);

function isPlain(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

const settingLabels: Record<string, string> = {
  webRTCEnabled: 'WebRTC',
  webRTCFrameRate: 'Frame rate',
  h264Enabled: 'H264',
  h265Enabled: 'H265',
  vp8Enabled: 'VP8',
  vp9Enabled: 'VP9',
  av1Enabled: 'AV1',
  encoderSettings: 'Encoder ladder',
  hlsMuxingEnabled: 'HLS',
  hlsListSize: 'Playlist length',
  hlsTime: 'Segment length',
  hlsPlayListType: 'Playlist type',
  deleteHLSFilesOnEnded: 'Delete HLS when the stream ends',
  lLHLSEnabled: 'Low latency HLS',
  dashMuxingEnabled: 'DASH',
  dashSegmentDuration: 'Segment length',
  dashFragmentDuration: 'Fragment length',
  deleteDASHFilesOnEnded: 'Delete DASH when the stream ends',
  lLDashEnabled: 'Low latency DASH',
  dataChannelEnabled: 'Data channel',
  dataChannelPlayerDistribution: 'Distribute to players',
  mp4MuxingEnabled: 'MP4 recording',
  webMMuxingEnabled: 'WebM recording',
  addDateTimeToMp4FileName: 'Add the date to MP4 names',
  vodFolder: 'VoD folder',
  s3RecordingEnabled: 'Store recordings in S3',
  s3AccessKey: 'S3 access key',
  s3SecretKey: 'S3 secret key',
  s3BucketName: 'S3 bucket',
  s3RegionName: 'S3 region',
  s3Endpoint: 'S3 endpoint',
  publishTokenControlEnabled: 'Publish token',
  playTokenControlEnabled: 'Play token',
  playJwtControlEnabled: 'Play JWT',
  publishJwtControlEnabled: 'Publish JWT',
  jwtStreamSecretKey: 'Stream JWT secret',
  listenerHookURL: 'Webhook URL',
  acceptOnlyStreamsInDataStore: 'Only streams created here',
  serverName: 'Server name',
  logLevel: 'Log level',
  versionName: 'Version',
  versionType: 'Release type',
  buildNumber: 'Build',
  webRtc: 'WebRTC',
  h264: 'H264',
  h265: 'H265',
  VP8: 'VP8',
  VP9: 'VP9',
  AV1: 'AV1',
  recordingEnabled: 'Enabled',
  Enabled: 'Enabled',
  transcodeEnabled: 'Transcoding',
  lazyTranscoding: 'Lazy transcoding',
  listSize: 'Playlist length',
  time: 'Segment length',
  playListType: 'Playlist type',
  deleteFilesOnEnded: 'Delete files when the stream ends',
  llHlsEnabled: 'Low latency HLS',
  llDashEnabled: 'Low latency DASH',
  mp4Enabled: 'MP4 recording',
  webMEnabled: 'WebM recording',
  frameRate: 'Frame rate'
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
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const row = item as Record<string, unknown>;
    return [{
      height: Number(row.height) || 0,
      videoBitrate: Number(row.videoBitrate) || 0,
      audioBitrate: Number(row.audioBitrate) || 0
    }];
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
    <div className='flex flex-col gap-3'>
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
          <div key={index} className='grid items-end gap-2 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1fr)_2rem]'>
            <label className='flex flex-col gap-1.5 text-sm'>
              <span className='text-muted-foreground md:sr-only'>Resolution</span>
              <select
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
                  <option key={preset.height} value={preset.height}>{preset.label}</option>
                ))}
              </select>
            </label>
            <label className='flex flex-col gap-1.5 text-sm'>
              <span className='text-muted-foreground md:sr-only'>Video bitrate (kbps)</span>
              <Input
                type='number'
                min={10}
                value={kbps(row.videoBitrate)}
                onChange={(event) => update(index, { videoBitrate: Math.round(Number(event.target.value) || 0) * 1000 })}
              />
            </label>
            <label className='flex flex-col gap-1.5 text-sm'>
              <span className='text-muted-foreground md:sr-only'>Audio bitrate (kbps)</span>
              <Input
                type='number'
                min={10}
                value={kbps(row.audioBitrate)}
                onChange={(event) => update(index, { audioBitrate: Math.round(Number(event.target.value) || 0) * 1000 })}
              />
            </label>
            <Button type='button' variant='ghost' size='icon-sm' aria-label='Remove bitrate' onClick={() => write(rows.filter((_, item) => item !== index))}>
              <Icons.close />
            </Button>
          </div>
        );
      })}
      <div>
        <Button type='button' variant='outline' onClick={() => write([...rows, { height: 0, videoBitrate: 0, audioBitrate: 0 }])}>
          <Icons.add /> Add bitrate
        </Button>
      </div>
    </div>
  );
}

function labelFor(key: string) {
  if (settingLabels[key]) return settingLabels[key];
  const spaced = key.replace(/([A-Z])/g, ' $1').replace(/[_-]+/g, ' ').trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

const fieldRowClass = 'grid grid-cols-1 items-center gap-1.5 text-sm sm:grid-cols-[minmax(0,1fr)_10rem] sm:gap-x-4';

function FieldControl({
  name,
  value,
  onChange
}: {
  name: string;
  value: unknown;
  onChange: (next: Value) => void;
}) {
  const id = useId();
  const label = labelFor(name);
  if (typeof value === 'boolean') {
    return (
      <div className={fieldRowClass}>
        <label htmlFor={id}>{label}</label>
        <div className='flex sm:justify-end'>
          <Switch id={id} checked={value} onCheckedChange={(checked) => onChange(checked)} />
        </div>
      </div>
    );
  }
  if (typeof value === 'number') {
    return (
      <div className={fieldRowClass}>
        <label htmlFor={id}>{label}</label>
        <Input id={id} name={name} type='number' value={value} onChange={(event) => onChange(Number(event.target.value))} />
      </div>
    );
  }
  if (name === 'logLevel' && (typeof value === 'string' || value == null)) {
    const current = String(value || 'INFO');
    const options = ['INFO', 'WARN', 'ERROR', 'OFF'];
    if (!options.includes(current)) options.unshift(current);
    return (
      <div className={fieldRowClass}>
        <label htmlFor={id}>{label}</label>
        <select id={id} name={name} className='border-input h-8 w-full rounded-lg border bg-transparent px-2 text-sm' value={current} onChange={(event) => onChange(event.target.value)}>
          {options.map((option) => (
            <option key={option} value={option}>{option}</option>
          ))}
        </select>
      </div>
    );
  }
  if (typeof value === 'string' || value == null) {
    return (
      <div className={fieldRowClass}>
        <label htmlFor={id}>{label}</label>
        <Input id={id} name={name} value={value ?? ''} onChange={(event) => onChange(event.target.value)} />
      </div>
    );
  }
  return (
    <div className='flex flex-col gap-1.5 text-sm'>
      <label htmlFor={id}>{labelFor(name)}</label>
      <textarea
        id={id}
        name={name}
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
    </div>
  );
}

export const serverSettingGroups: SettingGroup[] = [
  { title: 'Server', keys: ['serverName', 'logLevel', 'versionName', 'versionType', 'buildNumber'] }
];

export const appSettingGroups: SettingGroup[] = [
  { title: 'WebRTC', keys: ['webRtc'], fields: { webRtc: ['enabled', 'frameRate'] } },
  { title: 'Data channel', keys: ['dataChannel'], fields: { dataChannel: ['enabled', 'playerDistribution'] } },
  {
    title: 'Transcoder',
    keys: ['transcoder', 'h264', 'h265', 'VP8', 'VP9', 'AV1'],
    fields: {
      transcoder: ['transcodeEnabled', 'lazyTranscoding'],
      h264: ['Enabled'],
      h265: ['Enabled'],
      VP8: ['Enabled'],
      VP9: ['Enabled'],
      AV1: ['Enabled']
    }
  },
  { title: 'HLS', keys: ['hls'], fields: { hls: ['recordingEnabled', 'listSize', 'time', 'playListType', 'deleteFilesOnEnded', 'llHlsEnabled'] } },
  { title: 'DASH', keys: ['dash'], fields: { dash: ['enabled', 'segmentDuration', 'fragmentDuration', 'deleteFilesOnEnded', 'llDashEnabled'] } },
  { title: 'Recording', keys: ['recording'], fields: { recording: ['mp4Enabled', 'webMEnabled', 'addDateTimeToMp4FileName'] } },
  { title: 'S3', keys: ['s3'], fields: { s3: ['recordingEnabled', 'accessKey', 'secretKey', 'bucketName', 'regionName', 'endpoint'] } },
  {
    title: 'Security',
    keys: ['security'],
    fields: { security: ['publishTokenControlEnabled', 'playTokenControlEnabled', 'publishJwtControlEnabled', 'playJwtControlEnabled', 'jwtStreamSecretKey'] }
  },
  { title: 'Webhooks', keys: ['webhook'], fields: { webhook: ['listenerHookURL'] } },
  { title: 'Stream control', keys: ['streamControl'], fields: { streamControl: ['acceptOnlyStreamsInDataStore'] } }
];

function filterRecord(record: Record<string, unknown>, keys: string[] | undefined, mode: 'only' | 'except') {
  if (!keys) return mode === 'only' ? record : {};
  if (mode === 'only') {
    return Object.fromEntries(keys.filter((key) => key in record).map((key) => [key, record[key]]));
  }
  return Object.fromEntries(Object.entries(record).filter(([key]) => !keys.includes(key)));
}

function writePath(source: Record<string, unknown>, path: string[], next: Value): Record<string, unknown> {
  if (path.length === 0) return source;
  const [head, ...rest] = path;
  if (rest.length === 0) return { ...source, [head]: next };
  const child = isPlain(source[head]) ? source[head] : {};
  return { ...source, [head]: writePath(child, rest, next) };
}

function SettingFields({
  record,
  path,
  codecs,
  onChange
}: {
  record: Record<string, unknown>;
  path: string[];
  codecs: Record<string, unknown>;
  onChange: (path: string[], next: Value) => void;
}) {
  return (
    <>
      {Object.keys(record).map((key) => {
        const value = record[key];
        const nextPath = [...path, key];
        if (key === 'encoderSettings') {
          return <EncoderLadder key={key} value={value} codecs={codecs} onChange={(next) => onChange(nextPath, next)} />;
        }
        if (isPlain(value)) {
          return (
            <div key={key} className='flex flex-col gap-3'>
              <h4 className='text-sm font-medium'>{labelFor(key)}</h4>
              <div className='flex flex-col gap-3.5'>
                <SettingFields record={value} path={nextPath} codecs={codecs} onChange={onChange} />
              </div>
            </div>
          );
        }
        return <FieldControl key={key} name={key} value={value} onChange={(next) => onChange(nextPath, next)} />;
      })}
    </>
  );
}

export function RecordEditor({
  value,
  onSave,
  groups,
  canSave = true
}: {
  value: Record<string, unknown>;
  onSave: (next: Record<string, unknown>) => Promise<void>;
  groups?: SettingGroup[];
  canSave?: boolean;
}) {
  const [draft, setDraft] = useState<Record<string, unknown>>(value);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showRest, setShowRest] = useState(false);

  function updatePath(path: string[], next: Value) {
    setDraft((current) => writePath(current, path, next));
  }

  async function save() {
    setBusy(true);
    setError('');
    const ladder = asLadder(draft.encoderSettings);
    if ('encoderSettings' in draft && ladder.some((row) => !row.height || row.videoBitrate < 10000 || row.audioBitrate < 10000)) {
      const message = 'Each bitrate needs a resolution, and video and audio must be at least 10 kbps.';
      setError(message);
      toast.error(message);
      setBusy(false);
      return;
    }
    try {
      await onSave(draft);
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
    .map((group) => ({ ...group, keys: group.keys.filter((key) => key in draft) }))
    .filter((group) => group.keys.length > 0);
  const rest = Object.keys(draft)
    .filter((key) => !claimed.has(key) && !hiddenSettingKeys.has(key))
    .toSorted();
  const leftoverGroups = grouped
    .map((group) => ({
      ...group,
      keys: group.keys.filter((key) => {
        const value = draft[key];
        if (!isPlain(value) || !group.fields?.[key]) return false;
        return Object.keys(filterRecord(value, group.fields[key], 'except')).length > 0;
      })
    }))
    .filter((group) => group.keys.length > 0);
  const sections = grouped.length ? grouped : [{ title: 'Settings', keys: Object.keys(draft).filter((key) => !hiddenSettingKeys.has(key)) }];
  const showAdvanced = Boolean(grouped.length && (rest.length || leftoverGroups.length));

  function renderKeys(keys: string[], fields?: Record<string, string[]>, mode: 'all' | 'primary' | 'rest' = 'all') {
    return keys.flatMap((key) => {
      if (hiddenSettingKeys.has(key)) return [];
      const value = draft[key];
      if (key === 'encoderSettings') {
        return [(
          <div key={key} className='lg:col-span-2'>
            <EncoderLadder value={value} codecs={draft} onChange={(next) => updatePath([key], next)} />
          </div>
        )];
      }
      if (isPlain(value)) {
        const record = mode === 'primary'
          ? filterRecord(value, fields?.[key], 'only')
          : mode === 'rest'
            ? filterRecord(value, fields?.[key], 'except')
            : value;
        if (Object.keys(record).length === 0) return [];
        if (mode === 'all' && Object.values(record).every((item) => isPlain(item) && Object.keys(item).length === 0)) return [];
        const onlyKey = Object.keys(record)[0];
        if (keys.length > 1 && Object.keys(record).length === 1 && typeof record[onlyKey] === 'boolean') {
          return [<FieldControl key={key} name={key} value={record[onlyKey]} onChange={(next) => updatePath([key, onlyKey], next)} />];
        }
        const nested = (
          <div className='flex flex-col gap-3.5'>
            <SettingFields record={record} path={[key]} codecs={draft} onChange={updatePath} />
          </div>
        );
        if (keys.length === 1 || key === 'transcoder') return [<div key={key}>{nested}</div>];
        return [(
          <div key={key} className='flex flex-col gap-3'>
            <h4 className='text-sm font-medium'>{labelFor(key)}</h4>
            {nested}
          </div>
        )];
      }
      if (mode === 'rest' && fields?.[key]) return [];
      return [<FieldControl key={key} name={key} value={value} onChange={(next) => updatePath([key], next)} />];
    });
  }

  const multiSection = sections.length > 1;

  return (
    <div className='flex w-full flex-col gap-4'>
      <div className={multiSection ? 'grid items-start gap-4 lg:grid-cols-2' : 'grid gap-4'}>
        {sections.map((section) => (
          <Panel key={section.title} className='p-5'>
            <h3 className='mb-4 text-sm font-medium'>{section.title}</h3>
            <div className='flex flex-col gap-3.5'>
              {renderKeys(section.keys, section.fields, section.fields ? 'primary' : 'all')}
            </div>
          </Panel>
        ))}
      </div>
      {showAdvanced ? (
        <Panel className='p-4'>
          <button type='button' className='text-sm font-medium' onClick={() => setShowRest((value) => !value)}>
            {showRest ? <Icons.chevronUp className='mr-1 inline size-4' /> : <Icons.chevronDown className='mr-1 inline size-4' />}
            {showRest ? 'Hide advanced settings' : 'Advanced settings'}
          </button>
          {showRest ? (
            <div className='mt-4 flex flex-col gap-4'>
              {leftoverGroups.length ? (
                <div className='grid items-start gap-4 lg:grid-cols-2'>
                  {leftoverGroups.map((group) => (
                    <Panel key={group.title} className='p-5'>
                      <h4 className='mb-4 text-sm font-medium'>{group.title}</h4>
                      <div className='flex flex-col gap-3.5'>
                        {renderKeys(group.keys, group.fields, 'rest')}
                      </div>
                    </Panel>
                  ))}
                </div>
              ) : null}
              {rest.length ? (
                <Panel className='p-5'>
                  <div className='grid items-start gap-4 lg:grid-cols-2'>
                    {renderKeys(rest)}
                  </div>
                </Panel>
              ) : null}
            </div>
          ) : null}
        </Panel>
      ) : null}
      {error ? <Notice tone='bad'>{error}</Notice> : null}
      {canSave ? (
        <div>
          <Button type='button' onClick={save} disabled={busy}>
            {busy ? <Icons.spinner className='animate-spin' /> : <Icons.check />}
            {busy ? 'Saving…' : 'Save settings'}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return isPlain(value);
}
