import { z } from "zod";

export const createOpeningSchema = z.object({
  title: z.string().min(2).max(150),
  description: z.string().min(10).max(4000),
  location: z.string().min(2).max(100),
  contractType: z.enum(["W2", "C2C", "1099", "FULL_TIME"]),
  experienceMin: z.number().int().min(0).max(50),
  experienceMax: z.number().int().min(0).max(50).nullable().optional(),
  requiredSkills: z.array(z.string().min(1).max(50)).min(1).max(30),
});
export type CreateOpeningInput = z.infer<typeof createOpeningSchema>;
