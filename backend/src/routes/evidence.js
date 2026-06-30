const { Router } = require("express");
const { z } = require("zod");
const { v4: uuidv4 } = require("uuid");
const supabase = require("../services/supabase");
const { requireAuth } = require("../middleware/auth");
const { upload } = require("../middleware/upload");

const router = Router();
router.use(requireAuth);

const STORAGE_BUCKET = "evidence";

const CATEGORIES = ["Communication", "Receipt", "Attendance", "Medical", "School", "Other"];

const metaSchema = z.object({
  child_id: z.string().uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  category: z.enum(CATEGORIES),
  notes: z.string().min(1).max(1000),
});

// GET /api/evidence?child_id=&category=&q=
router.get("/", async (req, res) => {
  let query = supabase
    .from("evidence")
    .select("*, children(name, color)")
    .eq("owner_id", req.user.sub)
    .order("date", { ascending: false });

  if (req.query.child_id) query = query.eq("child_id", req.query.child_id);
  if (req.query.category) query = query.eq("category", req.query.category);
  if (req.query.q) query = query.ilike("notes", `%${req.query.q}%`);

  const { data, error } = await query;
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

// POST /api/evidence  (multipart form-data; file is optional)
router.post("/", upload.single("file"), async (req, res) => {
  const parse = metaSchema.safeParse(req.body);
  if (!parse.success) return res.status(400).json({ error: parse.error.issues[0].message });

  let file_path = null;
  let file_name = null;

  if (req.file) {
    const ext = req.file.originalname.split(".").pop();
    file_path = `${req.user.sub}/${uuidv4()}.${ext}`;
    file_name = req.file.originalname;

    const { error: storageErr } = await supabase.storage
      .from(STORAGE_BUCKET)
      .upload(file_path, req.file.buffer, { contentType: req.file.mimetype });

    if (storageErr) return res.status(500).json({ error: storageErr.message });
  }

  const { data, error } = await supabase
    .from("evidence")
    .insert({ ...parse.data, owner_id: req.user.sub, file_path, file_name })
    .select("*, children(name, color)")
    .single();

  if (error) return res.status(500).json({ error: error.message });
  res.status(201).json(data);
});

// GET /api/evidence/:id/download — returns a short-lived signed URL
router.get("/:id/download", async (req, res) => {
  const { data: row, error: rowErr } = await supabase
    .from("evidence")
    .select("file_path")
    .eq("id", req.params.id)
    .eq("owner_id", req.user.sub)
    .single();

  if (rowErr || !row) return res.status(404).json({ error: "Evidence not found" });
  if (!row.file_path) return res.status(404).json({ error: "No file attached to this record" });

  const { data: signed, error: signErr } = await supabase.storage
    .from(STORAGE_BUCKET)
    .createSignedUrl(row.file_path, 60 * 5); // 5 minutes

  if (signErr) return res.status(500).json({ error: signErr.message });
  res.json({ url: signed.signedUrl });
});

// DELETE /api/evidence/:id
router.delete("/:id", async (req, res) => {
  const { data: row } = await supabase
    .from("evidence")
    .select("file_path")
    .eq("id", req.params.id)
    .eq("owner_id", req.user.sub)
    .single();

  if (row?.file_path) {
    await supabase.storage.from(STORAGE_BUCKET).remove([row.file_path]);
  }

  const { error } = await supabase
    .from("evidence")
    .delete()
    .eq("id", req.params.id)
    .eq("owner_id", req.user.sub);

  if (error) return res.status(500).json({ error: error.message });
  res.status(204).end();
});

module.exports = router;
