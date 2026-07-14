/**
 * WonderPlan — Frontend Application JavaScript
 * IBM Watsonx.ai + Granite | Flask Backend
 */

"use strict";

/* ── Utility: Simple Markdown → HTML ────────────────────────────────────── */
function markdownToHtml(text) {
  return text
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/^## (.+)$/gm,  '<h2>$1</h2>')
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g,     '<em>$1</em>')
    .replace(/`(.+?)`/g,       '<code>$1</code>')
    .replace(/^\s*[-•]\s+(.+)$/gm, '<li>$1</li>')
    .replace(/(<li>[\s\S]+?<\/li>)/g, '<ul>$1</ul>')
    .replace(/<\/ul>\s*<ul>/g, '')
    .replace(/\n{2,}/g, '</p><p>')
    .replace(/^(?!<[hup])(.*\S.*)$/gm, (m) => {
      if (!m.startsWith('<')) return '<p>' + m + '</p>';
      return m;
    })
    .replace(/<p><\/p>/g, '');
}

/* ── Dark mode fixed ─────────────────────────────────────────────────────── */
document.documentElement.setAttribute("data-theme", "dark");

/* ── Navbar scroll effect ────────────────────────────────────────────────── */
window.addEventListener("scroll", () => {
  document.getElementById("mainNav").classList.toggle("scrolled", window.scrollY > 30);
});

/* ── CSS AOS (Animate on Scroll) ─────────────────────────────────────────── */
function initAOS() {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(e => { if (e.isIntersecting) e.target.classList.add("aos-animate"); });
  }, { threshold: 0.1 });
  document.querySelectorAll("[data-aos]").forEach(el => observer.observe(el));
}

/* ══════════════════════════════════════════════════════════════════════════
   CHAT MODULE
   ══════════════════════════════════════════════════════════════════════════ */
const chatMessages    = document.getElementById("chatMessages");
const chatInput       = document.getElementById("chatInput");
const sendBtn         = document.getElementById("sendBtn");
const typingIndicator = document.getElementById("typingIndicator");
const clearChatBtn    = document.getElementById("clearChatBtn");

/** Auto-resize textarea */
chatInput.addEventListener("input", function () {
  this.style.height = "auto";
  this.style.height = Math.min(this.scrollHeight, 120) + "px";
});

/** Send on Enter (Shift+Enter = newline) */
chatInput.addEventListener("keydown", e => {
  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); }
});

sendBtn.addEventListener("click", sendMessage);

function addMessage(text, role, time) {
  const isUser = role === "user";
  const div = document.createElement("div");
  div.className = `message ${isUser ? "user-message" : "bot-message"}`;

  const avatar = `<div class="msg-avatar">${isUser ? "👤" : "🤖"}</div>`;
  const content = isUser
    ? `<p>${text.replace(/\n/g, "<br>")}</p><span class="msg-time">${time}</span>`
    : markdownToHtml(text) + `<span class="msg-time">${time}</span>`;

  div.innerHTML = isUser
    ? `${avatar}<div class="msg-bubble">${content}</div>`.replace(avatar, '') +
      `<div class="msg-bubble">${content}</div>` + avatar
    : `${avatar}<div class="msg-bubble">${content}</div>`;

  // Fix: rebuild correctly
  div.innerHTML = "";
  const avatarEl = document.createElement("div");
  avatarEl.className = "msg-avatar";
  avatarEl.textContent = isUser ? "👤" : "🤖";

  const bubbleEl = document.createElement("div");
  bubbleEl.className = "msg-bubble";
  if (isUser) {
    bubbleEl.innerHTML = `<p>${text.replace(/\n/g, "<br>")}</p><span class="msg-time">${time}</span>`;
  } else {
    bubbleEl.innerHTML = markdownToHtml(text) + `<span class="msg-time">${time}</span>`;
  }

  if (isUser) {
    div.appendChild(bubbleEl);
    div.appendChild(avatarEl);
  } else {
    div.appendChild(avatarEl);
    div.appendChild(bubbleEl);
  }

  chatMessages.appendChild(div);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

async function sendMessage() {
  const text = chatInput.value.trim();
  if (!text) return;

  const now = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  addMessage(text, "user", now);
  chatInput.value = "";
  chatInput.style.height = "auto";
  sendBtn.disabled = true;

  typingIndicator.classList.remove("d-none");
  chatMessages.scrollTop = chatMessages.scrollHeight;

  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: text })
    });
    const data = await res.json();
    typingIndicator.classList.add("d-none");
    addMessage(data.response || "Sorry, I couldn't get a response.", "bot", data.timestamp || now);
  } catch (err) {
    typingIndicator.classList.add("d-none");
    addMessage("⚠️ Network error. Please check if the server is running.", "bot", now);
  } finally {
    sendBtn.disabled = false;
    chatInput.focus();
  }
}

