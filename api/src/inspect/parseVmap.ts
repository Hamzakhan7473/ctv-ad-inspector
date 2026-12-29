import { parseVastNode } from "./parseVast.js";
import { asArray, attr, textOf, xmlParser } from "./xml.js";
import type { Ad, ParsedDocument } from "./types.js";

/**
 * VMAP tells the player when ads should run: start (pre-roll), a clock time
 * (mid-roll), or end (post-roll). Each AdBreak can embed VAST or point at a tag.
 */
export function parseVmapXml(xml: string): ParsedDocument {
  const parsed = xmlParser.parse(xml) as Record<string, unknown>;
  const vmap = parsed.VMAP as Record<string, unknown> | undefined;
  if (!vmap) {
    return {
      kind: "unknown",
      vastVersion: null,
      ads: [],
      wrapperUris: [],
      vmapAdTagUris: [],
    };
  }

  const ads: Ad[] = [];
  const vmapAdTagUris: string[] = [];
  const wrapperUris: string[] = [];

  for (const adBreakNode of asArray(vmap.AdBreak)) {
    if (!adBreakNode || typeof adBreakNode !== "object") {
      continue;
    }

    const adBreak = adBreakNode as Record<string, unknown>;
    const timeOffset = attr(adBreak, "timeOffset") ?? "";
    const breakId = attr(adBreak, "breakId");
    const breakType = attr(adBreak, "breakType");
    const adSource = adBreak.AdSource as Record<string, unknown> | undefined;
    if (!adSource) {
      continue;
    }

    const adTagUri = textOf(adSource.AdTagURI);
    if (adTagUri) {
      vmapAdTagUris.push(adTagUri);
    }

    const vastAdData = adSource.VASTAdData as Record<string, unknown> | undefined;
    const nestedVast = vastAdData?.VAST as Record<string, unknown> | undefined;
    if (!nestedVast) {
      continue;
    }

    const nested = parseVastNode(nestedVast);
    wrapperUris.push(...nested.wrapperUris);
    ads.push(
      ...nested.ads.map((ad) => ({
        ...ad,
        adBreak: { timeOffset, breakId, breakType },
      })),
    );
  }

  return {
    kind: "vmap",
    vastVersion: attr(vmap, "version"),
    ads,
    wrapperUris,
    vmapAdTagUris,
  };
}

export function detectDocumentKind(xml: string): "vast" | "vmap" | "unknown" {
  if (/<([\w]+:)?VMAP[\s>]/i.test(xml)) {
    return "vmap";
  }

  if (/<([\w]+:)?VAST[\s>]/i.test(xml)) {
    return "vast";
  }

  return "unknown";
}
