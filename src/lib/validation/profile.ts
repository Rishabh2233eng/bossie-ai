import { z } from "zod";

const optText = z.string().trim().max(100, "One of the fields is too long.").nullable();

export const profileSchema = z.object({
  full_name: z.string().trim().min(1, "Please enter your name.").max(100, "Name is too long."),
  state: optText,
  city: optText,
  preferred_language: z.string().min(2).max(10),
  experience_level: z.enum(["none", "beginner", "intermediate", "experienced"]).nullable(),
  business_stage: z.enum(["idea", "validating", "building", "launched", "scaling"]).nullable(),
  budget_inr: z
    .number({ error: "Enter a valid budget in rupees." })
    .min(0, "Budget cannot be negative.")
    .max(10000000000, "Budget is too large.")
    .nullable(),
  industry: optText,
});

export function parseProfileForm(fd: FormData) {
  const s = (k: string) => {
    const v = fd.get(k);
    return typeof v === "string" && v.trim() !== "" ? v.trim() : null;
  };
  const budget = s("budget_inr");
  return profileSchema.safeParse({
    full_name: s("full_name") ?? "",
    state: s("state"),
    city: s("city"),
    preferred_language: s("preferred_language") ?? "en",
    experience_level: s("experience_level"),
    business_stage: s("business_stage"),
    budget_inr: budget === null ? null : Number(budget),
    industry: s("industry"),
  });
}