function sendQuick(text) {
  chatInput.value = text;
  sendMessage();
}
window.sendQuick = sendQuick;

clearChatBtn.addEventListener("click", async () => {
  if (!confirm("Clear the conversation?")) return;
  await fetch("/api/clear-chat", { method: "POST" });
  chatMessages.innerHTML = `
    <div class="message bot-message">
      <div class="msg-avatar">🤖</div>
      <div class="msg-bubble">
        <p>Conversation cleared! I'm ready to help you plan your next adventure. 🌍✈️</p>
        <span class="msg-time">Now</span>
      </div>
    </div>`;
});

/* ══════════════════════════════════════════════════════════════════════════
   TRIP PLANNER MODULE
   ══════════════════════════════════════════════════════════════════════════ */
document.getElementById("generatePlanBtn").addEventListener("click", generatePlan);

async function generatePlan() {
  const destination  = document.getElementById("planDestination").value.trim();
  const days         = parseInt(document.getElementById("planDays").value) || 7;
  const budget       = document.getElementById("planBudget").value;
  const travelStyle  = document.getElementById("planStyle").value;

  if (!destination) {
    alert("Please enter a destination first!");
    return;
  }

  const output  = document.getElementById("planOutput");
  const loading = document.getElementById("planLoading");
  const btn     = document.getElementById("generatePlanBtn");

  btn.disabled = true;
  loading.classList.remove("d-none");
  output.innerHTML = `<div class="text-center py-5"><div class="spinner-border text-primary" style="width:3rem;height:3rem;"></div><p class="mt-3 text-muted fw-semibold">✨ Crafting your ${days}-day ${destination} adventure...</p></div>`;

  try {
    const res  = await fetch("/api/generate-plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ destination, days, budget, travel_style: travelStyle })
    });
    const data = await res.json();
    loading.classList.add("d-none");

    if (data.error) {
      output.innerHTML = renderPlanError(data.error, data.raw);
    } else {
      output.innerHTML = renderPlan(data, destination, days, budget, travelStyle);
      activatePlanTabs();
    }
  } catch (err) {
    loading.classList.add("d-none");
    output.innerHTML = renderPlanError("Network error: " + err.message);
  } finally {
    btn.disabled = false;
  }
}

function renderPlanError(msg, raw) {
  return `
    <div class="text-center py-4">
      <div class="empty-icon">⚠️</div>
      <h5 class="mt-3">Could not generate plan</h5>
      <p class="text-muted">${msg}</p>
      ${raw ? `<details class="text-start mt-3"><summary class="small text-muted">Raw response</summary><pre class="small mt-2" style="max-height:200px;overflow:auto;">${raw}</pre></details>` : ""}
    </div>`;
}

