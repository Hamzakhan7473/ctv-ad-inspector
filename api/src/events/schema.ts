import { z } from "zod";

export const deviceTypeSchema = z.enum(["ctv", "mobile", "desktop"]);

export const adEventSchema = z.object({
  sessionId: z.uuid(),
  tagId: z.string().min(1),
  deviceType: deviceTypeSchema,
  eventType: z.string().min(1),
  errorCode: z.number().int().nullable().optional(),
  errorMessage: z.string().nullable().optional(),
  ts: z.iso.datetime(),
});

export const eventsBatchSchema = z.object({
  events: z.array(adEventSchema).min(1).max(100),
});

export type AdEventInput = z.infer<typeof adEventSchema>;
