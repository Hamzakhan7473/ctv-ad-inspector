# VAST, VMAP, and wrappers

This note explains the ad-delivery terms used by the inspector. The goal is to
make a failed TV ad call understandable without reading the IAB spec first.

## What a video ad tag is

A streaming app does not usually store the commercial itself. It calls an **ad
tag**: a URL that returns XML describing which video to play and which tracking
pixels to fire. The inspector fetches that URL, follows redirects, and explains
what came back.

## VAST

**VAST** (Video Ad Serving Template) is the XML format for one ad response.
Common versions are 2.0, 3.0, and 4.x. A typical inline VAST document includes:

- **Ad id** — identifier for the spot
- **Impression URLs** — pixels fired when the ad starts showing
- **Linear creative** — the video itself
- **Duration** — length as `HH:MM:SS`
- **MediaFiles** — playable files, with type, bitrate, and size
- **Tracking events** — start, first quartile, midpoint, third quartile, complete
- **Click-through** — landing page if the viewer can click
- **Error URLs** — pixels fired when playback fails

An empty `<VAST>` with no `<Ad>` usually means **no fill**: the ad server chose
not to return a commercial.

## Wrappers

A **wrapper** is a VAST document that does not contain the video. It points at
another tag with `<VASTAdTagURI>`. Ad tech often chains wrappers: publisher →
SSP → advertiser. Each hop adds latency. The inspector follows up to 5 wrapper
hops, records status and timing for each one, and stops if the same URL appears
twice.

## VMAP

**VMAP** (Video Multiple Ad Playlist) describes an ad schedule for a piece of
content. Each `<AdBreak>` has a `timeOffset`:

- `start` — pre-roll, before the show
- `00:10:00` — mid-roll, 10 minutes in
- `end` — post-roll, after the show

An AdBreak can embed VAST or point at another ad tag.

## Quartiles

Quartiles are progress checkpoints: 25%, 50%, and 75% of the ad. Combined with
`start` and `complete`, they show whether viewers stayed through the spot.
Missing quartile trackers do not always stop playback, but they break reporting.

## Tracking and HTTPS

TV apps often block plain `http://` calls. Media files and trackers should use
HTTPS. Connected TV devices also struggle with **VPAID** or JavaScript
creatives, which expect a browser. A CTV-friendly response includes MP4 or HLS.

## VAST error codes

Players report numeric codes when an ad fails. The inspector maps findings to
the common ones:

| Code | Meaning |
| --- | --- |
| 100 | XML parsing error |
| 101 | Schema or validation error, including a bad duration |
| 301 | Wrapper timeout |
| 302 | Wrapper limit reached |
| 303 | Empty VAST / no fill |
| 403 | Could not find a media file |
| 900 | Undefined error |

Use the hop timeline first: find the last successful XML response, then read
the findings for that document.

## Player events

The player test bench records these ad lifecycle events:

- **AD_LOADED** — the creative is ready
- **IMPRESSION** — the ad started showing; this is the billable view in many setups
- **STARTED** and quartiles — playback progress through 25%, 50%, and 75%
- **COMPLETE** or **SKIPPED** — how the break ended
- **AD_ERROR** — the numeric error code and message when the tag fails

A healthy pre-roll usually logs loaded → impression → start → quartiles →
complete. An empty or broken tag often stops at **AD_ERROR**.

## SSAI vs client-side insertion

**Client-side ad insertion (CSAI)** is what the player test bench does. The app
plays the content stream, pauses at a break, calls an ad tag, plays the
commercial in the player, then resumes content. The TV app owns timing,
tracking, and error handling. If the ad call is slow, the viewer sees a stall
or a skipped break.

**Server-side ad insertion (SSAI)** stitches ad segments into the content
playlist on the server. The player receives one HLS media playlist. Content
segments and ad segments sit in the same list, usually separated by
`#EXT-X-DISCONTINUITY` because the encoder timestamps restart. The player does
not make a separate ad call at the break.

HLS can only cut on segment boundaries. A break requested at 10 seconds in a
playlist of 6-second segments snaps to 6 or 12. `#EXT-X-TARGETDURATION` must be
at least as large as the longest segment, including ad segments. The stitched
ad duration should match the ad playlist, or playback and reporting drift.

SSAI is common on CTV because many TV players handle one continuous stream more
reliably than a CSAI ad SDK. The tradeoff is that tracking and skip controls
move to the server or to playlist metadata, and a bad stitch can break the
whole stream.
