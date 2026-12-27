
// ==========================================
// COLLEGE EVENT REGISTRATION PORTAL
// ==========================================

let currentUser = null;
let loginType = "student";
let selectedEventId = null;
let selectedSeat = null;
let currentEvents = [];

// ==========================================
// API CONNECTION
// ==========================================

async function apiRequest(url, method = "GET", data = null) {
    const options = {
        method,
        credentials: "same-origin",
        headers: {
            "Content-Type": "application/json"
        }
    };

    if (data !== null) {
        options.body = JSON.stringify(data);
    }

    const response = await fetch(url, options);

    let result;

    try {
        result = await response.json();
    } catch {
        throw new Error("Server returned an invalid response. Check Flask.");
    }

    if (!response.ok) {
        throw new Error(result.error || "Something went wrong.");
    }

    return result;
}

// ==========================================
// HELPER
// ==========================================

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

// ==========================================
// PAGE NAVIGATION
// ==========================================

function showPage(pageId) {
    document.querySelectorAll(".page").forEach(page => {
        page.classList.add("hidden");
        page.style.display = "";
    });

    const page = document.getElementById(pageId);

    if (!page) {
        console.error("Page not found:", pageId);
        return;
    }

    page.classList.remove("hidden");

    if (pageId === "events") {
        loadEvents();
    }

    if (pageId === "studentDashboard") {
        loadStudentDashboard();
    }

    if (pageId === "organiserDashboard") {
        loadOrganiserDashboard();
    }
}

// ==========================================
// LOGIN TYPE
// ==========================================

function selectLoginType(type) {
    loginType = type;

    document.getElementById("studentBtn").classList.toggle(
        "active", type === "student"
    );

    document.getElementById("organiserBtn").classList.toggle(
        "active", type === "organiser"
    );

    const passwordArea = document.getElementById("passwordArea");

    if (type === "organiser") {
        passwordArea.classList.remove("hidden");
    } else {
        passwordArea.classList.add("hidden");
        document.getElementById("organiserPassword").value = "";
    }
}

// ==========================================
// OPEN LOGIN
// ==========================================

function openLogin() {
    showPage("login");
    selectLoginType("student");
}

// ==========================================
// LOGIN
// ==========================================

async function login() {
    const name = document.getElementById("loginName").value.trim();
    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("organiserPassword").value;

    if (!name || !email) {
        alert("Please enter your name and email.");
        return;
    }

    const data = {
        name,
        email,
        role: loginType
    };

    if (loginType === "organiser") {
        if (!password) {
            alert("Please enter your organiser password.");
            return;
        }

        data.password = password;
    }

    try {
        const result = await apiRequest("/api/login", "POST", data);

        currentUser = result.user;

        alert(result.message);

        if (currentUser.role === "organiser") {
            showPage("organiserDashboard");
        } else {
            showPage("studentDashboard");
        }

    } catch (error) {
        alert(error.message);
    }
}

// ==========================================
// LOGOUT
// ==========================================

async function logout() {
    try {
        await apiRequest("/api/logout", "POST");

        currentUser = null;
        closeSeatModal();
        closeTicket();

        showPage("home");

        alert("Logged out successfully.");

    } catch (error) {
        alert(error.message);
    }
}

// ==========================================
// LOAD EVENTS
// ==========================================

async function loadEvents() {
    try {
        const result = await apiRequest("/api/events");

        currentEvents = Array.isArray(result) ? result : [];

        displayEvents();

    } catch (error) {
        console.error("Events error:", error);

        const container = document.getElementById("eventContainer");

        if (container) {
            container.innerHTML =
                `<p>${escapeHTML(error.message)}</p>`;
        }
    }
}

// ==========================================
// DISPLAY EVENTS
// ==========================================


