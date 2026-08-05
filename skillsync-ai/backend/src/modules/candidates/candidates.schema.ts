import { z } from "zod";

export const submitCandidateSchema = z.object({
  name: z.string().min(2).max(100),
  resumeText: z.string().min(20).max(20000),
});
export type SubmitCandidateInput = z.infer<typeof submitCandidateSchema>;

export const updateStatusSchema = z.object({
  status: z.enum(["SHORTLISTED", "REJECTED"]),
});
export type UpdateStatusInput = z.infer<typeof updateStatusSchema>;
