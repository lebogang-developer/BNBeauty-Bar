const menuToggle = document.getElementById("menuToggle");
const navbar = document.getElementById("navbar");
const header = document.getElementById("header");
const navLinks = document.querySelectorAll(".nav-link");

// Mobile menu
menuToggle.addEventListener("click", () => {
  navbar.classList.toggle("active");
  menuToggle.classList.toggle("active");

  const expanded = menuToggle.getAttribute("aria-expanded") === "true";

  menuToggle.setAttribute("aria-expanded", !expanded);
});

// Close mobile menu after clicking a link
navLinks.forEach((link) => {
  link.addEventListener("click", () => {
    navbar.classList.remove("active");
    menuToggle.classList.remove("active");
    menuToggle.setAttribute("aria-expanded", "false");
  });
});

// Navbar background when scrolling
window.addEventListener("scroll", () => {
  if (window.scrollY > 60) {
    header.classList.add("scrolled");
  } else {
    header.classList.remove("scrolled");
  }
});

// Dynamic copyright year
document.getElementById("currentYear").textContent = new Date().getFullYear();

/* =========================================
   GALLERY FILTER
========================================= */

const galleryFilters = document.querySelectorAll(".gallery-filter");
const galleryItems = document.querySelectorAll(".gallery-item");

galleryFilters.forEach((filterButton) => {
  filterButton.addEventListener("click", () => {
    // Remove active state
    galleryFilters.forEach((button) => {
      button.classList.remove("active");
    });

    // Add active state
    filterButton.classList.add("active");

    const selectedFilter = filterButton.getAttribute("data-filter");

    galleryItems.forEach((item) => {
      const category = item.getAttribute("data-category");

      if (selectedFilter === "all" || category === selectedFilter) {
        item.classList.remove("gallery-hidden");
        item.classList.add("gallery-show");
      } else {
        item.classList.add("gallery-hidden");
        item.classList.remove("gallery-show");
      }
    });
  });
});

/* =========================================
   GALLERY LIGHTBOX
========================================= */

const lightbox = document.getElementById("galleryLightbox");

const lightboxImage = document.getElementById("lightboxImage");

const lightboxCategory = document.getElementById("lightboxCategory");

const lightboxTitle = document.getElementById("lightboxTitle");

const lightboxClose = document.getElementById("lightboxClose");

const lightboxPrev = document.getElementById("lightboxPrev");

const lightboxNext = document.getElementById("lightboxNext");

let currentGalleryIndex = 0;

/* Get currently visible gallery items */

function getVisibleGalleryItems() {
  return Array.from(galleryItems).filter((item) => {
    return !item.classList.contains("gallery-hidden");
  });
}

/* Open Lightbox */

function openLightbox(item) {
  const visibleItems = getVisibleGalleryItems();

  currentGalleryIndex = visibleItems.indexOf(item);

  updateLightbox();

  lightbox.classList.add("active");

  lightbox.setAttribute("aria-hidden", "false");

  document.body.style.overflow = "hidden";
}

/* Update image */

function updateLightbox() {
  const visibleItems = getVisibleGalleryItems();

  const item = visibleItems[currentGalleryIndex];

  if (!item) return;

  const image = item.querySelector("img");

  const category = item.querySelector(".gallery-info span");

  const title = item.querySelector(".gallery-info h3");

  lightboxImage.src = image.src;

  lightboxImage.alt = image.alt;

  lightboxCategory.textContent = category.textContent;

  lightboxTitle.textContent = title.textContent;
}

/* Open when gallery image is clicked */

galleryItems.forEach((item) => {
  item.addEventListener("click", () => {
    openLightbox(item);
  });
});

/* Previous */

lightboxPrev.addEventListener("click", (event) => {
  event.stopPropagation();

  const visibleItems = getVisibleGalleryItems();

  currentGalleryIndex--;

  if (currentGalleryIndex < 0) {
    currentGalleryIndex = visibleItems.length - 1;
  }

  updateLightbox();
});

/* Next */

