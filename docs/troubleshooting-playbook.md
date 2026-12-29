# Troubleshooting playbook

Use this playbook with the inspector findings on `/inspect`. Each rule lists
what you will see, why it happens, how to fix it, and the VAST error code a
player is likely to report.

Start with the wrapper chain. The last successful XML hop is usually the
document that failed. Then match the finding id below.

VAST codes follow the common IAB mapping used by this project. Some inspector
rules have no official VAST code; those rows say so.

## XML_PARSE_ERROR

| | |
| --- | --- |
| Severity | error |
| VAST error code | 100 |

**Symptoms.** The inspector cannot parse the response. The hop timeline may
show HTTP 200 with a body that is HTML, truncated XML, or plain text.

**Root cause.** The ad server returned something other than well-formed VAST
or VMAP. Common cases are an HTML error page, a gateway timeout page, or a
cut-off response.

**Fix.** Open the failing URL and confirm the body starts with `<VAST` or
`<VMAP`. Ask the ad server team to return XML with `Content-Type` that
matches. Retry after the upstream error is gone.

## WRAPPER_TIMEOUT

| | |
| --- | --- |
| Severity | error |
| VAST error code | 301 |

**Symptoms.** Inspection stops after about 5 seconds. The hop timeline shows
a slow or unfinished request.

**Root cause.** One wrapper hop did not respond within the inspector timeout.
On a TV, the player often gives up even sooner and skips the break.

**Fix.** Identify the slow hop. Check that host's latency, DNS, and TLS.
Shorten the wrapper chain so the player has fewer round trips before the
creative.

## HTTP_ERROR

| | |
| --- | --- |
| Severity | error |
| VAST error code | none assigned by the inspector; players often report 301 or 900 |

**Symptoms.** A hop fails, or a wrapper URI cannot be resolved. The built-in
**Broken wrapper** example shows `Wrapper URL could not be resolved:
://broken-wrapper`.

**Root cause.** The next tag URL is malformed, returns a non-success status,
or cannot be fetched. A 404, 500, blocked host, or invalid URI stops the
chain before an InLine creative is found.

**Fix.** Open the failing URL. Confirm it is an absolute `https://` address
and returns HTTP 200 with XML. Repair or replace the `VASTAdTagURI`.

## WRAPPER_LOOP

| | |
| --- | --- |
| Severity | error |
| VAST error code | none assigned by the inspector; players often report 302 or 900 |

**Symptoms.** The chain requests the same URL twice and inspection stops.

**Root cause.** Two wrappers point at each other, or a tag redirects back to
an earlier hop. The player would keep following redirects until its own
limit.

**Fix.** Trace every `VASTAdTagURI`. Remove the circular hop so the chain
ends at an InLine ad.

## WRAPPER_DEPTH_EXCEEDED

| | |
| --- | --- |
| Severity | error |
| VAST error code | 302 |

**Symptoms.** Inspection stops after 5 wrapper hops. The timeline is a long
redirect list with no InLine creative.

**Root cause.** Publisher, SSP, reseller, and advertiser wrappers stacked
past the inspector limit. Each extra hop adds latency and another failure
point on CTV.

**Fix.** Collapse unnecessary wrappers. Aim for a short chain that resolves
to an InLine VAST with media files.

## EMPTY_VAST_NO_FILL

| | |
| --- | --- |
| Severity | warning |
| VAST error code | 303 |

**Symptoms.** The response is valid VAST with no `<Ad>` elements. The UI
reports no fill.

**Root cause.** The ad server chose not to return a commercial. That can be
normal unsold inventory, or a request that missed placement, size, geo, or
consent signals.

**Fix.** Confirm the ad request parameters. If fill is expected, ask the ad
server why it returned an empty VAST. The **No fill** example reproduces
this case.

## MISSING_IMPRESSION

| | |
| --- | --- |
| Severity | error |
| VAST error code | none assigned by the inspector |

**Symptoms.** An InLine ad has no `<Impression>` URL. Playback might still
start, but reporting cannot prove the ad was shown.

