export type DeviceType = "ctv" | "mobile" | "desktop";

export type SampleTag = {
  id: string;
  label: string;
  description: string;
  adTagUrl: string;
};

const SAMPLE_BASE =
  "https://pubads.g.doubleclick.net/gampad/ads?iu=/21775744923/external";

export const SAMPLE_TAGS: SampleTag[] = [
  {
    id: "single-preroll",
    label: "Single pre-roll",
    description: "One linear ad before the content starts.",
    adTagUrl: `${SAMPLE_BASE}/single_ad_samples&sz=640x480&cust_params=sample_ct%3Dlinear&ciu_szs=300x250%2C728x90&gdfp_req=1&output=vast&unviewed_position_start=1&env=vp&correlator=`,
  },
  {
    id: "skippable",
    label: "Skippable pre-roll",
    description: "A linear ad the viewer can skip after a few seconds.",
    adTagUrl: `${SAMPLE_BASE}/single_preroll_skippable&sz=640x480&ciu_szs=300x250%2C728x90&gdfp_req=1&output=vast&unviewed_position_start=1&env=vp&correlator=`,
  },
  {
    id: "vmap-midroll",
    label: "Mid-roll via VMAP ad rules",
    description: "A VMAP schedule that inserts a skippable mid-roll during content.",
    adTagUrl: `${SAMPLE_BASE}/vmap_skip_ad_samples&sz=640x480&cust_params=sample_ar%3Dmidskiponly&ciu_szs=300x250&gdfp_req=1&ad_rule=1&output=vmap&unviewed_position_start=1&env=vp&cmsid=496&vid=short_onecue&correlator=`,
  },
  {
    id: "vmap-postroll",
    label: "Post-roll",
    description: "A VMAP schedule that plays an ad after the content ends.",
    adTagUrl: `${SAMPLE_BASE}/vmap_ad_samples&sz=640x480&cust_params=sample_ar%3Dpostonly&ciu_szs=300x250&gdfp_req=1&ad_rule=1&output=vmap&unviewed_position_start=1&env=vp&correlator=`,
  },
  {
    id: "redirect-error",
    label: "Error / empty tag",
    description:
      "A sample tag that fails the wrapper redirect and returns no playable ad.",
    adTagUrl: `${SAMPLE_BASE}/single_ad_samples&sz=640x480&cust_params=sample_ct%3Dredirecterror&ciu_szs=300x250%2C728x90&gdfp_req=1&output=vast&unviewed_position_start=1&env=vp&correlator=`,
  },
];

export const DEVICE_TYPES: { id: DeviceType; label: string }[] = [
  { id: "ctv", label: "CTV" },
  { id: "mobile", label: "Mobile" },
  { id: "desktop", label: "Desktop" },
];

export const CONTENT_VIDEO_SRC = "https://vjs.zencdn.net/v/oceans.mp4";

export function withCorrelator(adTagUrl: string, correlator = Date.now()): string {
  if (adTagUrl.includes("correlator=") && !adTagUrl.endsWith("correlator=")) {
    return adTagUrl;
  }
  return `${adTagUrl}${correlator}`;
}