lightboxNext.addEventListener("click", (event) => {
  event.stopPropagation();

  const visibleItems = getVisibleGalleryItems();

  currentGalleryIndex++;

  if (currentGalleryIndex >= visibleItems.length) {
    currentGalleryIndex = 0;
  }

  updateLightbox();
});

/* Close */

function closeLightbox() {
  lightbox.classList.remove("active");

  lightbox.setAttribute("aria-hidden", "true");

  document.body.style.overflow = "";
}

lightboxClose.addEventListener("click", closeLightbox);

/* Click outside image */

lightbox.addEventListener("click", (event) => {
  if (event.target === lightbox) {
    closeLightbox();
  }
});

/* Keyboard navigation */

document.addEventListener("keydown", (event) => {
  if (!lightbox.classList.contains("active")) {
    return;
  }

  if (event.key === "Escape") {
    closeLightbox();
  }

  if (event.key === "ArrowRight") {
    const visibleItems = getVisibleGalleryItems();

    currentGalleryIndex++;

    if (currentGalleryIndex >= visibleItems.length) {
      currentGalleryIndex = 0;
    }

    updateLightbox();
  }

  if (event.key === "ArrowLeft") {
    const visibleItems = getVisibleGalleryItems();

    currentGalleryIndex--;

    if (currentGalleryIndex < 0) {
      currentGalleryIndex = visibleItems.length - 1;
    }

    updateLightbox();
  }
});


/* =========================================
   BNBEAUTY BAR BOOKING SYSTEM V2
   API + LIVE AVAILABILITY
========================================= */

const API_BASE_URL = "http://localhost:5000/api";

/* =========================================
   DOM ELEMENTS
========================================= */

const bookingSteps = document.querySelectorAll(".booking-step");
const progressSteps = document.querySelectorAll(".progress-step");
const nextButtons = document.querySelectorAll("[data-next]");
const backButtons = document.querySelectorAll("[data-back]");

const mobileStepText = document.getElementById("mobileStepText");
const mobileStepName = document.getElementById("mobileStepName");
const mobileProgressBar = document.getElementById("mobileProgressBar");

const serviceSelects = document.querySelectorAll(".service-treatment-select");

const serviceCards = document.querySelectorAll(".service-dropdown-card");

const bookingDate = document.getElementById("bookingDate");
const timeContainer = document.querySelector(".booking-times");

const serviceError = document.getElementById("serviceError");
const dateTimeError = document.getElementById("dateTimeError");
const detailsError = document.getElementById("detailsError");

/* =========================================
   BOOKING DATA
========================================= */

let bookingData = {
  serviceId: null,
  category: "",
  service: "",
  price: 0,
  durationMinutes: 0,
  date: "",
  time: "",
  name: "",
  phone: "",
  email: "",
  notes: "",
};

let currentStep = 1;

let calendarMonth = new Date(
  new Date().getFullYear(),
  new Date().getMonth(),
  1,
);

let calendarDays = [];
let selectedMonthLoading = false;

/* =========================================
   API HELPER
========================================= */

async function apiRequest(endpoint, options = {}) {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Something went wrong. Please try again.");
  }

  return data;
}

/* =========================================
   LOAD SERVICES FROM DATABASE
========================================= */

async function loadBookingServices() {
  try {
    const data = await apiRequest("/services");

    if (!data.success || !Array.isArray(data.services)) {
      throw new Error("Invalid services response");
    }

    serviceSelects.forEach((select) => {
      const category = select.dataset.category;

      select.innerHTML = "";

      const placeholder = document.createElement("option");
      placeholder.value = "";
      placeholder.textContent = `Select ${category} service`;

      select.appendChild(placeholder);

      const matchingServices = data.services.filter(
        (service) => service.category === category,
      );

      matchingServices.forEach((service) => {
        const option = document.createElement("option");

        option.value = service.name;
        option.textContent = `${service.name} — R${service.price}`;

        option.dataset.serviceId = service.id;
        option.dataset.price = service.price;
        option.dataset.duration = service.durationMinutes;

        select.appendChild(option);
      });
    });
  } catch (error) {
    console.error("Service loading error:", error);

    if (serviceError) {
      serviceError.textContent =
        "Unable to load treatments. Please refresh the page and try again.";

      serviceError.classList.add("show");
    }
  }
}

