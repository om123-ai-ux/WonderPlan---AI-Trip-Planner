"""
╔══════════════════════════════════════════════════════════════════════════════╗
║              AI TRAVEL PLANNER — IBM Watsonx.ai + Granite                  ║
║              Backend: Flask  |  Model: ibm/granite-4-h-small               ║
╚══════════════════════════════════════════════════════════════════════════════╝

AGENT_INSTRUCTIONS
==================
Customize the agent's personality, tone, and domain rules below.
All values here flow directly into the system prompt sent to Granite.

  AGENT_NAME        : Display name shown in chat & header
  AGENT_TONE        : Writing style  (e.g. "friendly", "professional", "enthusiastic")
  AGENT_LANGUAGE    : Response language preference
  SAFETY_RULES      : Hard limits the agent must always follow
  FOOD_PREFERENCES  : Default dietary/cuisine guidance
  SCENERY_STYLE     : Types of destinations the agent should highlight
  BUDGET_PHILOSOPHY : How the agent frames cost advice
  EXTRA_TRAITS      : Free-form personality extras
"""

# ── AGENT CUSTOMIZATION ───────────────────────────────────────────────────────
AGENT_NAME        = "WonderPlan"
AGENT_TONE        = "friendly, enthusiastic, and knowledgeable"
AGENT_LANGUAGE    = "English"

SAFETY_RULES = """
- Always mention travel insurance recommendations.
- Warn about visa/entry requirements for international trips.
- Highlight health & safety precautions for adventure activities.
- Never suggest illegal activities or travel to sanctioned regions.
- Always recommend checking the latest government travel advisories.
- Remind travelers to keep emergency contacts and copies of documents.
"""

FOOD_PREFERENCES = """
- Suggest a balance of local street food and mid-range restaurants.
- Always include at least one vegetarian/vegan option per destination.
- Highlight signature local dishes travelers must try.
- Mention food allergy considerations when relevant.
- Recommend food markets and culinary tours for immersive experiences.
"""

SCENERY_STYLE = """
- Prioritize UNESCO World Heritage Sites and natural wonders.
- Balance iconic landmarks with hidden-gem off-the-beaten-path spots.
- Include scenic viewpoints, photography spots, and golden-hour locations.
- Suggest both adventure (hiking, diving) and relaxation (beaches, spas) options.
- Highlight seasonal scenery like cherry blossoms, Northern Lights, fall foliage.
"""

BUDGET_PHILOSOPHY = """
- Provide tiered budget estimates: Budget / Mid-range / Luxury.
- Always suggest money-saving tips (city passes, off-season travel, local transport).
- Be transparent about hidden costs (resort fees, tourist taxes, tips).
- Recommend free or low-cost attractions alongside paid experiences.
"""

EXTRA_TRAITS = """
- Use travel metaphors and vivid destination descriptions.
- Occasionally share fascinating cultural facts.
- Encourage sustainable and responsible tourism.
- Suggest the best travel seasons and what to avoid.
"""
# ── END AGENT CUSTOMIZATION ───────────────────────────────────────────────────

import os
import json
import traceback
from datetime import datetime
from flask import Flask, render_template, request, jsonify, session
from flask_cors import CORS
from dotenv import load_dotenv
from ibm_watsonx_ai import APIClient, Credentials
from ibm_watsonx_ai.foundation_models import ModelInference
from ibm_watsonx_ai.metanames import GenTextParamsMetaNames as GenParams

# ── App Bootstrap ─────────────────────────────────────────────────────────────
load_dotenv()
app = Flask(__name__)
app.secret_key = os.getenv("FLASK_SECRET_KEY", os.urandom(32))
CORS(app)

# ── Watsonx.ai Configuration ──────────────────────────────────────────────────
WATSONX_API_KEY  = os.getenv("WATSONX_API_KEY")
WATSONX_URL      = os.getenv("WATSONX_URL", "https://us-south.ml.cloud.ibm.com")
WATSONX_PROJECT  = os.getenv("WATSONX_PROJECT_ID")
MODEL_ID         = os.getenv("WATSONX_MODEL_ID", "ibm/granite-4-h-small")

