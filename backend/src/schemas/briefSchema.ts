import { z } from "zod";

export const originalRequestSchema = z.object({
  originalRequest: z.string().trim().min(8, "Paste a request with at least 8 characters.").max(250000, "Keep the request under 250,000 characters."),
});

export const updateBriefSchema = originalRequestSchema.extend({
  conversationId: z.string().uuid().optional(),
});

export const requirementStatusSchema = z.enum(["Confirmed", "Unclear", "Missing"]);
export const requirementIdSchema = z.string().trim().min(1).max(80);

export const requirementSchema = z.object({
  id: requirementIdSchema,
  label: z.string().trim().min(1).max(80),
  status: requirementStatusSchema,
  detail: z.string().trim().min(1).max(4000),
  evidence: z.string().max(2000).nullable(),
});

export const briefAnalysisOutputSchema = z.object({
  title: z.string().trim().min(1).max(120),
  problemStatement: z.string().trim().min(1).max(20000),
  expectedOutput: z.string().trim().min(1).max(20000),
  requirements: z.array(requirementSchema),
  checklist: z.array(z.string().trim().min(1).max(4000)).max(30),
  questions: z.array(z.string().trim().min(1).max(4000)).max(30),
});

export const briefAnalysisJsonSchema = z.toJSONSchema(briefAnalysisOutputSchema);

export const briefAnalysisSchema = briefAnalysisOutputSchema.superRefine((analysis, context) => {
  const ids = analysis.requirements.map((item) => item.id);
  if (new Set(ids).size !== ids.length) {
    context.addIssue({ code: "custom", path: ["requirements"], message: "Each extracted requirement must have a unique ID." });
  }
});

export const saveBriefSchema = z.object({
  originalRequest: z.string().trim().min(8).max(250000),
  analysis: briefAnalysisSchema,
  conversationId: z.string().uuid().optional(),
}).strict();

export type BriefAnalysis = z.infer<typeof briefAnalysisSchema>;
export type Requirement = z.infer<typeof requirementSchema>;
export type RequirementStatus = z.infer<typeof requirementStatusSchema>;

export const briefStateSchema = z.enum(["Ready", "Needs client input"]);

export const briefPayloadSchema = briefAnalysisSchema.extend({
  originalRequest: z.string().min(8).max(250000),
  state: briefStateSchema,
  historyConversationId: z.string().uuid().optional(),
});

export type BriefPayload = z.infer<typeof briefPayloadSchema>;

export type Brief = BriefPayload & {
  id: string;
  createdAt: string;
  updatedAt: string;
};