function displayEvents() {
    const container = document.getElementById("eventContainer");

    if (!container) return;

    container.innerHTML = "";

    const searchInput = document.getElementById("searchInput");
    const categoryFilter = document.getElementById("categoryFilter");

    const search = searchInput
        ? searchInput.value.trim().toLowerCase()
        : "";

    const category = categoryFilter
        ? categoryFilter.value
        : "all";

    const filteredEvents = currentEvents.filter(event => {
        const searchableText = [
            event.name,
            event.category,
            event.description,
            event.venue
        ].join(" ").toLowerCase();

        const matchesSearch = searchableText.includes(search);

        const matchesCategory =
            category === "all" ||
            String(event.category).toLowerCase() === category.toLowerCase();

        return matchesSearch && matchesCategory;
    });

    const totalEvents = document.getElementById("totalEvents");

    if (totalEvents) {
        totalEvents.textContent = currentEvents.length;
    }

    if (filteredEvents.length === 0) {
        container.innerHTML = "<p>No matching events found.</p>";
        return;
    }

    filteredEvents.forEach(event => {
        const card = document.createElement("div");
        card.className = "event-card";

        const imageHTML = event.image
            ? `<img src="${escapeHTML(event.image)}" alt="Event image">`
            : "";

        card.innerHTML = `
            <div class="event-image">
                ${imageHTML}
            </div>

            <div class="event-body">
                <span class="category">
                    ${escapeHTML(event.category)}
                </span>

                <h3>${escapeHTML(event.name)}</h3>

                <p>${escapeHTML(event.description)}</p>

                <div class="event-details">
                    <p>📅 ${escapeHTML(event.date)}</p>
                    <p>⏰ ${escapeHTML(event.time)}</p>
                    <p>📍 ${escapeHTML(event.venue)}</p>
                </div>

                <p class="availability">
                    Available seats: ${Number(event.availableSeats)}
                </p>

                <button class="register-btn">
                    Register Now
                </button>
            </div>
        `;

        card.querySelector(".register-btn").addEventListener(
            "click",
            () => openSeatModal(event.id)
        );

        container.appendChild(card);
    });
}


// ==========================================
// OPEN SEAT MODAL
// ==========================================

async function openSeatModal(eventId) {
    if (!currentUser) {
        alert("Please log in as a student before registering.");
        openLogin();
        return;
    }

    if (currentUser.role !== "student") {
        alert("Only students can register for events.");
        return;
    }

    selectedEventId = Number(eventId);
    selectedSeat = null;

    const event = currentEvents.find(
        item => Number(item.id) === selectedEventId
    );

    document.getElementById("seatEventName").textContent =
        event ? event.name : "Select your seat";

    document.getElementById("selectedSeatText").textContent =
        "No seat selected";

        const modal = document.getElementById("seatModal");
        modal.classList.remove("hidden");
        modal.style.display = "flex";

    await generateSeatGrid(selectedEventId);
}

// ==========================================
// GENERATE SEAT GRID
// ==========================================

async function generateSeatGrid(eventId) {
    const grid = document.getElementById("seatGrid");

    grid.innerHTML = "<p>Loading seats...</p>";

    try {
        const result = await apiRequest(
            `/api/events/${eventId}/seats`
        );

        const totalSeats = Number(result.totalSeats);
        const occupiedSeats = result.occupiedSeats || [];

        grid.innerHTML = "";

        if (!Number.isInteger(totalSeats) || totalSeats < 1) {
            grid.innerHTML = "<p>No seats available.</p>";
            return;
        }

        for (let i = 1; i <= totalSeats; i++) {
            const seatNumber = "A" + i;

            const seat = document.createElement("button");

            seat.type = "button";
            seat.textContent = seatNumber;
            seat.className = "seat";

            if (occupiedSeats.includes(seatNumber)) {
                seat.classList.add("occupied");
                seat.disabled = true;
            } else {
                seat.classList.add("available");

                seat.addEventListener("click", () => {
                    selectSeat(seatNumber, seat);
                });
            }

            grid.appendChild(seat);
        }

    } catch (error) {
        grid.innerHTML = "<p>Unable to load seats.</p>";
        alert(error.message);
    }
}

// ==========================================
// SELECT SEAT
// ==========================================

function selectSeat(seatNumber, seatElement) {
    selectedSeat = seatNumber;

    document.querySelectorAll("#seatGrid .seat").forEach(seat => {
        seat.classList.remove("selected");
    });

    seatElement.classList.add("selected");

    document.getElementById("selectedSeatText").textContent =
        seatNumber;

    document.getElementById("confirmSeatButton").disabled = false;
}

// ==========================================
// CLOSE SEAT MODAL
// ==========================================

function closeSeatModal() {
    const modal = document.getElementById("seatModal");

    if (modal) {
        modal.classList.add("hidden");
        modal.style.display = "";
    }

    selectedSeat = null;
    selectedEventId = null;

    const button = document.getElementById("confirmSeatButton");
    if (button) {
        button.disabled = true;
    }
}

