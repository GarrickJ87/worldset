const { Router } = require("express");
const { z } = require("zod");
const supabase = require("../services/supabase");
const { requireAuth } = require("../middleware/auth");

const router = Router();
router.use(requireAuth);

const childSchema = z.object({
  name: z.string().min(1).max(100),
  age: z.number().int().min(0).max(25),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional().default("#2F6FB0"),
});

// GET /api/children
router.get("/", async (req, res) => {
  const { data, error } = await supabase
    .from("children")
    .select("*")
    .eq("owner_id", req.user.sub)
    .order("name");
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

// POST /api/children
router.post("/", async (req, res) => {
  const parse = childSchema.safeParse(req.body);
  if (!parse.success) return res.status(400).json({ error: parse.error.issues[0].message });

  const { data, error } = await supabase
    .from("children")
    .insert({ ...parse.data, owner_id: req.user.sub })
    .select()
    .single();
  if (error) return res.status(500).json({ error: error.message });
  res.status(201).json(data);
});

// PATCH /api/children/:id
router.patch("/:id", async (req, res) => {
  const parse = childSchema.partial().safeParse(req.body);
  if (!parse.success) return res.status(400).json({ error: parse.error.issues[0].message });

  const { data, error } = await supabase
    .from("children")
    .update(parse.data)
    .eq("id", req.params.id)
    .eq("owner_id", req.user.sub)
    .select()
    .single();
  if (error) return res.status(500).json({ error: error.message });
  if (!data) return res.status(404).json({ error: "Child not found" });
  res.json(data);
});

// DELETE /api/children/:id
router.delete("/:id", async (req, res) => {
  const { error } = await supabase
    .from("children")
    .delete()
    .eq("id", req.params.id)
    .eq("owner_id", req.user.sub);
  if (error) return res.status(500).json({ error: error.message });
  res.status(204).end();
});

module.exports = router;
