import { Router } from "express";
import {
  createConversation,
  listConversations,
  listMessages,
  removeConversation,
  sendMessage,
} from "../controllers/chatController.js";
import { authenticate } from "../middleware/authenticate.js";
import { analyzeRateLimit } from "../middleware/rateLimit.js";
import { validateUuidParam } from "../middleware/validateUuidParam.js";

const router = Router();

router.use(authenticate);
router.get("/", listConversations);
router.post("/", createConversation);
router.get("/:id/messages", validateUuidParam, listMessages);
router.post("/:id/messages", validateUuidParam, analyzeRateLimit, sendMessage);
router.delete("/:id", validateUuidParam, removeConversation);

export default router;