/* =========================================
   SERVICE SELECTION
========================================= */

function clearSelectedDateAndTime() {
  bookingData.date = "";
  bookingData.time = "";

  if (bookingDate) {
    bookingDate.value = "";
  }

  if (timeContainer) {
    timeContainer.innerHTML =
      '<p class="booking-availability-message">Select an available date to view appointment times.</p>';
  }

  if (dateTimeError) {
    dateTimeError.classList.remove("show");
  }
}

serviceSelects.forEach((select) => {
  select.addEventListener("change", () => {
    serviceSelects.forEach((otherSelect) => {
      if (otherSelect !== select) {
        otherSelect.value = "";
      }
    });

    serviceCards.forEach((card) => {
      card.classList.remove("selected");
    });

    const selectedOption = select.options[select.selectedIndex];

    if (!select.value) {
      bookingData.serviceId = null;
      bookingData.category = "";
      bookingData.service = "";
      bookingData.price = 0;
      bookingData.durationMinutes = 0;

      clearSelectedDateAndTime();
      renderCalendar();

      return;
    }

    bookingData.serviceId = Number(selectedOption.dataset.serviceId);

    bookingData.category = select.dataset.category;
    bookingData.service = selectedOption.value;
    bookingData.price = Number(selectedOption.dataset.price);
    bookingData.durationMinutes = Number(selectedOption.dataset.duration);

    const selectedCard = select.closest(".service-dropdown-card");

    if (selectedCard) {
      selectedCard.classList.add("selected");
    }

    if (serviceError) {
      serviceError.classList.remove("show");
    }

    clearSelectedDateAndTime();

    loadCalendarAvailability();
  });
});

/* =========================================
   CALENDAR ELEMENT
========================================= */

let calendarElement = null;

function createBookingCalendar() {
  if (!bookingDate || !bookingDate.parentElement) {
    console.error("Booking date input was not found.");
    return;
  }

  calendarElement = document.createElement("div");

  calendarElement.className = "booking-calendar";

  calendarElement.innerHTML = `
    <div class="booking-calendar-header">
      <button type="button" class="calendar-prev" aria-label="Previous month">
        &#8249;
      </button>

      <h4 class="calendar-month-title"></h4>

      <button type="button" class="calendar-next" aria-label="Next month">
        &#8250;
      </button>
    </div>

    <div class="calendar-weekdays">
      <span>Mon</span>
      <span>Tue</span>
      <span>Wed</span>
      <span>Thu</span>
      <span>Fri</span>
      <span>Sat</span>
      <span>Sun</span>
    </div>

    <div class="calendar-days"></div>

    <div class="calendar-legend">
      <span><i class="legend-available"></i> Available</span>
      <span><i class="legend-unavailable"></i> Unavailable</span>
      <span><i class="legend-selected"></i> Selected</span>
    </div>

    <p class="calendar-message" aria-live="polite">
      Choose a treatment to view available dates.
    </p>
  `;

  bookingDate.insertAdjacentElement("beforebegin", calendarElement);

  // Keep the original input for storing the selected date.
  bookingDate.style.display = "none";

  calendarElement
    .querySelector(".calendar-prev")
    .addEventListener("click", () => {
      const currentMonth = new Date(
        new Date().getFullYear(),
        new Date().getMonth(),
        1,
      );

      const previousMonth = new Date(
        calendarMonth.getFullYear(),
        calendarMonth.getMonth() - 1,
        1,
      );

      if (previousMonth >= currentMonth) {
        calendarMonth = previousMonth;
        loadCalendarAvailability();
      }
    });

  calendarElement
    .querySelector(".calendar-next")
    .addEventListener("click", () => {
      calendarMonth = new Date(
        calendarMonth.getFullYear(),
        calendarMonth.getMonth() + 1,
        1,
      );

      loadCalendarAvailability();
    });

  renderCalendar();
}

