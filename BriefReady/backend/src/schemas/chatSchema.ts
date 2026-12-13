import { z } from "zod";

export const createConversationSchema = z.object({}).strict();

export const chatMessageSchema = z.object({
  content: z.string().trim().min(1, "Write a message first.").max(250000, "Keep each message under 250,000 characters."),
});

export type ChatMessageInput = z.infer<typeof chatMessageSchema>;
