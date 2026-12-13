import * as repository from "../repositories/chatRepository.js";
import type { BriefAnalysis } from "../schemas/briefSchema.js";
import { generateChatReply, type ChatTurn } from "./geminiService.js";

function formatBriefAnalysis(analysis: BriefAnalysis): string {
  const requirements = analysis.requirements.length
    ? analysis.requirements.map((item) => `- ${item.status}: ${item.label}\n  ${item.detail}${item.evidence ? `\n  Evidence: “${item.evidence}”` : ""}`).join("\n")
    : "- No separate requirements were extracted.";
  const checklist = analysis.checklist.length ? analysis.checklist.map((item) => `- ${item}`).join("\n") : "- No additional checklist items.";
  const questions = analysis.questions.length ? analysis.questions.map((item) => `- ${item}`).join("\n") : "- No blocking client questions.";

  return [
    `GEMINI AI ANALYSIS: ${analysis.title}`,
    "",
    "PROBLEM STATEMENT",
    analysis.problemStatement,
    "",
    "EXPECTED OUTPUT",
    analysis.expectedOutput,
    "",
    "REQUIREMENTS",
    requirements,
    "",
    "ENGINEER CHECKLIST",
    checklist,
    "",
    "QUESTIONS FOR THE CLIENT",
    questions,
  ].join("\n");
}

export async function recordBriefAnalysis(
  userId: string,
  accessToken: string,
  originalRequest: string,
  analysis: BriefAnalysis,
): Promise<string> {
  const conversation = await repository.createConversation(userId, accessToken);
  const saved = await repository.saveExchange(
    userId,
    accessToken,
    conversation.id,
    originalRequest,
    formatBriefAnalysis(analysis),
    analysis.title,
  );
  if (!saved) throw new Error("The analysis could not be added to your chat history. Please try again.");
  return conversation.id;
}

export async function listUserConversations(userId: string, accessToken: string) {
  return repository.listConversations(userId, accessToken);
}

export async function createUserConversation(userId: string, accessToken: string) {
  return repository.createConversation(userId, accessToken);
}

export async function listUserMessages(userId: string, accessToken: string, conversationId: string) {
  return repository.listMessages(userId, accessToken, conversationId);
}

export async function replyInConversation(
  userId: string,
  accessToken: string,
  conversationId: string,
  userContent: string,
) {
  const conversation = await repository.getConversation(userId, accessToken, conversationId);
  if (!conversation) return null;

  const history = await repository.listMessages(userId, accessToken, conversationId);
  if (!history) return null;
  const turns: ChatTurn[] = [
    ...history.map(({ role, content }) => ({ role, content })),
    { role: "user", content: userContent },
  ];
  const assistantContent = await generateChatReply(turns);
  const title = history.length === 0
    ? "Brief Ready analysis"
    : undefined;

  return repository.saveExchange(userId, accessToken, conversationId, userContent, assistantContent, title);
}

export async function deleteUserConversation(userId: string, accessToken: string, conversationId: string) {
  return repository.deleteConversation(userId, accessToken, conversationId);
}
