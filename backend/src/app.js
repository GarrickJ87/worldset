require("dotenv").config();

const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const rateLimit = require("express-rate-limit");

const authRoutes = require("./routes/auth");
const childrenRoutes = require("./routes/children");
const custodyRoutes = require("./routes/custody");
const evidenceRoutes = require("./routes/evidence");
const schoolRoutes = require("./routes/school");
const medicalRoutes = require("./routes/medical");
const marketplaceRoutes = require("./routes/marketplace");
const assistantRoutes = require("./routes/assistant");
const dashboardRoutes = require("./routes/dashboard");

const app = express();

// Security
app.use(helmet());
app.set("trust proxy", 1);

// CORS
const allowedOrigins = (process.env.ALLOWED_ORIGINS || "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, cb) {
      // Allow requests with no origin (mobile apps, curl) or whitelisted origins.
      if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
      cb(new Error("Not allowed by CORS"));
    },
    credentials: true,
  })
);

// Body parsing
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));

// Global rate limit: 300 req / 15 min per IP
app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
  })
);

// Stricter limit on AI endpoint: 30 req / 15 min per IP
const aiLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many AI requests — please wait and try again." },
});

// Health check (no auth)
app.get("/health", (_req, res) => res.json({ status: "ok" }));

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/children", childrenRoutes);
app.use("/api/custody", custodyRoutes);
app.use("/api/evidence", evidenceRoutes);
app.use("/api/school", schoolRoutes);
app.use("/api/medical", medicalRoutes);
app.use("/api/marketplace", marketplaceRoutes);
app.use("/api/assistant", aiLimit, assistantRoutes);
app.use("/api/dashboard", dashboardRoutes);

// 404
app.use((_req, res) => res.status(404).json({ error: "Not found" }));

// Error handler
app.use((err, _req, res, _next) => {
  const status = err.status || err.statusCode || 500;
  const message = status < 500 ? err.message : "Internal server error";
  if (status >= 500) console.error(err);
  res.status(status).json({ error: message });
});

const PORT = parseInt(process.env.PORT, 10) || 3001;
app.listen(PORT, () => {
  console.log(`World Set AI backend running on port ${PORT}`);
});

module.exports = app;