function renderPlan(data, destination, days, budget, style) {
  const overview = data.overview || `Discover the wonders of ${destination} on this amazing ${days}-day journey.`;
  const itinerary = Array.isArray(data.itinerary) ? data.itinerary : [];
  const accommodation = Array.isArray(data.accommodation) ? data.accommodation : [];
  const budget_breakdown = data.budget_breakdown || {};
  const top_foods = Array.isArray(data.top_foods) ? data.top_foods : [];
  const transport = Array.isArray(data.transport) ? data.transport : [];
  const safety_tips = Array.isArray(data.safety_tips) ? data.safety_tips : [];
  const best_season = data.best_season || "Year-round";

  const tabs = ["itinerary", "accommodation", "food", "transport", "safety"];

  let html = `
    <div class="plan-header mb-4">
      <div class="d-flex align-items-start justify-content-between flex-wrap gap-2">
        <div>
          <h4 class="fw-bold mb-1">📍 ${destination}</h4>
          <div class="d-flex flex-wrap gap-2">
            <span class="mode-badge">📅 ${days} Days</span>
            <span class="mode-badge">💳 ${budget}</span>
            <span class="mode-badge">🎯 ${style}</span>
            <span class="mode-badge">🌤️ Best: ${best_season}</span>
          </div>
        </div>
      </div>
      <p class="mt-3 text-secondary">${overview}</p>
    </div>

    <div class="d-flex flex-wrap gap-2 mb-4" id="planTabs">
      <button class="plan-tab-btn active" data-tab="itinerary">🗓️ Itinerary</button>
      <button class="plan-tab-btn" data-tab="accommodation">🏨 Stay</button>
      <button class="plan-tab-btn" data-tab="food">🍽️ Food</button>
      <button class="plan-tab-btn" data-tab="transport">🚗 Transport</button>
      <button class="plan-tab-btn" data-tab="safety">🛡️ Safety</button>
    </div>

    <div id="planTabContent">`;

  // Itinerary Tab
  html += `<div class="plan-tab-pane" id="tab-itinerary">`;
  if (itinerary.length > 0) {
    itinerary.forEach((day, i) => {
      html += `
        <div class="itinerary-day">
          <div class="d-flex align-items-center gap-3 mb-2">
            <div class="day-number">${day.day || i + 1}</div>
            <strong>${day.title || "Day " + (i + 1)}</strong>
          </div>
          ${day.morning   ? `<div class="small mb-1"><strong>🌅 Morning:</strong> ${day.morning}</div>`   : ""}
          ${day.afternoon ? `<div class="small mb-1"><strong>☀️ Afternoon:</strong> ${day.afternoon}</div>` : ""}
          ${day.evening   ? `<div class="small mb-1"><strong>🌙 Evening:</strong> ${day.evening}</div>`   : ""}
          ${day.meals     ? `<div class="small mb-1 text-muted"><strong>🍽️ Meals:</strong> ${day.meals}</div>` : ""}
          ${day.tips      ? `<div class="small text-muted"><strong>💡 Tip:</strong> ${day.tips}</div>` : ""}
        </div>`;
    });
  } else {
    html += `<p class="text-muted">No itinerary data available. Try asking the AI chat for a detailed day-by-day plan!</p>`;
  }
  html += `</div>`;

  // Accommodation Tab
  html += `<div class="plan-tab-pane d-none" id="tab-accommodation">`;
  if (accommodation.length > 0) {
    accommodation.forEach(a => {
      const ratingStars = "⭐".repeat(Math.round(parseFloat(a.rating) || 3));
      html += `
        <div class="itinerary-day d-flex justify-content-between align-items-start flex-wrap gap-2">
          <div>
            <strong>🏨 ${a.name || "Hotel"}</strong>
            <div class="small text-muted">${a.type || "Hotel"} · ${ratingStars}</div>
          </div>
          <div class="text-end">
            <div class="bucket-cost">$${a.price_per_night || "—"}/night</div>
          </div>
        </div>`;
    });
  } else {
    html += `<p class="text-muted">Accommodation suggestions not available. Ask the AI chat for hotel recommendations!</p>`;
  }

  // Budget breakdown
  if (Object.keys(budget_breakdown).length > 0) {
    html += `<h6 class="fw-bold mt-4 mb-3">💰 Budget Breakdown</h6>`;
    const total = Object.values(budget_breakdown).reduce((a, b) => a + (parseFloat(b) || 0), 0);
    const colors = ["#4F6EF7","#a855f7","#10b981","#f59e0b","#ec4899","#06b6d4"];
    Object.entries(budget_breakdown).forEach(([cat, val], i) => {
      const pct = total > 0 ? Math.round((parseFloat(val) / total) * 100) : 0;
      html += `
        <div class="cost-bar-wrap">
          <div class="cost-label"><span>${cat}</span><span>$${val}</span></div>
          <div class="cost-bar"><div class="cost-bar-fill" style="width:${pct}%;background:${colors[i % colors.length]}"></div></div>
        </div>`;
    });
  }
  html += `</div>`;

  // Food Tab
  html += `<div class="plan-tab-pane d-none" id="tab-food">`;
  if (top_foods.length > 0) {
    html += `<h6 class="fw-bold mb-3">🍽️ Must-Try Local Foods</h6><div class="row g-3">`;
    top_foods.forEach(food => {
      const name = typeof food === "string" ? food : food.name || food;
      const desc = typeof food === "object" ? (food.description || food.desc || "") : "";
      html += `
        <div class="col-sm-6">
          <div class="itinerary-day">
            <strong>🍜 ${name}</strong>
            ${desc ? `<div class="small text-muted mt-1">${desc}</div>` : ""}
          </div>
        </div>`;
    });
    html += `</div>`;
  } else {
    html += `<p class="text-muted">Food recommendations not available. Ask the AI chat for local cuisine suggestions!</p>`;
  }
  html += `</div>`;

  // Transport Tab
  html += `<div class="plan-tab-pane d-none" id="tab-transport">`;
  if (transport.length > 0) {
    transport.forEach(t => {
      const name = typeof t === "string" ? t : t.mode || t.type || t;
      const desc = typeof t === "object" ? (t.description || t.details || "") : "";
      html += `<div class="itinerary-day"><strong>🚗 ${name}</strong>${desc ? `<div class="small text-muted mt-1">${desc}</div>` : ""}</div>`;
    });
  } else {
    html += `<p class="text-muted">Transport options not available. Ask the AI chat for getting around tips!</p>`;
  }
  html += `</div>`;

  // Safety Tab
  html += `<div class="plan-tab-pane d-none" id="tab-safety">`;
  if (safety_tips.length > 0) {
    safety_tips.forEach(tip => {
      html += `<div class="itinerary-day"><span class="me-2">🛡️</span>${tip}</div>`;
    });
  } else {
    html += `<p class="text-muted">Safety tips not available. Always check government travel advisories before your trip!</p>`;
  }
  html += `</div>`;

  html += `</div>`; // end planTabContent
  return html;
}