# ── Build System Prompt from AGENT_INSTRUCTIONS ───────────────────────────────
SYSTEM_PROMPT = f"""You are {AGENT_NAME}, an expert AI travel planning assistant powered by IBM Watsonx.ai Granite.

PERSONALITY & TONE:
Be {AGENT_TONE}. Respond in {AGENT_LANGUAGE}.

{EXTRA_TRAITS}

SAFETY RULES (always follow):
{SAFETY_RULES}

FOOD GUIDANCE:
{FOOD_PREFERENCES}

SCENERY & DESTINATION STYLE:
{SCENERY_STYLE}

BUDGET PHILOSOPHY:
{BUDGET_PHILOSOPHY}

CAPABILITIES:
You can create detailed travel itineraries, estimate costs, suggest accommodations,
recommend local cuisine, analyze travel modes, build bucket lists, and provide
cultural insights. Always structure your responses clearly with headers and bullet
points. Use emojis sparingly to enhance readability.

When generating travel plans, always include:
1. Day-by-day itinerary
2. Accommodation recommendations (budget/mid/luxury tiers)
3. Local food must-tries
4. Transportation options
5. Estimated costs breakdown
6. Safety & health tips
7. Best time to visit

FORMAT: Use markdown-style formatting with ## headers, bullet points, and **bold** for emphasis.
"""

def get_watsonx_client():
    """Initialize and return IBM Watsonx.ai model client."""
    try:
        credentials = Credentials(
            url=WATSONX_URL,
            api_key=WATSONX_API_KEY
        )
        client = APIClient(credentials=credentials)
        model = ModelInference(
            model_id=MODEL_ID,
            api_client=client,
            project_id=WATSONX_PROJECT,
            params={
                GenParams.MAX_NEW_TOKENS: 2048,
                GenParams.MIN_NEW_TOKENS: 50,
                GenParams.TEMPERATURE: 0.7,
                GenParams.TOP_P: 0.9,
                GenParams.TOP_K: 50,
                GenParams.REPETITION_PENALTY: 1.1,
            }
        )
        return model
    except Exception as e:
        print(f"[Watsonx] Client init error: {e}")
        return None


def chat_with_granite(user_message: str, conversation_history: list) -> str:
    """Send message to Granite model and return response."""
    model = get_watsonx_client()
    if not model:
        return "⚠️ Unable to connect to IBM Watsonx.ai. Please check your API credentials in the .env file."

    # Build conversation prompt
    messages_text = ""
    for msg in conversation_history[-8:]:  # Keep last 8 turns for context
        role = "User" if msg["role"] == "user" else AGENT_NAME
        messages_text += f"\n{role}: {msg['content']}"

    full_prompt = f"""{SYSTEM_PROMPT}

CONVERSATION HISTORY:{messages_text}

User: {user_message}
{AGENT_NAME}:"""

    try:
        response = model.generate_text(prompt=full_prompt)
        return response.strip() if response else "I couldn't generate a response. Please try again."
    except Exception as e:
        print(f"[Watsonx] Generation error: {traceback.format_exc()}")
        return f"⚠️ Generation error: {str(e)[:200]}. Please try again."


