export const SAMPLE_CONTENT_PLAYLIST = `#EXTM3U
#EXT-X-VERSION:3
#EXT-X-TARGETDURATION:6
#EXT-X-MEDIA-SEQUENCE:0
#EXTINF:6.000,
content0.ts
#EXTINF:6.000,
content1.ts
#EXTINF:6.000,
content2.ts
#EXTINF:6.000,
content3.ts
#EXT-X-ENDLIST
`;

export const SAMPLE_AD_PLAYLIST = `#EXTM3U
#EXT-X-VERSION:3
#EXT-X-TARGETDURATION:5
#EXT-X-MEDIA-SEQUENCE:0
#EXTINF:5.000,
ad0.ts
#EXTINF:5.000,
ad1.ts
#EXT-X-ENDLIST
`;

export function loadSsaiSamples(): {
  contentPlaylist: string;
  adPlaylist: string;
} {
  return {
    contentPlaylist: SAMPLE_CONTENT_PLAYLIST,
    adPlaylist: SAMPLE_AD_PLAYLIST,
  };
}
