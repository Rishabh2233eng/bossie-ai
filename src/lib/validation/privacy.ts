import { z } from "zod";

export const REQUEST_TYPES = ["correction", "deletion", "grievance"] as const;

export const requestSchema = z
  .object({
    type: z.enum(REQUEST_TYPES, { error: "Choose a request type." }),
    details: z.string().trim().max(2000, "Please keep the details under 2000 characters.").nullable(),
  })
  .superRefine((v, ctx) => {
    if (v.type !== "deletion" && (!v.details || v.details.length < 10)) {
      ctx.addIssue({ code: "custom", message: "Please describe your request in at least 10 characters.", path: ["details"] });
    }
  });

export function cleanRequest(i: { type?: unknown; details?: unknown }) {
  const d = typeof i.details === "string" && i.details.trim() !== "" ? i.details.trim() : null;
  return requestSchema.safeParse({ type: i.type, details: d });
}
