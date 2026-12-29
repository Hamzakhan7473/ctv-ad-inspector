import type { Ad, Finding, Hop, MediaFile } from "./types.js";

const JS_OR_VPAID_TYPES = new Set([
  "application/javascript",
  "application/x-javascript",
  "text/javascript",
  "application/x-shockwave-flash",
]);

const CTV_MEDIA_TYPES = new Set([
  "video/mp4",
  "video/webm",
  "video/3gpp",
  "application/x-mpegurl",
  "application/vnd.apple.mpegurl",
  "application/mpegurl",
]);

export type RuleContext = {
  ads: Ad[];
  chain: Hop[];
  documentKind: "vast" | "vmap" | "unknown" | null;
  parseError: string | null;
  httpError: string | null;
  timeout: boolean;
  wrapperLoopUrl: string | null;
  wrapperDepthExceeded: boolean;
  inspected: boolean;
};

function finding(
  id: string,
  severity: Finding["severity"],
  message: string,
  howToFix: string,
  vastErrorCode?: number,
): Finding {
  return vastErrorCode == null
    ? { id, severity, message, howToFix }
    : { id, severity, message, howToFix, vastErrorCode };
}

function isHttps(url: string): boolean {
  return url.startsWith("https://");
}

function isHttpUrl(url: string): boolean {
  return url.startsWith("http://") || url.startsWith("https://");
}

function collectAdUrls(ad: Ad): string[] {
  const urls = [...ad.impressions, ...ad.errorUrls];
  if (ad.wrapperUri) {
    urls.push(ad.wrapperUri);
  }

  for (const creative of ad.creatives) {
    if (creative.clickThrough) {
      urls.push(creative.clickThrough);
    }
    urls.push(...creative.mediaFiles.map((file) => file.url).filter(Boolean));
    urls.push(...Object.values(creative.trackingEvents).flat());
  }

  return urls;
}

function isVpaidOrJs(file: MediaFile): boolean {
  const type = file.type?.toLowerCase() ?? "";
  const framework = file.apiFramework?.toLowerCase() ?? "";
  return (
    framework === "vpaid" || JS_OR_VPAID_TYPES.has(type) || type.includes("javascript")
  );
}

function isCtvCompatible(file: MediaFile): boolean {
  if (!file.url || isVpaidOrJs(file)) {
    return false;
  }

  const type = file.type?.toLowerCase() ?? "";
  return CTV_MEDIA_TYPES.has(type);
}

