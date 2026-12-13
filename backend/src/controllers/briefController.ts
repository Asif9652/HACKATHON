import type { RequestHandler } from "express";
import { originalRequestSchema, saveBriefSchema, updateBriefSchema } from "../schemas/briefSchema.js";
import * as briefService from "../services/briefService.js";
import * as chatService from "../services/chatService.js";

type BriefParams = { id: string };

export const listBriefs: RequestHandler = async (_request, response) => {
  const briefs = await briefService.listUserBriefs(response.locals.userId, response.locals.accessToken);
  response.json({ briefs });
};

export const getBrief: RequestHandler<BriefParams> = async (request, response) => {
  const brief = await briefService.getUserBrief(response.locals.userId, response.locals.accessToken, request.params.id);
  if (!brief) {
    response.status(404).json({ error: "Brief not found." });
    return;
  }
  response.json({ brief });
};

export const analyzeBrief: RequestHandler = async (request, response) => {
  const { originalRequest } = originalRequestSchema.parse(request.body);
  const analysis = await briefService.analyzeRequest(originalRequest);
  const conversationId = await chatService.recordBriefAnalysis(response.locals.userId, response.locals.accessToken, originalRequest, analysis);
  response.status(201).json({ analysis, conversationId });
};

export const saveAnalyzedBrief: RequestHandler = async (request, response) => {
  const { originalRequest, analysis, conversationId } = saveBriefSchema.parse(request.body);
  const brief = await briefService.saveUserBrief(response.locals.userId, response.locals.accessToken, originalRequest, analysis, conversationId);
  response.status(201).json({ brief });
};

export const createBrief: RequestHandler = async (request, response) => {
  const { originalRequest } = originalRequestSchema.parse(request.body);
  const brief = await briefService.createUserBrief(response.locals.userId, response.locals.accessToken, originalRequest);
  response.status(201).json({ brief });
};

export const updateBrief: RequestHandler<BriefParams> = async (request, response) => {
  const { originalRequest, conversationId } = updateBriefSchema.parse(request.body);
  const brief = await briefService.updateUserBrief(response.locals.userId, response.locals.accessToken, request.params.id, originalRequest, conversationId);
  if (!brief) {
    response.status(404).json({ error: "Brief not found." });
    return;
  }
  response.json({ brief });
};

export const removeBrief: RequestHandler<BriefParams> = async (request, response) => {
  const deleted = await briefService.deleteUserBrief(response.locals.userId, response.locals.accessToken, request.params.id);
  if (!deleted) {
    response.status(404).json({ error: "Brief not found." });
    return;
  }
  response.json({ success: true });
};