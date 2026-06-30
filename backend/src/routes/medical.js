const { Router } = require("express");
const { z } = require("zod");
const supabase = require("../services/supabase");
const { requireAuth } = require("../middleware/auth");

const router = Router();
router.use(requireAuth);

const medicalSchema = z.object({
  child_id: z.string().uuid(),
  title: z.string().min(1).max(200),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  provider: z.string().max(200).optional().default(""),
  notes: z.string().max(500).optional().default(""),
});

// GET /api/medical?upcoming=true
router.get("/", async (req, res) => {
  let query = supabase
    .from("medical_appointments")
    .select("*, children(name, color)")
    .eq("owner_id", req.user.sub)
    .order("date");

  if (req.query.upcoming === "true") {
    query = query.gte("date", new Date().toISOString().slice(0, 10));
  }

  const { data, error } = await query;
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

// POST /api/medical
router.post("/", async (req, res) => {
  const parse = medicalSchema.safeParse(req.body);
  if (!parse.success) return res.status(400).json({ error: parse.error.issues[0].message });

  const { data, error } = await supabase
    .from("medical_appointments")
    .insert({ ...parse.data, owner_id: req.user.sub })
    .select("*, children(name, color)")
    .single();
  if (error) return res.status(500).json({ error: error.message });
  res.status(201).json(data);
});

// PATCH /api/medical/:id
router.patch("/:id", async (req, res) => {
  const parse = medicalSchema.partial().safeParse(req.body);
  if (!parse.success) return res.status(400).json({ error: parse.error.issues[0].message });

  const { data, error } = await supabase
    .from("medical_appointments")
    .update(parse.data)
    .eq("id", req.params.id)
    .eq("owner_id", req.user.sub)
    .select("*, children(name, color)")
    .single();
  if (error) return res.status(500).json({ error: error.message });
  if (!data) return res.status(404).json({ error: "Appointment not found" });
  res.json(data);
});

// DELETE /api/medical/:id
router.delete("/:id", async (req, res) => {
  const { error } = await supabase
    .from("medical_appointments")
    .delete()
    .eq("id", req.params.id)
    .eq("owner_id", req.user.sub);
  if (error) return res.status(500).json({ error: error.message });
  res.status(204).end();
});

module.exports = router;
