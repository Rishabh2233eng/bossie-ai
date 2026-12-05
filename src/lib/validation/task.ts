import { z } from "zod";

const realDate = (s: string) => {
  const d = new Date(s + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};

export const taskSchema = z.object({
  title: z.string().trim().min(1, "Please enter a task title.").max(200, "Title is too long (max 200 characters)."),
  notes: z.string().trim().max(2000, "Notes are too long (max 2000 characters).").nullable(),
  dueDate: z.string().refine(realDate, "Enter a valid date.").nullable(),
});

export function cleanTaskInput(i: { title?: unknown; notes?: unknown; dueDate?: unknown }) {
  const s = (v: unknown) => (typeof v === "string" && v.trim() !== "" ? v.trim() : null);
  return taskSchema.safeParse({
    title: typeof i.title === "string" ? i.title : "",
    notes: s(i.notes),
    dueDate: s(i.dueDate),
  });
}
