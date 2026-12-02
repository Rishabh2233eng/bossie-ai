import { z } from "zod";

export const ideaSchema = z.object({
  title: z.string().trim().min(3, "Give your idea a title (at least 3 characters).").max(200, "Title is too long."),
  description: z.string().trim().min(15, "Please describe your idea in at least a sentence.").max(2000, "Description is too long (max 2000 characters)."),
});
