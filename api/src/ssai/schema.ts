import { z } from "zod";

export const stitchRequestSchema = z.object({
  contentPlaylist: z.string().min(1),
  adPlaylist: z.string().min(1),
  breakAtSeconds: z.number().finite().nonnegative(),
});

export const validateRequestSchema = z.object({
  playlist: z.string().min(1),
  contentPlaylist: z.string().min(1).optional(),
  adPlaylist: z.string().min(1).optional(),
  breakAtSeconds: z.number().finite().nonnegative().optional(),
});