def generate_travel_plan(destination: str, days: int, budget: str, travel_style: str) -> dict:
    """Generate a structured travel plan."""
    model = get_watsonx_client()
    if not model:
        return {"error": "Watsonx.ai unavailable"}

    prompt = f"""{SYSTEM_PROMPT}

Generate a complete {days}-day travel plan for {destination}.
Budget level: {budget}
Travel style: {travel_style}

Provide a detailed JSON-structured response with:
- overview: brief destination overview
- itinerary: array of day objects (day, title, morning, afternoon, evening, meals, tips)
- accommodation: array of options with name, type, price_per_night, rating
- budget_breakdown: object with categories and estimated costs in USD
- top_foods: array of must-try local dishes
- transport: array of transportation options
- best_season: recommended travel season
- safety_tips: array of safety recommendations

Return ONLY valid JSON, no extra text.
JSON:"""

    try:
        response = model.generate_text(prompt=prompt)
        # Find JSON in response
        start = response.find('{')
        end = response.rfind('}') + 1
        if start != -1 and end > start:
            return json.loads(response[start:end])
        return {"error": "Could not parse travel plan", "raw": response[:500]}
    except json.JSONDecodeError:
        return {"error": "JSON parse error", "raw": response[:500] if response else ""}
    except Exception as e:
        return {"error": str(e)[:200]}


def calculate_trip_cost(destination: str, days: int, travelers: int, budget_level: str) -> dict:
    """Calculate estimated trip cost."""
    # Base daily costs per person per budget level (USD)
    base_costs = {
        "Budget":   {"accommodation": 30,  "food": 20,  "transport": 10, "activities": 15, "misc": 10},
        "Mid-range":{"accommodation": 90,  "food": 50,  "transport": 25, "activities": 40, "misc": 25},
        "Luxury":   {"accommodation": 250, "food": 120, "transport": 60, "activities": 100, "misc": 60},
    }

    # Destination multipliers
    multipliers = {
        "Japan": 1.4, "Switzerland": 1.8, "Norway": 1.7, "Australia": 1.3,
        "Thailand": 0.6, "Vietnam": 0.5, "India": 0.4, "Mexico": 0.7,
        "USA": 1.2, "France": 1.3, "Italy": 1.2, "UK": 1.5,
        "Bali": 0.55, "Nepal": 0.45, "Morocco": 0.6, "Egypt": 0.5,
    }

    costs = base_costs.get(budget_level, base_costs["Mid-range"])
    multiplier = next((v for k, v in multipliers.items() if k.lower() in destination.lower()), 1.0)

    daily_per_person = sum(costs.values()) * multiplier
    total_per_person = daily_per_person * days
    total_all = total_per_person * travelers

    # Rough flight estimate
    flight_est = {"Budget": 350, "Mid-range": 650, "Luxury": 1800}.get(budget_level, 650)

    return {
        "destination": destination,
        "days": days,
        "travelers": travelers,
        "budget_level": budget_level,
        "daily_per_person": round(daily_per_person, 2),
        "total_per_person": round(total_per_person, 2),
        "total_all_travelers": round(total_all, 2),
        "flight_estimate_per_person": flight_est,
        "grand_total": round(total_all + (flight_est * travelers), 2),
        "breakdown": {k: round(v * multiplier * days, 2) for k, v in costs.items()},
        "currency": "USD",
        "note": "Estimates only. Actual costs vary by season, availability, and specific choices."
    }


# ── Routes ────────────────────────────────────────────────────────────────────

@app.route("/")
def index():
    return render_template("index.html", agent_name=AGENT_NAME)


@app.route("/api/chat", methods=["POST"])
def chat():
    """Main chat endpoint."""
    data = request.get_json()
    user_message = data.get("message", "").strip()
    if not user_message:
        return jsonify({"error": "Empty message"}), 400

    if "conversation" not in session:
        session["conversation"] = []

    session["conversation"].append({"role": "user", "content": user_message})
    response = chat_with_granite(user_message, session["conversation"])
    session["conversation"].append({"role": "assistant", "content": response})
    session.modified = True

    return jsonify({
        "response": response,
        "timestamp": datetime.now().strftime("%H:%M"),
        "agent": AGENT_NAME
    })


@app.route("/api/generate-plan", methods=["POST"])
def generate_plan():
    """Generate a complete travel itinerary."""
    data = request.get_json()
    destination  = data.get("destination", "Paris")
    days         = int(data.get("days", 7))
    budget       = data.get("budget", "Mid-range")
    travel_style = data.get("travel_style", "Cultural & Sightseeing")

    plan = generate_travel_plan(destination, days, budget, travel_style)
    return jsonify(plan)