/* =========================================
   CALENDAR HELPERS
========================================= */

function getLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getMonthString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");

  return `${year}-${month}`;
}

function formatCalendarMonth(date) {
  return date.toLocaleDateString("en-ZA", {
    month: "long",
    year: "numeric",
  });
}

/* =========================================
   LOAD MONTH AVAILABILITY
========================================= */

async function loadCalendarAvailability() {
  if (!calendarElement) return;

  if (!bookingData.serviceId) {
    calendarDays = [];
    renderCalendar();

    return;
  }

  selectedMonthLoading = true;
  renderCalendar();

  const month = getMonthString(calendarMonth);

  try {
    const data = await apiRequest(
      `/availability/calendar?month=${month}&serviceId=${bookingData.serviceId}`,
    );

    if (!data.success || !Array.isArray(data.days)) {
      throw new Error("Invalid calendar availability response");
    }

    calendarDays = data.days;

    // A service change or month navigation must not retain
    // an appointment date from a previous selection.
    if (
      bookingData.date &&
      !calendarDays.some(
        (day) =>
          day.date === bookingData.date &&
          day.status === "available" &&
          day.availableSlots > 0,
      )
    ) {
      clearSelectedDateAndTime();
    }
  } catch (error) {
    console.error("Calendar availability error:", error);

    calendarDays = [];

    const message = calendarElement.querySelector(".calendar-message");

    if (message) {
      message.textContent = "Unable to load available dates. Please try again.";
    }
  } finally {
    selectedMonthLoading = false;
    renderCalendar();
  }
}

/* =========================================
   RENDER MONTHLY CALENDAR
========================================= */

function renderCalendar() {
  if (!calendarElement) return;

  const monthTitle = calendarElement.querySelector(".calendar-month-title");

  const daysContainer = calendarElement.querySelector(".calendar-days");
  const message = calendarElement.querySelector(".calendar-message");

  monthTitle.textContent = formatCalendarMonth(calendarMonth);

  daysContainer.innerHTML = "";

  const today = getLocalDateString();

  const year = calendarMonth.getFullYear();
  const month = calendarMonth.getMonth();

  const firstDay = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  // Monday-first calendar.
  const startingOffset = (firstDay.getDay() + 6) % 7;

  for (let i = 0; i < startingOffset; i++) {
    const emptyDay = document.createElement("span");
    emptyDay.className = "calendar-empty";

    daysContainer.appendChild(emptyDay);
  }

  const availabilityMap = new Map(calendarDays.map((day) => [day.date, day]));

  for (let dayNumber = 1; dayNumber <= daysInMonth; dayNumber++) {
    const date = [
      year,
      String(month + 1).padStart(2, "0"),
      String(dayNumber).padStart(2, "0"),
    ].join("-");

    const dayButton = document.createElement("button");

    dayButton.type = "button";
    dayButton.textContent = dayNumber;
    dayButton.className = "calendar-day";

    const availability = availabilityMap.get(date);

    if (date < today) {
      dayButton.classList.add("unavailable", "past");
      dayButton.disabled = true;
    } else if (!bookingData.serviceId) {
      dayButton.classList.add("unavailable");
      dayButton.disabled = true;
    } else if (selectedMonthLoading) {
      dayButton.classList.add("loading");
      dayButton.disabled = true;
    } else if (
      !availability ||
      availability.status !== "available" ||
      availability.availableSlots < 1
    ) {
      dayButton.classList.add("unavailable");
      dayButton.disabled = true;
    } else {
      dayButton.classList.add("available");

      dayButton.addEventListener("click", () => {
        selectBookingDate(date);
      });
    }

    if (date === bookingData.date) {
      dayButton.classList.add("selected");
    }

    if (date === today) {
      dayButton.classList.add("today");
    }

    daysContainer.appendChild(dayButton);
  }

  const previousButton = calendarElement.querySelector(".calendar-prev");

  const currentMonth = new Date(
    new Date().getFullYear(),
    new Date().getMonth(),
    1,
  );

  const previousMonth = new Date(year, month - 1, 1);

  previousButton.disabled = previousMonth < currentMonth;

  const nextButton = calendarElement.querySelector(".calendar-next");
  nextButton.disabled = false;

  if (!bookingData.serviceId) {
    message.textContent = "Choose a treatment to view available dates.";
  } else if (selectedMonthLoading) {
    message.textContent = "Loading available dates...";
  } else {
    message.textContent = "Select an available date to view appointment times.";
  }
}

