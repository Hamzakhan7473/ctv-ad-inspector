import { fetchHop, FetchHopError, MAX_WRAPPER_DEPTH } from "./fetchHop.js";
import { parseAdDocument, XmlParseError } from "./parse.js";
import { evaluateRules, summarizeFindings } from "./rules.js";
import type { Ad, FetchLike, Hop, InspectResult, ParsedDocument } from "./types.js";

export type InspectInput = {
  tagUrl?: string;
  rawXml?: string;
};

export type InspectOptions = {
  fetchImpl?: FetchLike;
  timeoutMs?: number;
};

type ResolveState = {
  chain: Hop[];
  seenUrls: Set<string>;
  fetchImpl: FetchLike;
  timeoutMs?: number;
  parseError: string | null;
  httpError: string | null;
  timeout: boolean;
  wrapperLoopUrl: string | null;
  wrapperDepthExceeded: boolean;
  documentKind: ParsedDocument["kind"] | null;
  inspected: boolean;
};

function mergeWrapperTracking(wrappers: Ad[], resolved: Ad[]): Ad[] {
  if (wrappers.length === 0) {
    return resolved;
  }

  const impressions = wrappers.flatMap((ad) => ad.impressions);
  const errorUrls = wrappers.flatMap((ad) => ad.errorUrls);

  return resolved.map((ad) => ({
    ...ad,
    impressions: [...impressions, ...ad.impressions],
    errorUrls: [...errorUrls, ...ad.errorUrls],
  }));
}

function resolveUrl(candidate: string, baseUrl: string | null): string | null {
  try {
    return baseUrl
      ? new URL(candidate, baseUrl).toString()
      : new URL(candidate).toString();
  } catch {
    return null;
  }
}

async function followUrl(
  state: ResolveState,
  url: string,
  wrapperDepth: number,
): Promise<Ad[]> {
  if (state.seenUrls.has(url)) {
    state.wrapperLoopUrl = url;
    return [];
  }
  state.seenUrls.add(url);

  try {
    const fetched = await fetchHop(url, state.fetchImpl, state.timeoutMs);
    state.chain.push(fetched.hop);
    return visitXml(state, fetched.body, url, wrapperDepth);
  } catch (error) {
    if (error instanceof FetchHopError) {
      state.chain.push(error.hop);
      if (error.kind === "timeout") {
        state.timeout = true;
      } else {
        state.httpError = error.message;
      }
      return [];
    }
    throw error;
  }
}

async function visitXml(
  state: ResolveState,
  xml: string,
  currentUrl: string | null,
  wrapperDepth: number,
): Promise<Ad[]> {
  state.inspected = true;

  let parsed: ParsedDocument;
  try {
    parsed = parseAdDocument(xml);
  } catch (error) {
    state.parseError =
      error instanceof XmlParseError ? error.message : "XML parse failed.";
    return [];
  }

  state.documentKind = parsed.kind;
  if (state.chain.length > 0) {
    state.chain[state.chain.length - 1].vastVersion = parsed.vastVersion;
  }

  if (parsed.kind === "vmap") {
    const ads = [...parsed.ads.filter((ad) => ad.source === "inline")];

    for (const adTagUri of parsed.vmapAdTagUris) {
      const resolved = resolveUrl(adTagUri, currentUrl);
      if (!resolved) {
        state.httpError = `VMAP AdTagURI could not be resolved: ${adTagUri}`;
        continue;
      }
      ads.push(...(await followUrl(state, resolved, 0)));
    }

    const wrapperAds = parsed.ads.filter((ad) => ad.source === "wrapper");
    for (const wrapperUri of parsed.wrapperUris) {
      const resolved = resolveUrl(wrapperUri, currentUrl);
      if (!resolved) {
        state.httpError = `Wrapper URL could not be resolved: ${wrapperUri}`;
        continue;
      }
      ads.push(
        ...mergeWrapperTracking(wrapperAds, await followUrl(state, resolved, 1)),
      );
    }

    return ads;
  }

  if (parsed.wrapperUris.length > 0) {
    if (wrapperDepth >= MAX_WRAPPER_DEPTH) {
      state.wrapperDepthExceeded = true;
      return parsed.ads;
    }

    const nextUri = parsed.wrapperUris[0];
    const resolved = resolveUrl(nextUri, currentUrl);
    if (!resolved) {
      state.httpError = `Wrapper URL could not be resolved: ${nextUri}`;
      return parsed.ads;
    }

    const resolvedAds = await followUrl(state, resolved, wrapperDepth + 1);
    return mergeWrapperTracking(
      parsed.ads.filter((ad) => ad.source === "wrapper"),
      resolvedAds,
    );
  }

  return parsed.ads;
}

export async function inspectAdTag(
  input: InspectInput,
  options: InspectOptions = {},
): Promise<InspectResult> {
  const state: ResolveState = {
    chain: [],
    seenUrls: new Set<string>(),
    fetchImpl: options.fetchImpl ?? fetch,
    timeoutMs: options.timeoutMs,
    parseError: null,
    httpError: null,
    timeout: false,
    wrapperLoopUrl: null,
    wrapperDepthExceeded: false,
    documentKind: null,
    inspected: false,
  };

  let ads: Ad[] = [];
  if (input.tagUrl) {
    ads = await followUrl(state, input.tagUrl, 0);
  } else if (input.rawXml) {
    ads = await visitXml(state, input.rawXml, null, 0);
  }

  const findings = evaluateRules({
    ads,
    chain: state.chain,
    documentKind: state.documentKind,
    parseError: state.parseError,
    httpError: state.httpError,
    timeout: state.timeout,
    wrapperLoopUrl: state.wrapperLoopUrl,
    wrapperDepthExceeded: state.wrapperDepthExceeded,
    inspected: state.inspected,
  });

  return {
    chain: state.chain,
    ads,
    findings,
    summary: summarizeFindings(findings),
  };
}
