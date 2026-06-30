const { Router } = require("express");
const { z } = require("zod");
const { rewriteMessage } = require("../services/openai");
const supabase = require("../services/supabase");
const { requireAuth } = require("../middleware/auth");

const router = Router();
router.use(requireAuth);

const rewriteSchema = z.object({
  message: z.string().min(1).max(2000),
});

// POST /api/assistant/rewrite
router.post("/rewrite", async (req, res) => {
  const parse = rewriteSchema.safeParse(req.body);
  if (!parse.success) return res.status(400).json({ error: parse.error.issues[0].message });

  const rewritten = await rewriteMessage(parse.data.message);

  // Persist the rewrite history so it can surface as examples later.
  await supabase.from("message_rewrites").insert({
    user_id: req.user.sub,
    original: parse.data.message,
    rewritten,
  });

  res.json({ original: parse.data.message, rewritten });
});

// GET /api/assistant/history — last 20 rewrites for the current user
router.get("/history", async (req, res) => {
  const { data, error } = await supabase
    .from("message_rewrites")
    .select("id, original, rewritten, created_at")
    .eq("user_id", req.user.sub)
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

// GET /api/assistant/tip — daily co-parenting tip
const TIPS = [
  "Keep exchanges low-conflict: confirm tomorrow's handoff time in writing today, and stick to logistics only.",
  "Use written communication for scheduling — it creates a clear record and reduces misunderstandings.",
  "Focus messages on the children's needs rather than adult grievances to keep things constructive.",
  "Acknowledge positive co-parenting moments when they happen — it builds goodwill over time.",
  "Set a regular check-in time for scheduling updates so last-minute changes become the exception.",
];

router.get("/tip", (_req, res) => {
  const dayIndex = new Date().getDate() % TIPS.length;
  res.json({ tip: TIPS[dayIndex] });
});

module.exports = router;