// ==========================================
// CONFIRM REGISTRATION
// ==========================================


async function confirmRegistration() {
    if (!selectedSeat || !selectedEventId) {
        alert("Please select a seat first.");
        return;
    }

    const phoneInput = document.getElementById("studentPhone");
    const phone = phoneInput.value.trim();

    if (!/^[0-9]{10}$/.test(phone)) {
        alert("Please enter a valid 10-digit phone number.");
        phoneInput.focus();
        return;
    }

    const eventId = selectedEventId;
    const button = document.getElementById("confirmSeatButton");

    if (button) button.disabled = true;

    try {
        const result = await apiRequest(
            `/api/events/${eventId}/register`,
            "POST",
            {
                seat: selectedSeat,
                phone: phone
            }
        );

        alert(result.message);

        phoneInput.value = "";

        closeSeatModal();

        await loadEvents();
        await loadStudentDashboard();

    } catch (error) {
        alert(error.message);
        await generateSeatGrid(eventId);

    } finally {
        if (button) button.disabled = false;
    }
}

// ==========================================
// STUDENT DASHBOARD
// ==========================================

async function loadStudentDashboard() {
    try {
        const registrations = await apiRequest(
            "/api/my-registrations"
        );

        const nameElement = document.getElementById("studentName");

        if (nameElement && currentUser) {
            nameElement.textContent = currentUser.name;
        }

        const countElement = document.getElementById("registeredCount");

        if (countElement) {
            countElement.textContent = registrations.length;
        }

        const container = document.getElementById("studentEvents");

        if (!container) return;

        container.innerHTML = "";

        if (registrations.length === 0) {
            container.innerHTML =
                "<p>You have not registered for any events.</p>";
            return;
        }

        registrations.forEach(registration => {
            const card = document.createElement("div");
            card.className = "event-card";

            card.innerHTML = `
                <div class="event-body">
                    <h3>${escapeHTML(registration.name)}</h3>

                    <p>Date: ${escapeHTML(registration.date)}</p>

                    <p>Venue: ${escapeHTML(registration.venue)}</p>

                    <p>Seat: ${escapeHTML(registration.seat)}</p>

                    <button class="ticket-button">
                        View Ticket
                    </button>
                </div>
            `;

            card.querySelector(".ticket-button").addEventListener(
                "click",
                () => showTicket(registration)
            );

            container.appendChild(card);
        });

    } catch (error) {
        alert(error.message);
    }
}

// ==========================================
// SHOW TICKET
// ==========================================

function showTicket(registration) {
    document.getElementById("ticketEvent").textContent =
        registration.name || "";

    document.getElementById("ticketDate").textContent =
        registration.date || "";

    document.getElementById("ticketVenue").textContent =
        registration.venue || "";

    document.getElementById("ticketSeat").textContent =
        registration.seat || "";

        const modal = document.getElementById("ticketModal");
        modal.classList.remove("hidden");
        modal.style.display = "flex";
}

// ==========================================
// CLOSE TICKET
// ==========================================

function closeTicket() {
    const modal = document.getElementById("ticketModal");

    if (modal) {
        modal.classList.add("hidden");
        modal.style.display = "";
    }
}

// ==========================================
// CREATE EVENT
// ==========================================

async function createNewEvent() {
    const name = document.getElementById("eventName").value.trim();
    const category = document.getElementById("eventCategory").value;
    const date = document.getElementById("eventDate").value;
    const time = document.getElementById("eventTime").value;
    const venue = document.getElementById("eventVenue").value.trim();
    const seats = Number(document.getElementById("eventSeats").value);
    const image = document.getElementById("eventImage").value.trim();
    const description = document.getElementById("eventDescription").value.trim();

    if (!name || !category || !date || !time ||
        !venue || !seats || !description) {
        alert("Please fill in all required event fields.");
        return;
    }

    if (!Number.isInteger(seats) || seats < 1) {
        alert("Enter a valid number of seats.");
        return;
    }

    try {
        const result = await apiRequest(
            "/api/events",
            "POST",
            {
                name,
                category,
                date,
                time,
                venue,
                seats,
                image,
                description
            }
        );

        alert(result.message);

        document.getElementById("eventName").value = "";
        document.getElementById("eventDate").value = "";
        document.getElementById("eventTime").value = "";
        document.getElementById("eventVenue").value = "";
        document.getElementById("eventSeats").value = "";
        document.getElementById("eventImage").value = "";
        document.getElementById("eventDescription").value = "";

        await loadEvents();
        await loadOrganiserDashboard();

    } catch (error) {
        alert(error.message);
    }
}