/* =========================================
   SELECT DATE
========================================= */

async function selectBookingDate(date) {
  if (!bookingData.serviceId) return;

  bookingData.date = date;
  bookingData.time = "";

  bookingDate.value = date;

  if (dateTimeError) {
    dateTimeError.classList.remove("show");
  }

  renderCalendar();

  await loadAvailableTimes();
}

/* =========================================
   LOAD AVAILABLE TIME SLOTS
========================================= */

async function loadAvailableTimes() {
  if (!bookingData.date || !bookingData.serviceId || !timeContainer) {
    return;
  }

  timeContainer.innerHTML =
    '<p class="booking-availability-message">Loading available times...</p>';

  try {
    const params = new URLSearchParams({
      date: bookingData.date,
      serviceId: bookingData.serviceId,
    });

    const data = await apiRequest(`/availability?${params}`);

    if (!data.success && !Array.isArray(data.availableSlots)) {
      throw new Error("Unable to retrieve appointment times");
    }

    timeContainer.innerHTML = "";

    if (data.closed) {
      timeContainer.innerHTML =
        '<p class="booking-availability-message">BNBeauty Bar is closed on this date.</p>';

      return;
    }

    if (
      data.fullyBooked ||
      !Array.isArray(data.availableSlots) ||
      data.availableSlots.length === 0
    ) {
      timeContainer.innerHTML =
        '<p class="booking-availability-message">No appointment times are available on this date. Please choose another date.</p>';

      return;
    }

    data.availableSlots.forEach((time) => {
      const button = document.createElement("button");

      button.type = "button";
      button.textContent = time;
      button.dataset.time = time;

      if (bookingData.time === time) {
        button.classList.add("selected");
      }

      button.addEventListener("click", () => {
        timeContainer.querySelectorAll("button").forEach((timeButton) => {
          timeButton.classList.remove("selected");
        });

        button.classList.add("selected");

        bookingData.time = time;

        if (dateTimeError) {
          dateTimeError.classList.remove("show");
        }
      });

      timeContainer.appendChild(button);
    });
  } catch (error) {
    console.error("Time availability error:", error);

    timeContainer.innerHTML =
      '<p class="booking-availability-message">Unable to load times. Please try again.</p>';
  }
}

/* =========================================
   INITIALISE CALENDAR
========================================= */

createBookingCalendar();

/* =========================================
   STEP NAMES
========================================= */

const bookingStepNames = {
  1: "Select Service",
  2: "Date & Time",
  3: "Your Details",
  4: "Review Request",
};

/* =========================================
   CHANGE STEP
========================================= */

function showBookingStep(step) {
  currentStep = step;

  bookingSteps.forEach((bookingStep) => {
    const stepNumber = Number(bookingStep.dataset.step);

    bookingStep.classList.toggle("active", stepNumber === step);
  });

  progressSteps.forEach((progress) => {
    const progressNumber = Number(progress.dataset.progress);

    progress.classList.remove("active", "completed");

    if (progressNumber === step) {
      progress.classList.add("active");
    }

    if (progressNumber < step) {
      progress.classList.add("completed");
    }
  });

  if (mobileStepText) {
    mobileStepText.textContent = `Step ${step} of 4`;
    mobileStepName.textContent = bookingStepNames[step];
    mobileProgressBar.style.width = `${step * 25}%`;
  }

  if (step === 2) {
    renderCalendar();

    if (bookingData.serviceId) {
      loadCalendarAvailability();
    }
  }

  if (step === 4) {
    populateBookingReview();
  }

  if (window.innerWidth <= 750) {
    const bookingApp = document.querySelector(".booking-app");

    if (bookingApp) {
      const headerOffset = 90;

      const position =
        bookingApp.getBoundingClientRect().top +
        window.pageYOffset -
        headerOffset;

      window.scrollTo({
        top: position,
        behavior: "smooth",
      });
    }
  }
}

