const { Router } = require("express");
const { z } = require("zod");
const supabase = require("../services/supabase");
const { requireAuth } = require("../middleware/auth");

const router = Router();
router.use(requireAuth);

const CATEGORIES = ["Tutor", "Karate", "Babysitter", "Camp", "After-school", "Other"];

// GET /api/marketplace?category=&q=&limit=&offset=
router.get("/", async (req, res) => {
  const limit = Math.min(parseInt(req.query.limit, 10) || 20, 100);
  const offset = parseInt(req.query.offset, 10) || 0;

  let query = supabase
    .from("providers")
    .select("id, name, category, location, rating, price, contact, created_at", { count: "exact" })
    .order("rating", { ascending: false })
    .range(offset, offset + limit - 1);

  if (req.query.category && req.query.category !== "All") {
    query = query.eq("category", req.query.category);
  }
  if (req.query.q) {
    query = query.or(`name.ilike.%${req.query.q}%,category.ilike.%${req.query.q}%`);
  }

  const { data, error, count } = await query;
  if (error) return res.status(500).json({ error: error.message });
  res.json({ providers: data, total: count, limit, offset });
});

// GET /api/marketplace/:id
router.get("/:id", async (req, res) => {
  const { data, error } = await supabase
    .from("providers")
    .select("*")
    .eq("id", req.params.id)
    .single();
  if (error || !data) return res.status(404).json({ error: "Provider not found" });
  res.json(data);
});

// POST /api/marketplace/:id/contact  — logs a contact-intent event
router.post("/:id/contact", async (req, res) => {
  const { data: provider } = await supabase
    .from("providers")
    .select("id, name, contact")
    .eq("id", req.params.id)
    .single();

  if (!provider) return res.status(404).json({ error: "Provider not found" });

  await supabase.from("provider_contacts").insert({
    provider_id: provider.id,
    user_id: req.user.sub,
  });

  res.json({ provider_name: provider.name, contact: provider.contact });
});

module.exports = router;