// ==========================================
// ORGANISER DASHBOARD
// ==========================================

async function loadOrganiserDashboard() {
    const nameElement = document.getElementById("organiserName");

    if (nameElement && currentUser) {
        nameElement.textContent =
            currentUser.name || currentUser.email;
    }

    const container = document.getElementById("organiserEvents");

    if (!container) return;

    container.innerHTML = "<p>Loading events...</p>";

    try {
        const result = await apiRequest("/api/events");

        currentEvents = Array.isArray(result) ? result : [];

        container.innerHTML = "";

        if (currentEvents.length === 0) {
            container.innerHTML = "<p>No events created yet.</p>";
            return;
        }

        currentEvents.forEach(event => {
            const card = document.createElement("div");
            card.className = "event-card";

            card.innerHTML = `
              
<div class="event-body">
    <h3>${escapeHTML(event.name)}</h3>
    <p>Date: ${escapeHTML(event.date)}</p>
    <p>Venue: ${escapeHTML(event.venue)}</p>
    <p>Available seats: ${Number(event.availableSeats)}</p>

    <button type="button" class="participants-button">
        View Participants
    </button>

    <button type="button" class="delete-event-button">
        Delete Event
    </button>
 </div>
  `;

            const button = card.querySelector(".participants-button");

            button.addEventListener("click", function () {
                viewParticipants(event.id);
            });
            const deleteButton = card.querySelector(".delete-event-button");

deleteButton.addEventListener("click", function () {
    deleteEvent(event.id);
});

            container.appendChild(card);
        });

    } catch (error) {
        container.innerHTML = "<p>Unable to load events.</p>";
        alert(error.message);
    }
}

// ==========================================
// VIEW PARTICIPANTS
// ==========================================

async function viewParticipants(eventId) {
    try {
        const result = await apiRequest(
            `/api/events/${eventId}/registrations`
        );

        document.getElementById("participantEventName").textContent =
            result.eventName || "Participants";

        const container = document.getElementById("participantList");

        container.innerHTML = "";

        const participants = result.participants || [];

        if (participants.length === 0) {
            container.innerHTML =
                "<p>No participants registered yet.</p>";
        }

        participants.forEach(person => {
            const row = document.createElement("div");

            row.className = "participant-row";

            row.innerHTML = `
                <p>Name: ${escapeHTML(person.name)}</p>
                <p>Email: ${escapeHTML(person.email)}</p>
                <p>Phone: ${escapeHTML(person.phone || "")}</p>
                <p>Seat: ${escapeHTML(person.seat)}</p>
                <p>Registered: ${escapeHTML(person.registeredAt)}</p>
            `;

            container.appendChild(row);
        });

        showPage("participants");

    } catch (error) {
        alert(error.message);
    }
}

async function deleteEvent(eventId) {
    const confirmDelete = confirm(
        "Are you sure you want to delete this event and all its registrations?"
    );

    if (!confirmDelete) return;

    try {
        const result = await apiRequest(
            `/api/events/${eventId}`,
            "DELETE"
        );

        alert(result.message);

        await loadOrganiserDashboard();
        await loadEvents();

    } catch (error) {
        alert(error.message);
    }
}

// ==========================================
// INITIALIZE APPLICATION
// ==========================================

async function initializeApp() {
    showPage("home");

    const searchInput = document.getElementById("searchInput");
    const categoryFilter = document.getElementById("categoryFilter");

    if (searchInput) {
        searchInput.addEventListener("input", displayEvents);
    }

    if (categoryFilter) {
        categoryFilter.addEventListener("change", displayEvents);
    }

    try {
        const result = await apiRequest("/api/me");

        if (result.user) {
            currentUser = result.user;

            if (currentUser.role === "organiser") {
                showPage("organiserDashboard");
            } else {
                showPage("studentDashboard");
            }
        } else {
            await loadEvents();
        }

    } catch (error) {
        console.error("Initialization error:", error);
        await loadEvents();
    }
}

document.addEventListener("DOMContentLoaded", initializeApp);
