const { Router } = require("express");
const jwt = require("jsonwebtoken");
const { z } = require("zod");
const supabase = require("../services/supabase");
const { requireAuth } = require("../middleware/auth");

const router = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

// POST /api/auth/login
router.post("/login", async (req, res) => {
  const parse = loginSchema.safeParse(req.body);
  if (!parse.success) {
    return res.status(400).json({ error: parse.error.issues[0].message });
  }
  const { email, password } = parse.data;

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return res.status(401).json({ error: "Invalid email or password" });
  }

  const token = jwt.sign(
    { sub: data.user.id, email: data.user.email },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );

  res.json({ token, user: { id: data.user.id, email: data.user.email } });
});

// POST /api/auth/signup
router.post("/signup", async (req, res) => {
  const parse = loginSchema.safeParse(req.body);
  if (!parse.success) {
    return res.status(400).json({ error: parse.error.issues[0].message });
  }
  const { email, password } = parse.data;

  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) {
    return res.status(400).json({ error: error.message });
  }

  const token = jwt.sign(
    { sub: data.user.id, email: data.user.email },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );

  res.status(201).json({ token, user: { id: data.user.id, email: data.user.email } });
});

// GET /api/auth/me
router.get("/me", requireAuth, async (req, res) => {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, email, role, created_at")
    .eq("id", req.user.sub)
    .single();

  if (error) {
    return res.status(404).json({ error: "Profile not found" });
  }
  res.json(data);
});

// POST /api/auth/logout  (client should discard the token; server is stateless)
router.post("/logout", requireAuth, (_req, res) => {
  res.json({ message: "Logged out" });
});

module.exports = router;
