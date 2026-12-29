"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import type Player from "video.js/dist/types/player.js";
import {
  mapSdkEventType,
  type AdEventPayload,
  type LiveAdEvent,
} from "@/lib/ad-events";
import { postAdEvents } from "@/lib/events-client";
import {
  CONTENT_VIDEO_SRC,
  DEVICE_TYPES,
  SAMPLE_TAGS,
  withCorrelator,
  type DeviceType,
} from "@/lib/sample-tags";
import "video.js/dist/video-js.css";
import "videojs-contrib-ads/dist/videojs-contrib-ads.css";
import "videojs-ima/dist/videojs.ima.css";

type ImaPlayer = Player & {
  ima: ((options: { adTagUrl: string; id: string }) => void) & {
    initializeAdDisplayContainer: () => void;
  };
};

type AdsManagerLike = {
  addEventListener: (type: string, listener: (event: AdSdkEvent) => void) => void;
};

type AdsLoaderLike = {
  addEventListener: (type: string, listener: (event: AdSdkEvent) => void) => void;
};

type AdSdkEvent = {
  type: string;
  getError?: () => { getErrorCode?: () => number; getMessage?: () => string };
};

type ImaNamespace = {
  AdEvent: { Type: Record<string, string> };
  AdErrorEvent: { Type: { AD_ERROR: string } };
};

declare global {
  interface Window {
    google?: { ima?: ImaNamespace };
  }
}