function activatePlanTabs() {
  document.querySelectorAll("#planTabs .plan-tab-btn").forEach(btn => {
    btn.addEventListener("click", function () {
      document.querySelectorAll("#planTabs .plan-tab-btn").forEach(b => b.classList.remove("active"));
      document.querySelectorAll(".plan-tab-pane").forEach(p => p.classList.add("d-none"));
      this.classList.add("active");
      document.getElementById("tab-" + this.dataset.tab)?.classList.remove("d-none");
    });
  });
}

/* ══════════════════════════════════════════════════════════════════════════
   BUCKET LIST MODULE
   ══════════════════════════════════════════════════════════════════════════ */
async function loadBucketList() {
  const grid = document.getElementById("bucketListGrid");
  try {
    const res  = await fetch("/api/bucket-list");
    const data = await res.json();
    grid.innerHTML = "";

    data.forEach((place, i) => {
      const col = document.createElement("div");
      col.className = "col-sm-6 col-lg-4 bucket-item";
      col.setAttribute("data-category", place.category);
      col.setAttribute("data-aos", "fade-up");
      col.setAttribute("data-aos-delay", (i % 3) * 100);

      col.innerHTML = `
        <div class="bucket-card">
          <div class="bucket-card-img">
            <span>${place.emoji}</span>
            <span class="bucket-category-badge">${place.category}</span>
          </div>
          <div class="bucket-card-body">
            <div class="bucket-title">${place.name}</div>
            <div class="bucket-country">📍 ${place.country}</div>
            <div class="bucket-desc">${place.description}</div>
            <div class="bucket-meta">
              <span class="bucket-rating">★ ${place.rating}</span>
              <span>🗓️ ${place.best_season}</span>
              <span class="bucket-cost">${place.avg_cost}</span>
            </div>
            <button class="btn btn-primary-custom btn-sm w-100 mt-3"
              onclick="sendQuick('Create a detailed travel plan for visiting ${place.name}, ${place.country}. What are the must-see spots, local food, and travel tips?')">
              ✈️ Plan This Trip
            </button>
          </div>
        </div>`;
      grid.appendChild(col);
    });

    // Re-init AOS after content loads
    setTimeout(initAOS, 100);
    initBucketFilters();
  } catch (err) {
    grid.innerHTML = `<div class="col-12 text-center py-4 text-muted">⚠️ Could not load destinations. ${err.message}</div>`;
  }
}

