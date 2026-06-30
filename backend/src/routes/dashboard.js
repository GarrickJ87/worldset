const { Router } = require("express");
const supabase = require("../services/supabase");
const { requireAuth } = require("../middleware/auth");

const router = Router();
router.use(requireAuth);

const TIPS = [
  "Keep exchanges low-conflict: confirm tomorrow's handoff time in writing today, and stick to logistics only.",
  "Use written communication for scheduling — it creates a clear record and reduces misunderstandings.",
  "Focus messages on the children's needs rather than adult grievances to keep things constructive.",
  "Acknowledge positive co-parenting moments when they happen — it builds goodwill over time.",
  "Set a regular check-in time for scheduling updates so last-minute changes become the exception.",
];

// GET /api/dashboard
router.get("/", async (req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const uid = req.user.sub;

  const [custody, school, medical, evidence] = await Promise.all([
    supabase
      .from("custody_events")
      .select("*, children(name, color)")
      .eq("owner_id", uid)
      .gte("exchange_date", today)
      .order("exchange_date")
      .limit(5),
    supabase
      .from("school_events")
      .select("*, children(name, color)")
      .eq("owner_id", uid)
      .gte("date", today)
      .order("date")
      .limit(5),
    supabase
      .from("medical_appointments")
      .select("*, children(name, color)")
      .eq("owner_id", uid)
      .gte("date", today)
      .order("date")
      .limit(5),
    supabase
      .from("evidence")
      .select("id, category, notes, date, children(name, color)")
      .eq("owner_id", uid)
      .order("date", { ascending: false })
      .limit(5),
  ]);

  if (custody.error || school.error || medical.error || evidence.error) {
    return res.status(500).json({ error: "Failed to load dashboard data" });
  }

  const dayIndex = new Date().getDate() % TIPS.length;

  res.json({
    tip: TIPS[dayIndex],
    next_exchange: custody.data[0] || null,
    upcoming_custody: custody.data,
    upcoming_school: school.data,
    upcoming_medical: medical.data,
    recent_evidence: evidence.data,
  });
});

module.exports = router;
