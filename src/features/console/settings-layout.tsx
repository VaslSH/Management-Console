'use client';

import { createContext, use } from 'react';
import { Panel } from './shell';

export type BoxRect = {
  x: number;
  y: number;
  w: number;
  h: number;
};

export type CustomLabel = {
  id: string;
  text: string;
};

export type SettingsLayout = {
  boxes: Record<string, BoxRect>;
  fields: Record<string, string[]>;
  labelGap: number;
  labels: Record<string, string>;
  hidden: string[];
  custom: Record<string, CustomLabel[]>;
};

type LayoutValue = {
  labelGap: number;
  labels: Record<string, string>;
};

const DEFAULT_GAP = 16;

export const LayoutContext = createContext<LayoutValue>({
  labelGap: DEFAULT_GAP,
  labels: {}
});

export const lockedAppSettingsLayout: SettingsLayout = {
  boxes: {
    WebRTC: { x: 0, y: 0, w: 503, h: 316 },
    Transcoder: { x: 0, y: 332, w: 503, h: 444 },
    HLS: { x: 519, y: 206, w: 503, h: 398 },
    DASH: { x: 0, y: 792, w: 503, h: 352 },
    Recording: { x: 519, y: 620, w: 503, h: 260 },
    S3: { x: 0, y: 1160, w: 503, h: 398 },
    Security: { x: 519, y: 896, w: 503, h: 388 },
    Webhooks: { x: 0, y: 1574, w: 503, h: 168 }
  },
  fields: {
    WebRTC: ['webRtc.enabled', 'webRtc.frameRate', 'dataChannel.enabled', 'dataChannel.playerDistribution'],
    'Advanced settings': [
      'webRtc.useOriginalEnabled',
      'webRtc.portRangeMin',
      'webRtc.portRangeMax',
      'webRtc.stunServerURI',
      'webRtc.turnServerUsername',
      'webRtc.turnServerCredential',
      'webRtc.tcpCandidatesEnabled',
      'webRtc.sdpSemantics',
      'webRtc.portAllocatorFlags',
      'webRtc.replaceCandidateAddrWithServerAddr',
      'webRtc.disableIPv6Candidates',
      'webRtc.clientStartTimeoutMs',
      'webRtc.viewerLimit',
      'webRtc.keyframeTime',
      'webRtc.audioBitrateSFU',
      'webRtc.heightRtmpForwarding',
      'webRtc.playOnceForEachSession',
      'webRtc.dropIngestIfNoPacketReceived',
      'webRtc.iceGatheringTimeoutMs',
      'webRtc.sendAudioLevelToViewers',
      'webRtc.audioLevelThreshold',
      'dataChannel.webhookURL',
      'transcoder.aacEncodingEnabled',
      'h264.name',
      'h264.settingsString',
      'h264.parameters',
      'h264.threadCount',
      'h264.threadType',
      'h264.selectionPreference',
      'h264.gopSize',
      'h264.forceAspectRatio',
      'h264.hwScalingEnabled',
      'h264.hwDecoderEnabled',
      'h264.encodingQueueSize',
      'h265.name',
      'h265.settingsString',
      'h265.parameters',
      'h265.threadCount',
      'h265.threadType',
      'h265.selectionPreference',
      'h265.gopSize',
      'h265.forceAspectRatio',
      'h265.hwScalingEnabled',
      'h265.hwDecoderEnabled',
      'h265.encodingQueueSize',
      'VP8.name',
      'VP8.settingsString',
      'VP8.parameters',
      'VP8.threadCount',
      'VP8.threadType',
      'VP8.selectionPreference',
      'VP8.gopSize',
      'VP8.forceAspectRatio',
      'VP8.hwScalingEnabled',
      'VP8.hwDecoderEnabled',
      'VP8.encodingQueueSize',
      'VP9.name',
      'VP9.settingsString',
      'VP9.parameters',
      'VP9.threadCount',
      'VP9.threadType',
      'VP9.selectionPreference',
      'VP9.gopSize',
      'VP9.forceAspectRatio',
      'VP9.hwScalingEnabled',
      'VP9.hwDecoderEnabled',
      'VP9.encodingQueueSize',
      'AV1.name',
      'AV1.settingsString',
      'AV1.parameters',
      'AV1.threadCount',
      'AV1.threadType',
      'AV1.selectionPreference',
      'AV1.gopSize',
      'AV1.forceAspectRatio',
      'AV1.hwScalingEnabled',
      'AV1.hwDecoderEnabled',
      'AV1.encodingQueueSize',
      'hls.segmentType',
      'hls.segmentFileSuffixFormat',
      'hls.flags',
      'hls.addDateTimeToFileName',
      'hls.encryptionKeyInfoFile',
      'hls.addOriginalMuxerIntoPlaylist',
      'hls.httpEndpoint',
      'hls.hlsEnabledViaDash',
      'hls.id3TagEnabled',
      'dash.targetLatency',
      'dash.windowSize',
      'dash.extraWindowSize',
      'dash.useTimelineMuxing',
      'dash.httpStreaming',
      'dash.httpEndpoint',
      'recording.fileNameFormat',
      'recording.subfolder',
      'recording.muxerFinishScript',
      's3.uploadExtensions',
      's3.storageClass',
      's3.cacheControl',
      's3.pathStyleAccessEnabled',
      's3.permission',
      's3.transferBufferSizeInBytes',
      's3.streamsFolderPath',
      's3.previewsFolderPath',
      's3.subFolder',
      'security.remoteAllowedCIDR',
      'security.allowedPublisherCIDR',
      'security.tokenHashSecret',
      'security.hashControlPublishEnabled',
      'security.hashControlPlayEnabled',
      'security.enableTimeTokenForPlay',
      'security.timeTokenSecretForPlay',
      'security.enableTimeTokenForPublish',
      'security.timeTokenSecretForPublish',
      'security.timeTokenPeriod',
      'security.jwtSecretKey',
      'security.jwtControlEnabled',
      'security.jwksURL',
      'security.ipFilterEnabled',
      'security.webhookAuthenticateURL',
      'security.webhookPlayAuthURL',
      'security.clusterCommunicationKey',
      'security.subscriberAuthenticationKey',
      'security.contentSecurityPolicyHeaderValue',
      'streamControl.acceptOnlyRoomsInDataStore',
      'streamControl.restartStreamFetcherPeriod',
      'streamControl.startStreamFetcherAutomatically',
      'streamControl.fetcherBufferTime',
      'streamControl.rtmpIngestBufferTimeMs',
      'streamControl.maxFpsAccept',
      'streamControl.maxResolutionAccept',
      'streamControl.maxBitrateAccept',
      'streamControl.ingestingStreamLimit',
      'streamControl.maxAnalyzeDurationMs',
      'streamControl.streamStartedScript',
      'streamControl.streamEndedScript',
      'streamControl.streamIdleTimeoutScript',
      'streamControl.vodUploadFinishScript',
      'streamControl.originEdgeConnectionIdleTimeout',
      'streamControl.rtmpPlaybackEnabled',
      'streamControl.rtspPlaybackEnabled',
      'streamControl.srtPlaybackEnabled',
      'webhook.retryCount',
      'webhook.retryAttemptDelay',
      'webhook.streamStatusUpdatePeriodMs',
      'webhook.contentType',
      'webhook.secureAnalyticEndpoint',
      'webhook.writeStatsToDatastore',
      'webhook.writeSubscriberEventsToDatastore',
      'abr',
      'appInstallationTime',
      'appStatus',
      'conference',
      'endpoint',
      'preview',
      'pushNotification',
      'rtsp',
      'signaling',
      'srt',
      'updateTime'
    ]
  },
  labelGap: 16,
  labels: {},
  hidden: [],
  custom: {}
};