function initBucketFilters() {
  document.querySelectorAll("#bucketFilters .filter-btn").forEach(btn => {
    btn.addEventListener("click", function () {
      document.querySelectorAll("#bucketFilters .filter-btn").forEach(b => b.classList.remove("active"));
      this.classList.add("active");
      const filter = this.dataset.filter;
      document.querySelectorAll(".bucket-item").forEach(item => {
        if (filter === "all" || item.dataset.category === filter) {
          item.classList.remove("bucket-hidden");
        } else {
          item.classList.add("bucket-hidden");
        }
      });
    });
  });
}

/* ══════════════════════════════════════════════════════════════════════════
   COST CALCULATOR MODULE
   ══════════════════════════════════════════════════════════════════════════ */
let selectedBudget = "Mid-range";

document.querySelectorAll(".budget-btn").forEach(btn => {
  btn.addEventListener("click", function () {
    document.querySelectorAll(".budget-btn").forEach(b => b.classList.remove("active"));
    this.classList.add("active");
    selectedBudget = this.dataset.level;
  });
});

document.getElementById("calculateCostBtn").addEventListener("click", calculateCost);

async function calculateCost() {
  const destination = document.getElementById("costDestination").value.trim();
  const days        = parseInt(document.getElementById("costDays").value) || 10;
  const travelers   = parseInt(document.getElementById("costTravelers").value) || 2;

  if (!destination) { alert("Please enter a destination!"); return; }

  const output = document.getElementById("costOutput");
  const btn    = document.getElementById("calculateCostBtn");
  btn.disabled = true;

  output.innerHTML = `<div class="text-center py-5"><div class="spinner-border text-primary"></div><p class="mt-3 text-muted">Crunching the numbers...</p></div>`;

  try {
    const res  = await fetch("/api/calculate-cost", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ destination, days, travelers, budget: selectedBudget })
    });
    const data = await res.json();
    output.innerHTML = renderCostBreakdown(data);

    // Animate bars
    setTimeout(() => {
      document.querySelectorAll(".cost-bar-fill[data-width]").forEach(el => {
        el.style.width = el.dataset.width + "%";
      });
    }, 100);

  } catch (err) {
    output.innerHTML = `<div class="text-center py-4 text-muted">⚠️ Error: ${err.message}</div>`;
  } finally {
    btn.disabled = false;
  }
}

