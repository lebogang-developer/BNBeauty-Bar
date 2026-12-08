const express = require("express");
const pool = require("../db");

const router = express.Router();

const SLOT_INTERVAL = 20;
const TIME_ZONE = "Africa/Johannesburg";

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
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;

  const parsed = new Date(`${date}T12:00:00Z`);

  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === date
  );
}

//

router.get("/calendar", async (req, res) => {
  try {
    const { month, serviceId } = req.query;

    // Validate month format.
    if (!month || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      return res.status(400).json({
        success: false,
        message: "A valid month is required (YYYY-MM)",
      });
    }

    const id = Number(serviceId);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "A valid service ID is required",
      });
    }

    // Validate the selected service.
    const serviceResult = await pool.query(
      `SELECT id, duration_minutes
       FROM services
       WHERE id = $1 AND is_active = TRUE`,
      [id],
    );

    if (serviceResult.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Service not found",
      });
    }

    const duration = serviceResult.rows[0].duration_minutes;

    // Calculate month boundaries.
    const monthStart = new Date(`${month}-01T00:00:00Z`);

    if (
      Number.isNaN(monthStart.getTime()) ||
      monthStart.toISOString().slice(0, 7) !== month
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid month",
      });
    }

    const nextMonth = new Date(
      Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() + 1, 1),
    );

    const startDate = monthStart.toISOString().slice(0, 10);
    const endDate = nextMonth.toISOString().slice(0, 10);

    // Get current date and time in South Africa.
    const nowParts = new Intl.DateTimeFormat("en-GB", {
      timeZone: TIME_ZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date());

    const getPart = (type) => nowParts.find((part) => part.type === type).value;

    const today = `${getPart("year")}-${getPart("month")}-${getPart("day")}`;

    const currentMinutes =
      Number(getPart("hour")) * 60 + Number(getPart("minute"));

    // Fetch business hours.
    const hoursResult = await pool.query(
      `SELECT day_of_week, opening_time, closing_time, is_closed
       FROM business_hours`,
    );

    const businessHours = new Map(
      hoursResult.rows.map((hours) => [hours.day_of_week, hours]),
    );

    // Fetch all pending and confirmed appointments in this month.
    const bookingsResult = await pool.query(
      `SELECT
         appointment_start::date::text AS appointment_date,
         appointment_start::time::text AS start_time,
         appointment_end::time::text AS end_time
       FROM appointments
       WHERE appointment_start < $2::date
         AND appointment_end > $1::date
         AND status IN ('PENDING', 'CONFIRMED')`,
      [startDate, endDate],
    );

    // Group appointments by date.
    const bookingsByDate = new Map();

    for (const booking of bookingsResult.rows) {
      const dateBookings = bookingsByDate.get(booking.appointment_date) || [];

      dateBookings.push({
        start: timeToMinutes(booking.start_time),
        end: timeToMinutes(booking.end_time),
      });

      bookingsByDate.set(booking.appointment_date, dateBookings);
    }

    // const daysInMonth = nextMonth.getUTCDate();
    const daysInMonth = new Date(
      Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() + 1, 0),
    ).getUTCDate();

    const days = [];

    for (let day = 1; day <= daysInMonth; day++) {
      const date = [month, String(day).padStart(2, "0")].join("-");

      const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();

      const hours = businessHours.get(weekday);

      if (date < today) {
        days.push({
          date,
          status: "past",
          availableSlots: 0,
        });

        continue;
      }

      if (!hours || hours.is_closed) {
        days.push({
          date,
          status: "closed",
          availableSlots: 0,
        });

        continue;
      }

      const opening = timeToMinutes(hours.opening_time);
      const closing = timeToMinutes(hours.closing_time);

      const bookings = bookingsByDate.get(date) || [];

      let availableSlots = 0;

      for (
        let start = opening;
        start + duration <= closing;
        start += SLOT_INTERVAL
      ) {
        const end = start + duration;

        if (date === today && start <= currentMinutes) {
          continue;
        }

        const overlaps = bookings.some(
          (booking) => start < booking.end && end > booking.start,
        );

        if (!overlaps) {
          availableSlots++;
        }
      }

      days.push({
        date,
        status: availableSlots > 0 ? "available" : "fullyBooked",
        availableSlots,
      });
    }

    return res.json({
      success: true,
      month,
      serviceId: id,
      durationMinutes: duration,
      days,
    });
  } catch (error) {
    console.error("Calendar availability lookup failed:", error.code);

    return res.status(500).json({
      success: false,
      message: "Unable to check calendar availability",
    });
  }
});

router.get("/", async (req, res) => {
  try {
    const { date, serviceId } = req.query;

    if (!date || !validDate(date)) {
      return res.status(400).json({
        message: "A valid date is required",
      });
    }

    const id = Number(serviceId);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        message: "A valid service ID is required",
      });
    }

    // Compare dates in South African local time.
    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Johannesburg",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    if (date < today) {
      return res.status(400).json({
        message: "Cannot book a past date",
      });
    }

    const serviceResult = await pool.query(
      `SELECT id, name, duration_minutes
       FROM services
       WHERE id = $1 AND is_active = TRUE`,
      [id],
    );

    if (serviceResult.rowCount === 0) {
      return res.status(404).json({
        message: "Service not found",
      });
    }

    const service = serviceResult.rows[0];

    const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();

    const hoursResult = await pool.query(
      `SELECT opening_time, closing_time, is_closed
       FROM business_hours
       WHERE day_of_week = $1`,
      [weekday],
    );

    const hours = hoursResult.rows[0];

    if (!hours || hours.is_closed) {
      return res.json({
        date,
        serviceId: id,
        closed: true,
        fullyBooked: false,
        availableSlots: [],
      });
    }

    const bookingsResult = await pool.query(
      `SELECT
         appointment_start::time::text AS start_time,
         appointment_end::time::text AS end_time
       FROM appointments
       WHERE appointment_start >= $1::date
         AND appointment_start < ($1::date + INTERVAL '1 day')
        AND status IN ('PENDING', 'CONFIRMED')`,
      [date],
    );

    const bookings = bookingsResult.rows.map((booking) => ({
      start: timeToMinutes(booking.start_time),
      end: timeToMinutes(booking.end_time),
    }));

    const opening = timeToMinutes(hours.opening_time);
    const closing = timeToMinutes(hours.closing_time);
    const duration = service.duration_minutes;

    const nowParts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Africa/Johannesburg",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date());

    const currentHour = Number(nowParts.find((p) => p.type === "hour").value);
    const currentMinute = Number(
      nowParts.find((p) => p.type === "minute").value,
    );

    const currentMinutes = currentHour * 60 + currentMinute;

    const availableSlots = [];

    for (
      let start = opening;
      start + duration <= closing;
      start += SLOT_INTERVAL
    ) {
      const end = start + duration;

      if (date === today && start <= currentMinutes) {
        continue;
      }

      const overlaps = bookings.some(
        (booking) => start < booking.end && end > booking.start,
      );

      if (!overlaps) {
        availableSlots.push(minutesToTime(start));
      }
    }

    res.json({
      date,
      serviceId: id,
      serviceName: service.name,
      durationMinutes: duration,
      closed: false,
      fullyBooked: availableSlots.length === 0,
      availableSlots,
    });
  } catch (error) {
    console.error("Availability lookup failed");

    res.status(500).json({
      message: "Unable to check availability",
    });
  }
});

module.exports = router;
