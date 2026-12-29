export type ExampleId = "valid" | "no-fill" | "broken-wrapper";

export type InspectExample = {
  id: ExampleId;
  label: string;
  description: string;
  rawXml: string;
};

export const INSPECT_EXAMPLES: InspectExample[] = [
  {
    id: "valid",
    label: "Valid VAST",
    description: "A playable 30-second MP4 with impression tracking.",
    rawXml: `<?xml version="1.0" encoding="UTF-8"?>
<VAST version="3.0">
  <Ad id="vast3-ad" sequence="1">
    <InLine>
      <AdSystem>Sample Ad Server</AdSystem>
      <AdTitle>Valid VAST 3 spot</AdTitle>
      <Impression><![CDATA[https://track.example.com/imp3]]></Impression>
      <Creatives>
        <Creative id="c3">
          <Linear>
            <Duration>00:00:30.000</Duration>
            <TrackingEvents>
              <Tracking event="start"><![CDATA[https://track.example.com/start3]]></Tracking>
              <Tracking event="complete"><![CDATA[https://track.example.com/complete3]]></Tracking>
            </TrackingEvents>
            <VideoClicks>
              <ClickThrough><![CDATA[https://advertiser.example.com/offer]]></ClickThrough>
            </VideoClicks>
            <MediaFiles>
              <MediaFile delivery="progressive" type="video/mp4" width="1920" height="1080" bitrate="2500">
                <![CDATA[https://cdn.example.com/vast3.mp4]]>
              </MediaFile>
            </MediaFiles>
          </Linear>
        </Creative>
      </Creatives>
    </InLine>
  </Ad>
</VAST>`,
  },
  {
    id: "no-fill",
    label: "No fill",
    description: "An empty VAST response with no ads.",
    rawXml: `<?xml version="1.0" encoding="UTF-8"?>
<VAST version="3.0">
</VAST>`,
  },
  {
    id: "broken-wrapper",
    label: "Broken wrapper",
    description: "A wrapper whose next tag URL cannot be resolved.",
    rawXml: `<?xml version="1.0" encoding="UTF-8"?>
<VAST version="3.0">
  <Ad id="broken-wrapper">
    <Wrapper>
      <AdSystem>Sample Wrapper</AdSystem>
      <VASTAdTagURI><![CDATA[://broken-wrapper]]></VASTAdTagURI>
      <Impression><![CDATA[https://track.example.com/wrapper-imp]]></Impression>
      <Error><![CDATA[https://track.example.com/wrapper-error]]></Error>
    </Wrapper>
  </Ad>
</VAST>`,
  },
];