/* =========================================
   NEXT BUTTONS
========================================= */

nextButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const nextStep = Number(button.dataset.next);

    if (currentStep === 1) {
      if (!bookingData.serviceId) {
        serviceError?.classList.add("show");
        return;
      }
    }

    if (currentStep === 2) {
      if (!bookingData.date || !bookingData.time) {
        dateTimeError?.classList.add("show");
        return;
      }
    }

    if (currentStep === 3) {
      if (!collectClientDetails()) {
        return;
      }
    }

    showBookingStep(nextStep);
  });
});

/* =========================================
   BACK BUTTONS
========================================= */

backButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const previousStep = Number(button.dataset.back);

    showBookingStep(previousStep);
  });
});

/* =========================================
   COLLECT CLIENT DETAILS
========================================= */

function collectClientDetails() {
  const name = document.getElementById("bookingName").value.trim();
  const phone = document.getElementById("bookingPhone").value.trim();
  const email = document.getElementById("bookingEmail").value.trim();
  const notes = document.getElementById("bookingNotes").value.trim();

  const phonePattern = /^[+\d][\d\s()-]{8,}$/;

  if (name.length < 2 || !phonePattern.test(phone)) {
    detailsError.textContent =
      "Please enter your name and a valid phone number.";

    detailsError.classList.add("show");

    return false;
  }

  if (email) {
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(email)) {
      detailsError.textContent = "Please enter a valid email address.";

      detailsError.classList.add("show");

      return false;
    }
  }

  detailsError.classList.remove("show");

  bookingData.name = name;
  bookingData.phone = phone;
  bookingData.email = email;
  bookingData.notes = notes;

  return true;
}

/* =========================================
   FORMAT DATE
========================================= */

