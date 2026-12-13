import { Router } from "express";
import { analyzeBrief, createBrief, getBrief, listBriefs, removeBrief, saveAnalyzedBrief, updateBrief } from "../controllers/briefController.js";
import { authenticate } from "../middleware/authenticate.js";
import { analyzeRateLimit } from "../middleware/rateLimit.js";
import { validateUuidParam } from "../middleware/validateUuidParam.js";

const router = Router();

router.use(authenticate);
router.get("/", listBriefs);
router.post("/analyze", analyzeRateLimit, analyzeBrief);
router.post("/save", analyzeRateLimit, saveAnalyzedBrief);
router.post("/", analyzeRateLimit, createBrief);
router.get("/:id", validateUuidParam, getBrief);
router.patch("/:id", validateUuidParam, analyzeRateLimit, updateBrief);
router.delete("/:id", validateUuidParam, removeBrief);

export default router;