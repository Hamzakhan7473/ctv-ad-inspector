import { z } from "zod";

export const analyticsQuerySchema = z.object({
  tagId: z.string().min(1).optional(),
  deviceType: z.enum(["ctv", "mobile", "desktop"]).optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
});