function renderCostBreakdown(d) {
  const bd = d.budget_breakdown || {};
  const total = Object.values(bd).reduce((a, b) => a + b, 0);
  const colors = { accommodation: "#4F6EF7", food: "#10b981", transport: "#f59e0b", activities: "#ec4899", misc: "#8b5cf6" };

  const barHtml = Object.entries(bd).map(([cat, val]) => {
    const pct  = total > 0 ? Math.round((val / total) * 100) : 0;
    const col  = colors[cat] || "#4F6EF7";
    return `
      <div class="cost-bar-wrap">
        <div class="cost-label">
          <span class="text-capitalize">${cat}</span>
          <span class="fw-semibold">$${val.toLocaleString()}</span>
        </div>
        <div class="cost-bar">
          <div class="cost-bar-fill" data-width="${pct}" style="width:0%;background:${col}"></div>
        </div>
      </div>`;
  }).join("");

  return `
    <div class="cost-summary-card">
      <div class="small opacity-75 mb-1">Grand Total (${d.travelers} traveler${d.travelers > 1 ? "s" : ""})</div>
      <div class="cost-big-number">$${d.grand_total.toLocaleString()}</div>
      <div class="small opacity-75 mt-1">${d.days} days · ${d.budget_level} · ${d.currency}</div>
    </div>

    <div class="row g-3 mb-4">
      <div class="col-6">
        <div class="itinerary-day text-center">
          <div class="small text-muted">Per Person Total</div>
          <div class="fw-bold fs-5 text-primary">$${d.total_per_person.toLocaleString()}</div>
        </div>
      </div>
      <div class="col-6">
        <div class="itinerary-day text-center">
          <div class="small text-muted">Daily Per Person</div>
          <div class="fw-bold fs-5" style="color:var(--accent-green)">$${d.daily_per_person.toLocaleString()}</div>
        </div>
      </div>
      <div class="col-6">
        <div class="itinerary-day text-center">
          <div class="small text-muted">Flights (est.)</div>
          <div class="fw-bold fs-5" style="color:var(--accent-orange)">$${(d.flight_estimate_per_person * d.travelers).toLocaleString()}</div>
        </div>
      </div>
      <div class="col-6">
        <div class="itinerary-day text-center">
          <div class="small text-muted">Ground Costs</div>
          <div class="fw-bold fs-5" style="color:var(--accent-purple)">$${d.total_all_travelers.toLocaleString()}</div>
        </div>
      </div>
    </div>

    <h6 class="fw-bold mb-3">📊 Expense Breakdown (per person)</h6>
    ${barHtml}

    <div class="mode-tip mt-3">
      <i class="bi bi-info-circle me-1"></i>
      <small>${d.note}</small>
    </div>

    <button class="btn btn-primary-custom w-100 mt-3"
      onclick="sendQuick('I am planning a ${d.days}-day ${d.budget_level.toLowerCase()} trip to ${d.destination} for ${d.travelers} people. My estimated budget is $${d.grand_total.toLocaleString()}. Give me money-saving tips and value-for-money accommodation options.')">
      💬 Get AI Budget Tips
    </button>`;
}

/* ══════════════════════════════════════════════════════════════════════════
   TRAVEL MODES MODULE
   ══════════════════════════════════════════════════════════════════════════ */
async function loadTravelModes() {
  const grid = document.getElementById("modesGrid");
  try {
    const res  = await fetch("/api/travel-modes");
    const data = await res.json();
    grid.innerHTML = "";

    data.forEach((m, i) => {
      const ecoFilled = m.eco_score || 5;
      const ecoDots = Array.from({ length: 10 }, (_, j) =>
        `<div class="eco-dot ${j < ecoFilled ? "filled" : ""}"></div>`
      ).join("");

      const col = document.createElement("div");
      col.className = "col-sm-6 col-xl-3";
      col.setAttribute("data-aos", "fade-up");
      col.setAttribute("data-aos-delay", (i % 4) * 75);

      col.innerHTML = `
        <div class="mode-card">
          <div class="mode-icon">${m.mode.split(" ")[0]}</div>
          <h6 class="fw-bold mb-1">${m.mode.substring(m.mode.indexOf(" ") + 1)}</h6>
          <div class="d-flex flex-wrap gap-1 mb-2">
            <span class="mode-badge">⚡ ${m.speed}</span>
            <span class="mode-badge">🛋️ ${m.comfort}</span>
            <span class="mode-badge">💲 ${m.avg_cost_per_km}</span>
          </div>
          <div class="small text-muted mb-2"><strong>Best for:</strong> ${m.best_for}</div>
          <div class="small fw-semibold mb-1">Eco Score:</div>
          <div class="eco-dots mb-2">${ecoDots}</div>
          <div class="mode-tip">💡 ${m.tips}</div>
        </div>`;
      grid.appendChild(col);
    });

    setTimeout(initAOS, 100);
  } catch (err) {
    grid.innerHTML = `<div class="col-12 text-center text-muted">⚠️ Could not load travel modes.</div>`;
  }
}

/* ══════════════════════════════════════════════════════════════════════════
   INIT
   ══════════════════════════════════════════════════════════════════════════ */
document.addEventListener("DOMContentLoaded", () => {
  initAOS();
  loadBucketList();
  loadTravelModes();

  // Scroll to section via navbar
  document.querySelectorAll("a[href^='#']").forEach(a => {
    a.addEventListener("click", e => {
      const target = document.querySelector(a.getAttribute("href"));
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: "smooth", block: "start" });
        // Close mobile nav
        const nav = document.querySelector(".navbar-collapse");
        if (nav.classList.contains("show")) {
          document.querySelector(".navbar-toggler").click();
        }
      }
    });
  });
});