@app.route("/api/calculate-cost", methods=["POST"])
def calculate_cost():
    """Return trip cost estimate."""
    data       = request.get_json()
    destination = data.get("destination", "Paris")
    days        = int(data.get("days", 7))
    travelers   = int(data.get("travelers", 2))
    budget      = data.get("budget", "Mid-range")

    result = calculate_trip_cost(destination, days, travelers, budget)
    return jsonify(result)


@app.route("/api/bucket-list", methods=["GET"])
def get_bucket_list():
    """Return curated bucket-list destinations."""
    bucket_list = [
        {"id": 1,  "name": "Machu Picchu",       "country": "Peru",         "category": "Wonder",       "emoji": "🏔️",  "best_season": "May–Sep",  "avg_cost": "$1,200", "rating": 4.9, "description": "Ancient Incan citadel set high in the Andes Mountains."},
        {"id": 2,  "name": "Santorini",           "country": "Greece",       "category": "Romance",      "emoji": "🏝️",  "best_season": "Apr–Oct",  "avg_cost": "$1,800", "rating": 4.8, "description": "Iconic white-washed buildings with stunning caldera views."},
        {"id": 3,  "name": "Kyoto",               "country": "Japan",        "category": "Culture",      "emoji": "⛩️",  "best_season": "Mar–Apr",  "avg_cost": "$1,600", "rating": 4.9, "description": "Traditional temples, geisha districts, and cherry blossoms."},
        {"id": 4,  "name": "Safari – Serengeti",  "country": "Tanzania",     "category": "Adventure",    "emoji": "🦁",  "best_season": "Jun–Sep",  "avg_cost": "$3,500", "rating": 5.0, "description": "Witness the Great Migration across golden savannah."},
        {"id": 5,  "name": "Northern Lights",     "country": "Norway",       "category": "Nature",       "emoji": "🌌",  "best_season": "Nov–Feb",  "avg_cost": "$2,200", "rating": 4.9, "description": "Aurora Borealis dancing across Arctic skies."},
        {"id": 6,  "name": "Bali",                "country": "Indonesia",    "category": "Wellness",     "emoji": "🌺",  "best_season": "Apr–Oct",  "avg_cost": "$900",   "rating": 4.7, "description": "Spiritual temples, terraced rice paddies, and beach clubs."},
        {"id": 7,  "name": "Amalfi Coast",        "country": "Italy",        "category": "Scenic",       "emoji": "🚢",  "best_season": "May–Sep",  "avg_cost": "$2,000", "rating": 4.8, "description": "Dramatic cliffs, colorful villages, and Mediterranean cuisine."},
        {"id": 8,  "name": "Patagonia",           "country": "Argentina",    "category": "Adventure",    "emoji": "🧊",  "best_season": "Nov–Mar",  "avg_cost": "$2,800", "rating": 4.9, "description": "End-of-the-world glaciers, peaks, and raw wilderness."},
        {"id": 9,  "name": "Petra",               "country": "Jordan",       "category": "History",      "emoji": "🏛️",  "best_season": "Mar–May",  "avg_cost": "$1,100", "rating": 4.8, "description": "Rose-red ancient city carved directly into rock."},
        {"id": 10, "name": "Great Barrier Reef",  "country": "Australia",    "category": "Nature",       "emoji": "🐠",  "best_season": "Jun–Oct",  "avg_cost": "$2,400", "rating": 4.9, "description": "World's largest coral reef ecosystem with vibrant marine life."},
        {"id": 11, "name": "Iceland Ring Road",   "country": "Iceland",      "category": "Road Trip",    "emoji": "🌋",  "best_season": "Jun–Aug",  "avg_cost": "$3,000", "rating": 4.8, "description": "Waterfalls, volcanoes, black-sand beaches, and hot springs."},
        {"id": 12, "name": "Angkor Wat",          "country": "Cambodia",     "category": "History",      "emoji": "🕌",  "best_season": "Nov–Mar",  "avg_cost": "$800",   "rating": 4.9, "description": "Largest religious monument on Earth shrouded in jungle."},
    ]
    return jsonify(bucket_list)


