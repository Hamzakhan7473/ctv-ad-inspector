import { parseDurationSeconds } from "./duration.js";
import { asArray, attr, collectUrls, numberAttr, textOf, xmlParser } from "./xml.js";
import type { Ad, LinearCreative, MediaFile, ParsedDocument } from "./types.js";

function parseMediaFile(node: unknown): MediaFile {
  return {
    url: textOf(node) ?? "",
    type: attr(node, "type"),
    bitrate: numberAttr(node, "bitrate"),
    width: numberAttr(node, "width"),
    height: numberAttr(node, "height"),
    delivery: attr(node, "delivery"),
    apiFramework: attr(node, "apiFramework"),
  };
}

function parseTrackingEvents(
  linear: Record<string, unknown>,
): Record<string, string[]> {
  const events: Record<string, string[]> = {};
  const trackingEventsNode = asArray(linear.TrackingEvents)[0] as
    Record<string, unknown> | undefined;
  const trackingNodes = asArray(trackingEventsNode?.Tracking);

  for (const tracking of trackingNodes) {
    const eventName = attr(tracking, "event");
    const url = textOf(tracking);
    if (!eventName || !url) {
      continue;
    }

    events[eventName] ??= [];
    events[eventName].push(url);
  }

  return events;
}

function parseLinear(creative: Record<string, unknown>): LinearCreative | null {
  const linear = creative.Linear as Record<string, unknown> | undefined;
  if (!linear) {
    return null;
  }

  const mediaFilesNode = linear.MediaFiles as Record<string, unknown> | undefined;
  const mediaFiles = [
    ...asArray(mediaFilesNode?.MediaFile).map(parseMediaFile),
    ...asArray(mediaFilesNode?.InteractiveCreativeFile).map(parseMediaFile),
  ];

  const videoClicks = linear.VideoClicks as Record<string, unknown> | undefined;
  const durationRaw = textOf(linear.Duration);

  return {
    id: attr(creative, "id") ?? attr(creative, "AdID") ?? attr(creative, "adId"),
    durationSeconds: parseDurationSeconds(durationRaw),
    durationRaw,
    mediaFiles,
    trackingEvents: parseTrackingEvents(linear),
    clickThrough: textOf(videoClicks?.ClickThrough),
  };
}

function parseAd(adNode: unknown): Ad | null {
  if (!adNode || typeof adNode !== "object") {
    return null;
  }

  const ad = adNode as Record<string, unknown>;
  const inline = ad.InLine as Record<string, unknown> | undefined;
  const wrapper = ad.Wrapper as Record<string, unknown> | undefined;
  const body = inline ?? wrapper;
  if (!body) {
    return null;
  }

  const creativesNode = body.Creatives as Record<string, unknown> | undefined;
  const creatives = asArray(creativesNode?.Creative)
    .map((creative) =>
      creative && typeof creative === "object"
        ? parseLinear(creative as Record<string, unknown>)
        : null,
    )
    .filter((creative): creative is LinearCreative => creative != null);

  const sequenceRaw = attr(ad, "sequence");

  return {
    id: attr(ad, "id"),
    sequence: sequenceRaw ? Number(sequenceRaw) : null,
    source: wrapper ? "wrapper" : "inline",
    adSystem: textOf(body.AdSystem),
    impressions: collectUrls(body.Impression),
    errorUrls: collectUrls(body.Error),
    creatives,
    wrapperUri: wrapper ? textOf(wrapper.VASTAdTagURI) : null,
    adBreak: null,
  };
}

export function parseVastNode(vast: Record<string, unknown>): ParsedDocument {
  const ads = asArray(vast.Ad)
    .map(parseAd)
    .filter((ad): ad is Ad => ad != null);

  return {
    kind: "vast",
    vastVersion: attr(vast, "version"),
    ads,
    wrapperUris: ads
      .map((ad) => ad.wrapperUri)
      .filter((uri): uri is string => Boolean(uri)),
    vmapAdTagUris: [],
  };
}

export function parseVastXml(xml: string): ParsedDocument {
  const parsed = xmlParser.parse(xml) as Record<string, unknown>;
  const vast = parsed.VAST as Record<string, unknown> | undefined;
  if (!vast) {
    return {
      kind: "unknown",
      vastVersion: null,
      ads: [],
      wrapperUris: [],
      vmapAdTagUris: [],
    };
  }

  return parseVastNode(vast);
}