export function evaluateRules(context: RuleContext): Finding[] {
  const findings: Finding[] = [];

  if (context.parseError) {
    findings.push(
      finding(
        "XML_PARSE_ERROR",
        "error",
        `The ad response is not valid XML: ${context.parseError}`,
        "Ask the ad server team to return a well-formed VAST or VMAP document. Open the tag in a browser and check for truncated or HTML error pages.",
        100,
      ),
    );
  }

  if (context.timeout) {
    findings.push(
      finding(
        "WRAPPER_TIMEOUT",
        "error",
        "An ad tag in the wrapper chain took longer than 5 seconds to respond.",
        "Check the slow hop in the chain timeline. Ask that ad server to reduce latency or raise timeouts only after confirming the endpoint is healthy.",
        301,
      ),
    );
  }

  if (context.httpError) {
    findings.push(
      finding(
        "HTTP_ERROR",
        "error",
        context.httpError,
        "Open the failing URL and confirm it returns HTTP 200 with XML. A 404, 500, or blocked request will stop the player before an ad can load.",
      ),
    );
  }

  if (context.wrapperLoopUrl) {
    findings.push(
      finding(
        "WRAPPER_LOOP",
        "error",
        `The wrapper chain requested the same URL twice: ${context.wrapperLoopUrl}`,
        "Trace each VASTAdTagURI and remove the circular redirect. A wrapper must eventually resolve to an InLine ad.",
      ),
    );
  }

  if (context.wrapperDepthExceeded) {
    findings.push(
      finding(
        "WRAPPER_DEPTH_EXCEEDED",
        "error",
        "The wrapper chain is deeper than 5 hops, so inspection stopped.",
        "Shorten the redirect chain. Each extra wrapper adds latency and another chance for the ad call to fail on a TV device.",
        302,
      ),
    );
  }

  if (
    context.inspected &&
    !context.parseError &&
    context.documentKind === "vast" &&
    context.ads.length === 0
  ) {
    findings.push(
      finding(
        "EMPTY_VAST_NO_FILL",
        "warning",
        "The VAST response contains no ads. This is usually a no-fill.",
        "Confirm the ad request includes the right placement, size, and consent signals. If fill is expected, ask the ad server why it returned an empty VAST.",
        303,
      ),
    );
  }

  const inlineAds = context.ads.filter((ad) => ad.source === "inline");

  for (const ad of inlineAds) {
    if (ad.impressions.length === 0) {
      findings.push(
        finding(
          "MISSING_IMPRESSION",
          "error",
          `Ad ${ad.id ?? "(no id)"} has no impression tracker.`,
          "Add at least one <Impression> URL. Without it, the player cannot prove the ad was shown, and billing or reporting will under-count.",
        ),
      );
    }

    if (ad.creatives.length === 0) {
      findings.push(
        finding(
          "MISSING_MEDIAFILE",
          "error",
          `Ad ${ad.id ?? "(no id)"} has no linear creative with a media file.`,
          "Include a <Linear> creative with at least one <MediaFile> that a TV player can download.",
          403,
        ),
      );
    }

    for (const creative of ad.creatives) {
      const usableFiles = creative.mediaFiles.filter((file) => file.url.trim());
      if (usableFiles.length === 0) {
        findings.push(
          finding(
            "MISSING_MEDIAFILE",
            "error",
            `Ad ${ad.id ?? "(no id)"} is missing a usable MediaFile URL.`,
            "Give every MediaFile a reachable URL. Empty or missing files cause VAST error 403 and the ad will not play.",
            403,
          ),
        );
      }

      if (creative.durationSeconds == null) {
        findings.push(
          finding(
            "BAD_DURATION",
            "error",
            `Ad ${ad.id ?? "(no id)"} has a missing or malformed duration (${creative.durationRaw ?? "none"}).`,
            "Set <Duration> to HH:MM:SS or HH:MM:SS.mmm, for example 00:00:30. Players use duration to fire quartile events.",
            101,
          ),
        );
      }

      if (usableFiles.length > 0 && !usableFiles.some(isCtvCompatible)) {
        findings.push(
          finding(
            "NO_CTV_COMPATIBLE_MEDIA",
            "error",
            `Ad ${ad.id ?? "(no id)"} has no CTV-friendly media file. The available files look like VPAID or JavaScript creatives.`,
            "Provide a progressive MP4 or HLS MediaFile. Most connected TV devices cannot run VPAID or browser JavaScript ads.",
          ),
        );
      }
    }
  }

  const insecure = new Set<string>();
  for (const hop of context.chain) {
    if (isHttpUrl(hop.url) && !isHttps(hop.url)) {
      insecure.add(hop.url);
    }
  }
  for (const ad of context.ads) {
    for (const url of collectAdUrls(ad)) {
      if (isHttpUrl(url) && !isHttps(url)) {
        insecure.add(url);
      }
    }
  }

  if (insecure.size > 0) {
    findings.push(
      finding(
        "NON_HTTPS_URL",
        "warning",
        `Found ${insecure.size} non-HTTPS URL(s). Many TV apps block insecure ad and tracking calls.`,
        "Serve the tag, media files, and trackers over HTTPS. Mixed HTTP URLs often fail silently on CTV devices.",
      ),
    );
  }

  return findings;
}

export function summarizeFindings(findings: Finding[]) {
  return {
    errors: findings.filter((item) => item.severity === "error").length,
    warnings: findings.filter((item) => item.severity === "warning").length,
    info: findings.filter((item) => item.severity === "info").length,
  };
}
