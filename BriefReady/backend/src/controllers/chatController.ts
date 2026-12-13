import type { RequestHandler } from "express";
import { chatMessageSchema, createConversationSchema } from "../schemas/chatSchema.js";
import * as chatService from "../services/chatService.js";

type ConversationParams = { id: string };

export const listConversations: RequestHandler = async (_request, response) => {
  const conversations = await chatService.listUserConversations(response.locals.userId, response.locals.accessToken);
  response.json({ conversations });
};

export const createConversation: RequestHandler = async (request, response) => {
  createConversationSchema.parse(request.body);
  const conversation = await chatService.createUserConversation(response.locals.userId, response.locals.accessToken);
  response.status(201).json({ conversation });
};

export const listMessages: RequestHandler<ConversationParams> = async (request, response) => {
  const messages = await chatService.listUserMessages(response.locals.userId, response.locals.accessToken, request.params.id);
  if (!messages) {
    response.status(404).json({ error: "Conversation not found." });
    return;
  }
  response.json({ messages });
};

export const sendMessage: RequestHandler<ConversationParams> = async (request, response) => {
  const { content } = chatMessageSchema.parse(request.body);
  const result = await chatService.replyInConversation(
    response.locals.userId,
    response.locals.accessToken,
    request.params.id,
    content,
  );
  if (!result) {
    response.status(404).json({ error: "Conversation not found." });
    return;
  }
  response.status(201).json(result);
};

export const removeConversation: RequestHandler<ConversationParams> = async (request, response) => {
  const deleted = await chatService.deleteUserConversation(response.locals.userId, response.locals.accessToken, request.params.id);
  if (!deleted) {
    response.status(404).json({ error: "Conversation not found." });
    return;
  }
  response.json({ success: true });
};