export function PlayerBench() {
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<ImaPlayer | null>(null);
  const queueRef = useRef<AdEventPayload[]>([]);
  const sessionRef = useRef("");
  const tagIdRef = useRef(SAMPLE_TAGS[0].id);
  const deviceRef = useRef<DeviceType>("ctv");
  const flushTimerRef = useRef<number | null>(null);
  const scheduleFlushRef = useRef<() => void>(() => undefined);

  const [sdkReady, setSdkReady] = useState(false);
  const [tagId, setTagId] = useState(SAMPLE_TAGS[0].id);
  const [deviceType, setDeviceType] = useState<DeviceType>("ctv");
  const [events, setEvents] = useState<LiveAdEvent[]>([]);
  const [status, setStatus] = useState("Load a sample tag, then start playback.");
  const [persistError, setPersistError] = useState<string | null>(null);

  const selectedTag = SAMPLE_TAGS.find((tag) => tag.id === tagId) ?? SAMPLE_TAGS[0];

  useEffect(() => {
    tagIdRef.current = tagId;
    deviceRef.current = deviceType;
  }, [tagId, deviceType]);

  async function flushQueue() {
    const batch = queueRef.current.splice(0, queueRef.current.length);
    if (batch.length === 0) {
      return;
    }

    try {
      const inserted = await postAdEvents(batch);
      setPersistError(null);
      setStatus(`Saved ${inserted} event${inserted === 1 ? "" : "s"} to the API.`);
    } catch (error) {
      queueRef.current.unshift(...batch);
      setPersistError(
        error instanceof Error ? error.message : "Could not save ad events.",
      );
      scheduleFlushRef.current();
    }
  }

  useEffect(() => {
    scheduleFlushRef.current = () => {
      if (flushTimerRef.current !== null) {
        return;
      }
      flushTimerRef.current = window.setTimeout(() => {
        flushTimerRef.current = null;
        void flushQueue();
      }, 600);
    };
  });

  useEffect(() => {
    if (!sdkReady || !containerRef.current) {
      return;
    }

    let disposed = false;
    const container = containerRef.current;
    sessionRef.current = crypto.randomUUID();
    setEvents([]);
    setPersistError(null);
    setStatus("Player ready. Start playback to request ads.");

    async function setup() {
      const videojs = (await import("video.js")).default;
      await import("videojs-contrib-ads");
      await import("videojs-ima");

      if (disposed || !container) {
        return;
      }

      container.replaceChildren();
      const videoEl = document.createElement("video");
      videoEl.className = "video-js vjs-big-play-centered vjs-fluid";
      videoEl.setAttribute("playsinline", "true");
      container.appendChild(videoEl);

      const player = videojs(videoEl, {
        controls: true,
        fluid: true,
        preload: "auto",
        sources: [{ src: CONTENT_VIDEO_SRC, type: "video/mp4" }],
      }) as ImaPlayer;

      playerRef.current = player;

      const record = (sdkEvent: AdSdkEvent) => {
        const eventType = mapSdkEventType(sdkEvent.type);
        if (!eventType) {
          return;
        }

        const error = sdkEvent.getError?.();
        const payload: AdEventPayload = {
          sessionId: sessionRef.current,
          tagId: tagIdRef.current,
          deviceType: deviceRef.current,
          eventType,
          errorCode: error?.getErrorCode?.() ?? null,
          errorMessage: error?.getMessage?.() ?? null,
          ts: new Date().toISOString(),
        };

        setEvents((current) => [
          { ...payload, id: `${payload.ts}-${payload.eventType}-${current.length}` },
          ...current,
        ]);
        queueRef.current.push(payload);
        scheduleFlushRef.current();
      };

      player.on("ads-loader", (event: { adsLoader?: AdsLoaderLike }) => {
        const ima = window.google?.ima;
        if (!ima || !event.adsLoader) {
          return;
        }
        event.adsLoader.addEventListener(ima.AdErrorEvent.Type.AD_ERROR, record);
      });

      player.on("ads-manager", (event: { adsManager?: AdsManagerLike }) => {
        const ima = window.google?.ima;
        const adsManager = event.adsManager;
        if (!ima || !adsManager) {
          return;
        }

        const types = [
          ima.AdEvent.Type.LOADED,
          ima.AdEvent.Type.IMPRESSION,
          ima.AdEvent.Type.STARTED,
          ima.AdEvent.Type.FIRST_QUARTILE,
          ima.AdEvent.Type.MIDPOINT,
          ima.AdEvent.Type.THIRD_QUARTILE,
          ima.AdEvent.Type.COMPLETE,
          ima.AdEvent.Type.SKIPPED,
        ];
        for (const type of types) {
          adsManager.addEventListener(type, record);
        }
        adsManager.addEventListener(ima.AdErrorEvent.Type.AD_ERROR, record);
      });

      player.ima({
        adTagUrl: withCorrelator(selectedTag.adTagUrl),
        id: "content_video",
      });
    }

    void setup();

    return () => {
      disposed = true;
      playerRef.current?.dispose();
      playerRef.current = null;
      container.replaceChildren();
    };
  }, [sdkReady, selectedTag.adTagUrl, selectedTag.id, deviceType]);

  function startPlayback() {
    const player = playerRef.current;
    if (!player) {
      setStatus("The player is still loading.");
      return;
    }

    if (typeof player.ima !== "function") {
      setStatus("The player is still loading.");
      return;
    }

    player.ima.initializeAdDisplayContainer();
    void player.play();
    setStatus("Playback started. Watch the event log for ad lifecycle events.");
  }

  function markSdkReady() {
    setSdkReady(true);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(20rem,1fr)]">
      <Script
        src="https://imasdk.googleapis.com/js/sdkloader/ima3.js"
        strategy="afterInteractive"
        onLoad={markSdkReady}
        onReady={markSdkReady}
      />

      <section className="flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium text-zinc-700">Sample ad tag</span>
            <select
              className="rounded-lg border border-zinc-300 bg-white px-3 py-2"
              value={tagId}
              onChange={(event) => setTagId(event.target.value)}
            >
              {SAMPLE_TAGS.map((tag) => (
                <option key={tag.id} value={tag.id}>
                  {tag.label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium text-zinc-700">Device</span>
            <select
              className="rounded-lg border border-zinc-300 bg-white px-3 py-2"
              value={deviceType}
              onChange={(event) => setDeviceType(event.target.value as DeviceType)}
            >
              {DEVICE_TYPES.map((device) => (
                <option key={device.id} value={device.id}>
                  {device.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <p className="text-sm leading-6 text-zinc-600">{selectedTag.description}</p>

        <div
          data-vjs-player
          className="min-h-[240px] overflow-hidden rounded-xl bg-black"
          ref={containerRef}
        />

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={startPlayback}
            className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white"
          >
            Start playback
          </button>
          <p className="text-sm text-zinc-600">{status}</p>
        </div>
        {persistError ? (
          <p className="text-sm text-red-700">
            Could not persist events: {persistError}
          </p>
        ) : null}
      </section>

      <section className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-5">
        <div>
          <h2 className="text-lg font-semibold">Live event log</h2>
          <p className="mt-1 text-sm leading-6 text-zinc-600">
            Quartiles mark 25%, 50%, and 75% of the ad. Each row includes the selected
            device so later analytics can compare CTV, mobile, and desktop.
          </p>
        </div>
        <ol className="flex max-h-[32rem] flex-col gap-2 overflow-auto text-sm">
          {events.length === 0 ? (
            <li className="rounded-lg bg-zinc-50 px-3 py-2 text-zinc-500">
              No ad events yet.
            </li>
          ) : (
            events.map((event) => (
              <li key={event.id} className="rounded-lg bg-zinc-50 px-3 py-2">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-medium">{event.eventType}</span>
                  <span className="text-xs text-zinc-500">
                    {new Date(event.ts).toLocaleTimeString()}
                  </span>
                </div>
                <p className="mt-1 text-xs text-zinc-600">
                  {event.tagId} · {event.deviceType}
                  {event.errorCode != null
                    ? ` · error ${event.errorCode}${event.errorMessage ? `: ${event.errorMessage}` : ""}`
                    : ""}
                </p>
              </li>
            ))
          )}
        </ol>
      </section>
    </div>
  );
}
