require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const servicesRoutes = require("./routes/services");
const bookingRoutes = require("./routes/bookings");
const availabilityRoutes = require("./routes/availability");

const pool = require("./db");

const app = express();

app.disable("x-powered-by");

app.use(helmet());

const allowedOrigins = [
  "http://127.0.0.1:5500",
  "http://localhost:5500",
  process.env.FRONTEND_ORIGIN,
].filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins,
    methods: ["GET", "POST", "PATCH"],
  }),
);

app.use(express.json({ limit: "20kb" }));

app.use(
  "/api",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 100,
    standardHeaders: "draft-7",
    legacyHeaders: false,
  }),
);

app.get("/api/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");

    res.json({
      status: "ok",
      database: "connected",
    });
  } catch (error) {
    console.error("Database health check failed");

    res.status(503).json({
      status: "error",
      database: "unavailable",
    });
  }
});

const PORT = Number(process.env.PORT) || 5000;

console.log("Services:", typeof servicesRoutes);
console.log("Availability:", typeof availabilityRoutes);
console.log("Bookings:", typeof bookingRoutes);

app.use("/api/services", servicesRoutes);
app.use("/api/availability", availabilityRoutes);
app.use("/api/bookings", bookingRoutes);

app.listen(PORT, () => {
  console.log(`BNBeauty API running on port ${PORT}`);
});
