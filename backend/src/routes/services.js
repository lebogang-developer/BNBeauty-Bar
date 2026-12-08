
const express = require("express");
const pool = require("../db");

const router = express.Router();

// GET /api/services
// Return all active beauty services.
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        id,
        category,
        name,
        price,
        duration_minutes AS "durationMinutes"
      FROM services
      WHERE is_active = TRUE
      ORDER BY id ASC
    `);

    return res.status(200).json({
      success: true,
      services: result.rows,
    });
  } catch (error) {
    console.error("Services lookup failed:", error.code);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve services",
    });
  }
});

module.exports = router;
