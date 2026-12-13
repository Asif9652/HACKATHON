import type { RequestHandler } from "express";
import { z } from "zod";

export const validateUuidParam: RequestHandler<{ id: string }> = (request, response, next) => {
  if (!z.string().uuid().safeParse(request.params.id).success) {
    response.status(400).json({ error: "The requested ID is not valid." });
    return;
  }
  next();
};
