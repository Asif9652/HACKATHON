import { briefAnalysisSchema, type Brief, type BriefAnalysis } from "../schemas/briefSchema.js";
import * as repository from "../repositories/briefRepository.js";
import { analyzeWithGemini } from "./geminiService.js";
import { verifyEvidence } from "../utils/verifyEvidence.js";

function verifiedAnalysis(originalRequest: string, analysis: BriefAnalysis): BriefAnalysis {
  return briefAnalysisSchema.parse({
    ...analysis,
    requirements: analysis.requirements.map((requirement) => {
      const evidence = verifyEvidence(originalRequest, requirement.evidence);
      return requirement.status === "Confirmed" && !evidence
        ? { ...requirement, status: "Unclear" as const, evidence: null }
        : { ...requirement, evidence };
    }),
  });
}

export async function analyzeRequest(originalRequest: string): Promise<BriefAnalysis> {
  const analysis = await analyzeWithGemini(originalRequest);
  return verifiedAnalysis(originalRequest, analysis);
}

export async function listUserBriefs(userId: string, accessToken: string): Promise<Brief[]> {
  return repository.listBriefs(userId, accessToken);
}

export async function getUserBrief(userId: string, accessToken: string, id: string): Promise<Brief | null> {
  return repository.getBrief(userId, accessToken, id);
}

export async function createUserBrief(userId: string, accessToken: string, originalRequest: string): Promise<Brief> {
  const analysis = await analyzeRequest(originalRequest);
  return repository.createBrief(userId, accessToken, originalRequest, analysis);
}

export async function saveUserBrief(userId: string, accessToken: string, originalRequest: string, analysis: BriefAnalysis, conversationId?: string): Promise<Brief> {
  return repository.createBrief(userId, accessToken, originalRequest, verifiedAnalysis(originalRequest, analysis), conversationId);
}

export async function updateUserBrief(userId: string, accessToken: string, id: string, originalRequest: string, conversationId?: string): Promise<Brief | null> {
  const analysis = await analyzeRequest(originalRequest);
  return repository.updateBrief(userId, accessToken, id, originalRequest, analysis, conversationId);
}

export async function deleteUserBrief(userId: string, accessToken: string, id: string): Promise<boolean> {
  return repository.deleteBrief(userId, accessToken, id);
}