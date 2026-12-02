const express = require("express");
const { z } = require("zod");
const pool = require("../db");

const router = express.Router();

const SLOT_INTERVAL = 20;
const TIME_ZONE = "Africa/Johannesburg"; 

const bookingSchema = z
  .object({
    serviceId: z.number().int().positive(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    name: z.string().trim().min(2).max(150),
    phone: z.string().trim().min(9).max(30),
    email: z.union([z.email().max(255), z.literal("")]).optional(),
    notes: z.string().trim().max(1000).optional(),
  })
  .strict();

function timeToMinutes(time) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

function minutesToTime(total) {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;

  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function validDate(date) {
  const parsed = new Date(`${date}T12:00:00Z`);

  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === date
  );
}

function getLocalNow() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());

  const get = (type) => parts.find((part) => part.type === type).value;

  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
  };
}

router.post("/", async (req, res) => {
  const parsed = bookingSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid booking details",
      errors: z.flattenError(parsed.error),
    });
  }

  const { serviceId, date, time, name, phone, email, notes } = parsed.data;

  if (!validDate(date)) {
    return res.status(400).json({
      success: false,
      message: "Invalid appointment date",
    });
  }

  const now = getLocalNow();
  const startMinutes = timeToMinutes(time);

  if (date < now.date || (date === now.date && startMinutes <= now.minutes)) {
    return res.status(400).json({
      success: false,
      message: "Please choose a future appointment",
    });
  }

  try {
    // Retrieve official service details.
    const serviceResult = await pool.query(
      `SELECT id, name, price, duration_minutes
       FROM services
       WHERE id = $1 AND is_active = TRUE`,
      [serviceId],
    );

    if (serviceResult.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Service not found",
      });
    }

    const service = serviceResult.rows[0];

    // Determine weekday (Sunday = 0).
    const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();

    const hoursResult = await pool.query(
      `SELECT opening_time, closing_time, is_closed
       FROM business_hours
       WHERE day_of_week = $1`,
      [weekday],
    );

    const hours = hoursResult.rows[0];

    if (!hours || hours.is_closed) {
      return res.status(400).json({
        success: false,
        message: "BNBeauty Bar is closed on this date",
      });
    }

    const opening = timeToMinutes(hours.opening_time);
    const closing = timeToMinutes(hours.closing_time);
    const endMinutes = startMinutes + service.duration_minutes;

    if (
      startMinutes < opening ||
      endMinutes > closing ||
      (startMinutes - opening) % SLOT_INTERVAL !== 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment time",
      });
    }

    const appointmentStart = `${date} ${time}:00`;
    const appointmentEnd = `${date} ${minutesToTime(endMinutes)}:00`;

    // Check for confirmed appointment conflicts.
    const conflicts = await pool.query(
      `SELECT id
       FROM appointments
       WHERE status IN ('CONFIRMED', 'COMPLETED')
         AND appointment_start < $2::timestamp
         AND appointment_end > $1::timestamp
       LIMIT 1`,
      [appointmentStart, appointmentEnd],
    );

    if (conflicts.rowCount > 0) {
      return res.status(409).json({
        success: false,
        message: "This appointment time is unavailable",
      });
    }

    // Save the booking as a pending request.
    const result = await pool.query(
      `INSERT INTO appointments (
        service_id,
        customer_name,
        customer_phone,
        customer_email,
        service_name,
        price,
        duration_minutes,
        appointment_start,
        appointment_end,
        status,
        notes
      )
      VALUES (
        $1, $2, $3, $4, $5, $6, $7,
        $8::timestamp, $9::timestamp,
        'PENDING', $10
      )
      RETURNING id, status, created_at`,
      [
        service.id,
        name,
        phone,
        email || null,
        service.name,
        service.price,
        service.duration_minutes,
        appointmentStart,
        appointmentEnd,
        notes || null,
      ],
    );

    return res.status(201).json({
      success: true,
      message: "Appointment request received",
      booking: {
        id: result.rows[0].id,
        status: result.rows[0].status,
        service: service.name,
        price: service.price,
        durationMinutes: service.duration_minutes,
        date,
        time,
      },
    });
  } catch (error) {
    console.error("Booking request failed:", error.code);

    if (error.code === "23P01") {
      return res.status(409).json({
        success: false,
        message: "This time is no longer available",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to process booking request",
    });
  }
});

module.exports = router;