function formatBookingDate(dateString) {
  if (!dateString) return "—";

  const date = new Date(`${dateString}T00:00:00`);

  return date.toLocaleDateString("en-ZA", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/* =========================================
   POPULATE BOOKING REVIEW
========================================= */

function populateBookingReview() {
  document.getElementById("reviewCategory").textContent = bookingData.category;

  document.getElementById("reviewService").textContent = bookingData.service;

  document.getElementById("reviewPrice").textContent = `R${bookingData.price}`;

  document.getElementById("reviewDate").textContent = formatBookingDate(
    bookingData.date,
  );

  document.getElementById("reviewTime").textContent = bookingData.time;

  document.getElementById("reviewName").textContent = bookingData.name;

  document.getElementById("reviewPhone").textContent = bookingData.phone;

  const emailContainer = document.getElementById("reviewEmailContainer");

  if (bookingData.email) {
    emailContainer.style.display = "";
    document.getElementById("reviewEmail").textContent = bookingData.email;
  } else {
    emailContainer.style.display = "none";
  }

  const notesContainer = document.getElementById("reviewNotesContainer");

  if (bookingData.notes) {
    notesContainer.style.display = "";
    document.getElementById("reviewNotes").textContent = bookingData.notes;
  } else {
    notesContainer.style.display = "none";
  }
}

/* =========================================
   SUBMIT BOOKING TO DATABASE
========================================= */

const sendBookingButton = document.getElementById("sendBookingRequest");

if (sendBookingButton) {
  sendBookingButton.addEventListener("click", async (event) => {
    event.preventDefault();

    if (!bookingData.serviceId || !bookingData.date || !bookingData.time) {
      alert("Please check your selected treatment, date and time.");
      showBookingStep(2);
      return;
    }

    const originalText = sendBookingButton.textContent;

    sendBookingButton.disabled = true;
    sendBookingButton.textContent = "Submitting request...";

    try {
      const result = await apiRequest("/bookings", {
        method: "POST",
        body: JSON.stringify({
          serviceId: bookingData.serviceId,
          date: bookingData.date,
          time: bookingData.time,
          name: bookingData.name,
          phone: bookingData.phone,
          email: bookingData.email,
          notes: bookingData.notes,
        }),
      });

      if (!result.success) {
        throw new Error(
          result.message || "Unable to submit your booking request.",
        );
      }

      showBookingSuccess();
    } catch (error) {
      console.error("Booking submission error:", error);

      alert(
        error.message ||
          "We couldn't submit your request. Please try another time.",
      );

      // Refresh availability in case another customer
      // booked the selected time while this form was open.
      await loadCalendarAvailability();
      await loadAvailableTimes();
    } finally {
      sendBookingButton.disabled = false;
      sendBookingButton.textContent = originalText;
    }
  });
}

/* =========================================
   WHATSAPP BOOKING OPTION
========================================= */

const whatsappBookingButton = document.getElementById("sendWhatsAppBooking");

if (whatsappBookingButton) {
  whatsappBookingButton.addEventListener("click", () => {
    const whatsappNumber = "27612793855";

    const message = `Hi BNBeauty Bar 👋

I'd like to request an appointment.

APPOINTMENT DETAILS

Category: ${bookingData.category}
Treatment: ${bookingData.service}
Price: R${bookingData.price}

Preferred Date: ${formatBookingDate(bookingData.date)}
Preferred Time: ${bookingData.time}

CLIENT DETAILS

Name: ${bookingData.name}
Phone: ${bookingData.phone}${bookingData.email ? `\nEmail: ${bookingData.email}` : ""}${bookingData.notes ? `\nNote: ${bookingData.notes}` : ""}

Please let me know if this appointment is available.

Thank you. ✨`;

    const whatsappURL = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;

    window.open(whatsappURL, "_blank", "noopener,noreferrer");
  });
}

/* =========================================
   SUCCESS
========================================= */

function showBookingSuccess() {
  bookingSteps.forEach((step) => {
    step.classList.remove("active");
  });

  document.getElementById("bookingSuccess").classList.add("active");

  document.getElementById("successName").textContent =
    bookingData.name.split(" ")[0] + "!";

  progressSteps.forEach((step) => {
    step.classList.remove("active");
    step.classList.add("completed");
  });

  if (mobileProgressBar) {
    mobileProgressBar.style.width = "100%";
    mobileStepText.textContent = "Request Complete";
    mobileStepName.textContent = "Thank You";
  }
}

/* =========================================
   NEW BOOKING
========================================= */

const newBookingButton = document.getElementById("newBookingRequest");

if (newBookingButton) {
  newBookingButton.addEventListener("click", () => {
    bookingData = {
      serviceId: null,
      category: "",
      service: "",
      price: 0,
      durationMinutes: 0,
      date: "",
      time: "",
      name: "",
      phone: "",
      email: "",
      notes: "",
    };

    serviceSelects.forEach((select) => {
      select.value = "";
    });

    serviceCards.forEach((card) => {
      card.classList.remove("selected");
    });

    document.getElementById("bookingName").value = "";
    document.getElementById("bookingPhone").value = "";
    document.getElementById("bookingEmail").value = "";
    document.getElementById("bookingNotes").value = "";

    if (bookingDate) {
      bookingDate.value = "";
    }

    clearSelectedDateAndTime();

    if (serviceError) serviceError.classList.remove("show");
    if (dateTimeError) dateTimeError.classList.remove("show");
    if (detailsError) detailsError.classList.remove("show");

    document.getElementById("bookingSuccess").classList.remove("active");

    calendarMonth = new Date(
      new Date().getFullYear(),
      new Date().getMonth(),
      1,
    );

    calendarDays = [];

    renderCalendar();

    showBookingStep(1);
  });
}

/* =========================================
   START BOOKING SYSTEM
========================================= */

loadBookingServices();