export function boxLabelId(title: string) {
  return `box:${title}`;
}

export function orderFields<T extends { id: string }>(items: T[], order: string[] | undefined) {
  if (!order?.length) return items;
  const byId = new Map(items.map((item) => [item.id, item]));
  const next = order.flatMap((id) => {
    const item = byId.get(id);
    if (!item) return [];
    byId.delete(id);
    return [item];
  });
  return [...next, ...byId.values()];
}

export function LayoutCanvas({
  children,
  height,
  width
}: {
  children: React.ReactNode;
  height: number;
  width: number;
}) {
  return (
    <div className='w-full overflow-x-auto'>
      <div className='relative' style={{ minHeight: Math.max(height, 240), minWidth: width }}>
        {children}
      </div>
    </div>
  );
}

export function FieldLabel({
  id,
  htmlFor,
  fallback,
  className
}: {
  id: string;
  htmlFor?: string;
  fallback: string;
  className?: string;
}) {
  const { labels } = use(LayoutContext);
  const text = labels[id] ?? fallback;
  return htmlFor ? <label htmlFor={htmlFor} className={className}>{text}</label> : <span className={className}>{text}</span>;
}

export function LayoutBox({
  title,
  rect,
  action,
  children
}: {
  title: string;
  rect: BoxRect;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { labels } = use(LayoutContext);
  return (
    <div className='absolute' data-layout-box={title} style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}>
      <Panel className='relative flex h-full flex-col overflow-hidden p-5'>
        <div className='mb-4 flex items-center justify-between gap-3'>
          <h3 className='text-sm font-medium'>{labels[boxLabelId(title)] ?? title}</h3>
          {action}
        </div>
        <div data-layout-body='' className='min-h-0 flex-1 overflow-x-hidden overflow-y-auto'>
          {children}
        </div>
      </Panel>
    </div>
  );
}