**Root cause.** The creative XML omitted impression trackers. Billing and
delivery dashboards then under-count.

**Fix.** Add at least one HTTPS `<Impression>` pixel on the InLine ad.
Wrapper impressions should also be preserved when the chain resolves.

## MISSING_MEDIAFILE

| | |
| --- | --- |
| Severity | error |
| VAST error code | 403 |

**Symptoms.** The ad has no linear creative, or every `MediaFile` URL is
empty. The ads table shows zero media files.

**Root cause.** The player has nothing to download. VAST error 403 is the
usual player report.

**Fix.** Include a `<Linear>` creative with at least one reachable
`<MediaFile>` URL, type, and size.

## BAD_DURATION

| | |
| --- | --- |
| Severity | error |
| VAST error code | 101 |

**Symptoms.** Duration is missing or not in `HH:MM:SS` / `HH:MM:SS.mmm`
form. Quartile timing cannot be trusted.

**Root cause.** Players use `<Duration>` to fire 25%, 50%, and 75% events.
A bad value is treated as a schema or validation error.

**Fix.** Set duration to a value such as `00:00:30` or `00:00:30.000` that
matches the media file.

## NO_CTV_COMPATIBLE_MEDIA

| | |
| --- | --- |
| Severity | error |
| VAST error code | none assigned by the inspector; playback often fails like a missing usable file |

**Symptoms.** Media files exist, but none are CTV-friendly. The files look
like VPAID, JavaScript, or Flash.

**Root cause.** Most connected TV devices cannot run browser JavaScript
ads. They need progressive MP4 or HLS.

**Fix.** Add a `video/mp4` or HLS `MediaFile` alongside any interactive
creative. Prefer HTTPS CDN URLs.

## NON_HTTPS_URL

| | |
| --- | --- |
| Severity | warning |
| VAST error code | none assigned by the inspector |

**Symptoms.** The tag, a media file, or a tracker uses `http://`. The
inspector counts the insecure URLs.

**Root cause.** Many TV apps block mixed or insecure calls. The ad may
play while impressions silently fail, or the media request may be blocked.

**Fix.** Serve the tag, wrappers, media, and trackers over HTTPS.

## SSAI validator rules

These findings come from `/ssai` and `POST /ssai/validate`. They are HLS
playlist checks. VAST error codes apply to the inspector findings above.

### missing-target-duration

**Symptoms.** The stitched playlist has no `#EXT-X-TARGETDURATION`.

**Root cause.** HLS players use target duration as the maximum segment
length. A missing tag makes the playlist invalid.

**Fix.** Add `#EXT-X-TARGETDURATION` with a value at least as large as the
longest segment, including ad segments.

### segment-exceeds-target-duration

**Symptoms.** An `#EXTINF` duration is larger than `TARGETDURATION`.

**Root cause.** Ad segments are often a different length from content
segments. After stitching, the target must cover the longest one.

**Fix.** Raise `#EXT-X-TARGETDURATION` or split the long segment.

### missing-ad-segments

**Symptoms.** The ad playlist URIs never appear in the stitched playlist.

**Root cause.** The stitch step did not insert the pod.

**Fix.** Insert every ad segment into the content playlist at the break.

### missing-discontinuity

**Symptoms.** Ad segments are not wrapped by `#EXT-X-DISCONTINUITY`.

**Root cause.** Content and ads usually come from different encoders, so
timestamps restart. Players need a discontinuity at each boundary.

**Fix.** Place `#EXT-X-DISCONTINUITY` before the first ad segment and after
the last ad segment.

### break-not-on-boundary

**Symptoms.** Warning: the requested break time is not a content segment
start or end.

**Root cause.** HLS can only cut on segment boundaries. A 10-second request
in a 6-second playlist has to snap.

**Fix.** Move the break to the nearest segment boundary before stitching.
The demo snaps automatically and reports the snapped time.

### ad-duration-mismatch

**Symptoms.** The stitched ad duration does not match the ad playlist total.

**Root cause.** A segment was dropped, duplicated, or given a new `#EXTINF`.

**Fix.** Insert every ad segment once and keep the original durations.
