import { z } from "zod";

export const inspectRequestSchema = z
  .object({
    tagUrl: z.string().url().optional(),
    rawXml: z.string().min(1).optional(),
  })
  .refine((value) => Boolean(value.tagUrl) !== Boolean(value.rawXml), {
    message: "Provide exactly one of tagUrl or rawXml.",
  })
  .refine(
    (value) =>
      !value.tagUrl ||
      value.tagUrl.startsWith("http://") ||
      value.tagUrl.startsWith("https://"),
    { message: "tagUrl must be an HTTP or HTTPS URL." },
  );

export type InspectRequest = z.infer<typeof inspectRequestSchema>;
