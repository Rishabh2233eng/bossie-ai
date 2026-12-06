import { z } from "zod";
import { FUNDING_TYPE_VALUES } from "@/lib/funding/matching";
import { INDIAN_STATES, INDUSTRIES, STAGES } from "@/config/india";

const realDate = (s: string) => {
  const d = new Date(s + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};
const isHttp = (v: string) => {
  try {
    const u = new URL(v);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
};
const url = z.string().trim().max(500, "A web address is too long.").refine(isHttp, "Enter full web addresses starting with https://");
const amount = z.number({ error: "Enter valid amounts in rupees." }).min(0, "Amounts cannot be negative.").max(1e12, "An amount is too large.").nullable();
const subset = (allowed: string[], msg: string) => z.array(z.string()).max(60).refine((a) => a.every((x) => allowed.includes(x)), msg);

export const fundingSchema = z
  .object({
    organization: z.string().trim().min(1, "Enter the organization name.").max(200, "Organization name is too long."),
    name: z.string().trim().min(1, "Enter the opportunity name.").max(200, "Opportunity name is too long."),
    funding_type: z.enum(FUNDING_TYPE_VALUES, { error: "Choose a funding type." }),
    industries: subset(INDUSTRIES, "Unknown industry."),
    stages: subset(STAGES.map((s) => s.value), "Unknown startup stage."),
    states: subset(INDIAN_STATES, "Unknown state."),
    eligibility: z.string().trim().min(1, "Enter the eligibility requirements as the official source states them.").max(3000, "Eligibility text is too long."),
    geographic_notes: z.string().trim().max(1000, "Geographic notes are too long.").nullable(),
    min_amount_inr: amount,
    max_amount_inr: amount,
    deadline: z.string().refine(realDate, "Enter a valid deadline date.").nullable(),
    website_url: url,
    application_url: url.nullable(),
    source_name: z.string().trim().max(200, "Source name is too long.").nullable(),
    source_url: url.nullable(),
    verify: z.boolean(),
    confirm: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.min_amount_inr !== null && v.max_amount_inr !== null && v.min_amount_inr > v.max_amount_inr) {
      ctx.addIssue({ code: "custom", message: "The minimum amount cannot be more than the maximum.", path: ["min_amount_inr"] });
    }
    if (v.verify) {
      if (!v.source_name) ctx.addIssue({ code: "custom", message: "Enter the official source name before verifying.", path: ["source_name"] });
      if (!v.source_url) ctx.addIssue({ code: "custom", message: "Enter the official source link before verifying.", path: ["source_url"] });
      if (!v.confirm) ctx.addIssue({ code: "custom", message: "Tick the box to confirm you checked these details against the official source.", path: ["confirm"] });
    }
  });

export function parseFundingForm(fd: FormData) {
  const s = (k: string) => {
    const v = fd.get(k);
    return typeof v === "string" && v.trim() !== "" ? v.trim() : null;
  };
  const n = (k: string) => {
    const v = s(k);
    return v === null ? null : Number(v);
  };
  const all = (k: string) => fd.getAll(k).filter((x): x is string => typeof x === "string");
  return fundingSchema.safeParse({
    organization: s("organization") ?? "",
    name: s("name") ?? "",
    funding_type: s("funding_type") ?? "",
    industries: all("industries"),
    stages: all("stages"),
    states: all("states"),
    eligibility: s("eligibility") ?? "",
    geographic_notes: s("geographic_notes"),
    min_amount_inr: n("min_amount_inr"),
    max_amount_inr: n("max_amount_inr"),
    deadline: s("deadline"),
    website_url: s("website_url") ?? "",
    application_url: s("application_url"),
    source_name: s("source_name"),
    source_url: s("source_url"),
    verify: fd.get("intent") === "verify",
    confirm: fd.get("confirm") === "on",
  });
}
