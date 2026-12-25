import { z } from "zod";

const isHttp = (v: string) => { try { const u = new URL(v); return u.protocol === "https:" || u.protocol === "http:"; } catch { return false; } };
const nn = (v: FormDataEntryValue | null) => (typeof v === "string" && v.trim() !== "" ? v.trim() : null);

export const itemSchema = z.object({
  title: z.string().trim().min(1, "Enter a title.").max(150, "Title is too long."),
  description: z.string().trim().max(1500, "Description is too long.").nullable(),
  authority: z.string().trim().max(150, "Authority name is too long.").nullable(),
  applies_to: z.string().trim().max(300, "'Applies to' is too long.").nullable(),
  source_url: z.string().max(500, "The source link is too long.").nullable().refine((v) => v === null || isHttp(v), "The official source must be a full web address starting with https://"),
  sort_order: z.number({ error: "Order must be a number." }).int("Order must be a whole number.").min(0).max(1000),
  verify: z.boolean(),
  confirm: z.boolean(),
}).superRefine((v, ctx) => {
  if (!v.verify) return;
  if (!v.description) ctx.addIssue({ code: "custom", message: "Write the description from the official source before verifying.", path: ["description"] });
  if (!v.source_url) ctx.addIssue({ code: "custom", message: "Paste the official source link before verifying.", path: ["source_url"] });
  if (!v.confirm) ctx.addIssue({ code: "custom", message: "Tick the box to confirm you checked this against the official source.", path: ["confirm"] });
});

export function parseItemForm(fd: FormData) {
  const so = nn(fd.get("sort_order"));
  return itemSchema.safeParse({
    title: nn(fd.get("title")) ?? "", description: nn(fd.get("description")), authority: nn(fd.get("authority")),
    applies_to: nn(fd.get("applies_to")), source_url: nn(fd.get("source_url")), sort_order: so === null ? 100 : Number(so),
    verify: fd.get("intent") === "verify", confirm: fd.get("confirm") === "on",
  });
}
