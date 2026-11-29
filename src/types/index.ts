export type ActionState = { error?: string; success?: string };

export type Profile = {
  id: string;
  full_name: string | null;
  email: string | null;
  country: string;
  state: string | null;
  city: string | null;
  preferred_language: string;
  experience_level: "none" | "beginner" | "intermediate" | "experienced" | null;
  business_stage: "idea" | "validating" | "building" | "launched" | "scaling" | null;
  budget_inr: number | null;
  industry: string | null;
  onboarding_completed: boolean;
  terms_accepted_at: string | null;
  privacy_accepted_at: string | null;
};

export type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;
