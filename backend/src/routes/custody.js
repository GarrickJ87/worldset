const { Router } = require("express");
const { z } = require("zod");
const supabase = require("../services/supabase");
const { requireAuth } = require("../middleware/auth");

const router = Router();
router.use(requireAuth);

const custodySchema = z.object({
  child_id: z.string().uuid(),
  exchange_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().min(1).max(20),
  location: z.string().min(1).max(200),
  responsible_parent: z.enum(["Parent A", "Parent B"]),
  notes: z.string().max(500).optional().default(""),
});

// GET /api/custody  — optionally filter ?upcoming=true
router.get("/", async (req, res) => {
  let query = supabase
    .from("custody_events")
    .select("*, children(name, color)")
    .eq("owner_id", req.user.sub)
    .order("exchange_date");

  if (req.query.upcoming === "true") {
    query = query.gte("exchange_date", new Date().toISOString().slice(0, 10));
  }

  const { data, error } = await query;
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

// POST /api/custody
router.post("/", async (req, res) => {
  const parse = custodySchema.safeParse(req.body);
  if (!parse.success) return res.status(400).json({ error: parse.error.issues[0].message });

  const { data, error } = await supabase
    .from("custody_events")
    .insert({ ...parse.data, owner_id: req.user.sub })
    .select("*, children(name, color)")
    .single();
  if (error) return res.status(500).json({ error: error.message });
  res.status(201).json(data);
});

// PATCH /api/custody/:id
router.patch("/:id", async (req, res) => {
  const parse = custodySchema.partial().safeParse(req.body);
  if (!parse.success) return res.status(400).json({ error: parse.error.issues[0].message });

  const { data, error } = await supabase
    .from("custody_events")
    .update(parse.data)
    .eq("id", req.params.id)
    .eq("owner_id", req.user.sub)
    .select("*, children(name, color)")
    .single();
  if (error) return res.status(500).json({ error: error.message });
  if (!data) return res.status(404).json({ error: "Event not found" });
  res.json(data);
});

// DELETE /api/custody/:id
router.delete("/:id", async (req, res) => {
  const { error } = await supabase
    .from("custody_events")
    .delete()
    .eq("id", req.params.id)
    .eq("owner_id", req.user.sub);
  if (error) return res.status(500).json({ error: error.message });
  res.status(204).end();
});

module.exports = router;