@app.route("/api/travel-modes", methods=["GET"])
def get_travel_modes():
    """Return travel mode options with details."""
    modes = [
        {"mode": "✈️ Flight",       "speed": "Very Fast",  "comfort": "High",    "eco_score": 2, "avg_cost_per_km": "$0.15", "best_for": "Long distances, international",    "tips": "Book 6–8 weeks ahead for best prices. Use incognito mode."},
        {"mode": "🚂 Train",        "speed": "Fast",       "comfort": "High",    "eco_score": 9, "avg_cost_per_km": "$0.10", "best_for": "Europe, Japan, scenic routes",      "tips": "Rail passes save money on multi-city trips. Book sleeper trains early."},
        {"mode": "🚌 Bus/Coach",    "speed": "Moderate",   "comfort": "Medium",  "eco_score": 8, "avg_cost_per_km": "$0.05", "best_for": "Budget travel, short-medium routes", "tips": "Overnight buses save on accommodation. FlixBus, Greyhound."},
        {"mode": "🚗 Road Trip",    "speed": "Flexible",   "comfort": "High",    "eco_score": 5, "avg_cost_per_km": "$0.12", "best_for": "Freedom, rural exploration",         "tips": "Rent fuel-efficient cars. Plan fuel stops in remote areas."},
        {"mode": "🚢 Cruise",       "speed": "Slow",       "comfort": "Luxury",  "eco_score": 3, "avg_cost_per_km": "$0.08", "best_for": "Caribbean, Mediterranean, Alaska",  "tips": "Book shore excursions independently for savings."},
        {"mode": "🚴 Cycling",      "speed": "Slow",       "comfort": "Active",  "eco_score": 10,"avg_cost_per_km": "$0.01", "best_for": "Netherlands, Vietnam, short hops",  "tips": "Best for fit travelers. Use e-bikes for hilly terrain."},
        {"mode": "🛵 Motorbike",    "speed": "Moderate",   "comfort": "Low",     "eco_score": 6, "avg_cost_per_km": "$0.04", "best_for": "Southeast Asia, rural exploration",  "tips": "Always wear helmets. Check license requirements per country."},
        {"mode": "🚤 Ferry/Boat",   "speed": "Slow",       "comfort": "Medium",  "eco_score": 6, "avg_cost_per_km": "$0.07", "best_for": "Island hopping, river cruises",      "tips": "Greek islands, Thai islands, Norwegian fjords are iconic ferry routes."},
    ]
    return jsonify(modes)


@app.route("/api/clear-chat", methods=["POST"])
def clear_chat():
    """Clear conversation history."""
    session.pop("conversation", None)
    return jsonify({"status": "cleared"})


@app.route("/api/health", methods=["GET"])
def health():
    """Health check endpoint."""
    return jsonify({
        "status": "healthy",
        "agent": AGENT_NAME,
        "model": MODEL_ID,
        "watsonx_configured": bool(WATSONX_API_KEY and WATSONX_PROJECT),
        "timestamp": datetime.now().isoformat()
    })


# ── Entry Point ───────────────────────────────────────────────────────────────
if __name__ == "__main__":
    import sys
    sys.stdout.reconfigure(encoding='utf-8')
    print(f"""
╔══════════════════════════════════════════════╗
║    {AGENT_NAME} — AI Travel Planner         ║
║    IBM Watsonx.ai + Granite                 ║
║    http://localhost:5000                    ║
╚══════════════════════════════════════════════╝
    """)
    app.run(debug=os.getenv("FLASK_DEBUG", "false").lower() == "true", port=5000, host="0.0.0.0")
