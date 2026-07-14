# ✈️ WanderlustAI — AI Travel Planner

**An AI-powered travel planning web application built with Python Flask and IBM Watsonx.ai Granite models.**

[![Python](https://img.shields.io/badge/Python-3.9+-blue?logo=python)](https://python.org)
[![Flask](https://img.shields.io/badge/Flask-3.0-black?logo=flask)](https://flask.palletsprojects.com)
[![IBM Watsonx](https://img.shields.io/badge/IBM-Watsonx.ai-blue?logo=ibm)](https://ibm.com/watsonx)
[![Bootstrap](https://img.shields.io/badge/Bootstrap-5.3-purple?logo=bootstrap)](https://getbootstrap.com)

---

## 🌟 Features

| Feature | Description |
|---|---|
| 💬 **AI Chat Planner** | Conversational travel assistant powered by IBM Granite LLM |
| 🗺️ **Trip Dashboard** | Auto-generated day-by-day itineraries with tabs |
| 🌟 **Bucket List** | 12 curated world-class destinations with filters |
| 💰 **Cost Calculator** | Budget breakdowns: Budget / Mid-range / Luxury |
| 🧭 **Travel Modes** | Compare transport by speed, comfort, eco-score |
| 🌙 **Dark Mode** | Full dark/light theme toggle with persistence |
| 📱 **Mobile Responsive** | Works perfectly on all screen sizes |
| 🤖 **AGENT_INSTRUCTIONS** | Customize AI tone, food, safety, and scenery rules |

---

## 🏗️ Project Structure

```
travel-planner-ai/
├── app.py                  # Flask backend + Watsonx.ai integration + AGENT_INSTRUCTIONS
├── requirements.txt        # Python dependencies
├── .env.example            # Environment template (copy to .env)
├── templates/
│   └── index.html          # Main responsive HTML page
└── static/
    ├── css/
    │   └── style.css       # Full CSS with dark mode + animations
    └── js/
        └── app.js          # Chat, planner, bucket list, cost calc JS
```

---

## 🗺️ Begin Your Journey — Setup Guide

> Your AI travel companion is just 4 steps away. Let's get you packed and ready.

### 🧳 Step 1 — Unpack the Project

```bash
# Navigate into the project folder
cd travel-planner-ai

# Create a virtual environment (keeps things tidy)
python -m venv venv

# Board the environment (Windows)
venv\Scripts\activate

# Board the environment (Mac/Linux)
source venv/bin/activate
```

### 📦 Step 2 — Load Your Supplies

```bash
pip install -r requirements.txt
```

### 🔑 Step 3 — Get Your Travel Credentials (IBM Watsonx.ai)

WonderPlan runs on IBM Granite AI — you'll need two things:

| Credential | Where to get it |
|---|---|
| `WATSONX_API_KEY` | [IBM Cloud → IAM → API Keys](https://cloud.ibm.com/iam/apikeys) — click **Create** |
| `WATSONX_PROJECT_ID` | [Watsonx.ai Studio → Your Project → Manage → General](https://dataplatform.cloud.ibm.com) |
| `WATSONX_URL` | Your region: `us-south` / `eu-de` / `jp-tok` / `eu-gb` |

Create your `.env` file and fill it in:

```env
WATSONX_API_KEY=your_ibm_cloud_api_key_here
WATSONX_PROJECT_ID=your_watsonx_project_id_here
WATSONX_URL=https://us-south.ml.cloud.ibm.com
WATSONX_MODEL_ID=ibm/granite-3-3-8b-instruct
FLASK_SECRET_KEY=any_random_string_here
```

> 💡 No quotes needed around values. Paste them directly.

### ✈️ Step 4 — Launch WonderPlan

```bash
python app.py
```

Open your browser at: **http://localhost:5000** and start planning your next adventure!

---

## 🤖 Customizing the AI Agent

All agent behavior is controlled by the `AGENT_INSTRUCTIONS` section at the top of `app.py`:

```python
# ── AGENT CUSTOMIZATION ────────────────────────────────────────────────────
AGENT_NAME        = "WanderlustAI"       # Change the agent's name
AGENT_TONE        = "friendly, enthusiastic, and knowledgeable"

SAFETY_RULES = """
- Always mention travel insurance recommendations.
- Warn about visa/entry requirements.
...
"""

FOOD_PREFERENCES = """
- Suggest a balance of local street food and mid-range restaurants.
- Always include vegetarian options.
...
"""

SCENERY_STYLE = """
- Prioritize UNESCO World Heritage Sites.
- Include adventure and relaxation options.
...
"""

BUDGET_PHILOSOPHY = """
- Provide tiered estimates: Budget / Mid-range / Luxury.
...
"""

EXTRA_TRAITS = """
- Encourage sustainable tourism.
- Share fascinating cultural facts.
...
"""
```

Just edit these strings and restart the server — no other changes needed.

---

## 🧩 API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/chat` | Send message to Granite AI, get travel response |
| `POST` | `/api/generate-plan` | Generate full itinerary JSON |
| `POST` | `/api/calculate-cost` | Get cost estimate for trip |
| `GET`  | `/api/bucket-list` | Get 12 curated bucket-list destinations |
| `GET`  | `/api/travel-modes` | Get transport mode comparison data |
| `POST` | `/api/clear-chat` | Clear session conversation history |
| `GET`  | `/api/health` | Health check + config status |

### Example API Requests

**Chat:**
```bash
curl -X POST http://localhost:5000/api/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "Plan a 7-day trip to Japan on a mid-range budget"}'
```

**Generate Plan:**
```bash
curl -X POST http://localhost:5000/api/generate-plan \
  -H "Content-Type: application/json" \
  -d '{"destination":"Bali","days":5,"budget":"Budget","travel_style":"Beach & Relaxation"}'
```

**Calculate Cost:**
```bash
curl -X POST http://localhost:5000/api/calculate-cost \
  -H "Content-Type: application/json" \
  -d '{"destination":"Thailand","days":10,"travelers":2,"budget":"Mid-range"}'
```

---

## 🌐 Deployment

### Option A — Render (Free Tier)

1. Push code to GitHub (do NOT include `.env`).
2. Create a new **Web Service** on [render.com](https://render.com).
3. Set Build Command: `pip install -r requirements.txt`
4. Set Start Command: `gunicorn app:app --bind 0.0.0.0:$PORT`
5. Add all environment variables from `.env` in the Render dashboard.

### Option B — IBM Code Engine (Recommended for Watsonx)

```bash
# Install IBM Cloud CLI + Code Engine plugin
ibmcloud login
ibmcloud ce application create \
  --name wanderlust-ai \
  --image YOUR_DOCKER_IMAGE \
  --env-from-secret watsonx-secrets \
  --port 5000
```

### Option C — Docker

```bash
# Build image
docker build -t wanderlust-ai .

# Run with env file
docker run -p 5000:5000 --env-file .env wanderlust-ai
```

`Dockerfile` (create if needed):
```dockerfile
FROM python:3.11-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
EXPOSE 5000
CMD ["gunicorn", "app:app", "--bind", "0.0.0.0:5000", "--workers", "2"]
```

### Option D — Local Production

```bash
gunicorn app:app --bind 0.0.0.0:5000 --workers 2 --timeout 120
```

---

## 🔐 Security Notes

- ✅ API key stored in `.env` — never in code
- ✅ `.env` excluded from git via `.gitignore`
- ✅ `FLASK_SECRET_KEY` protects session cookies
- ✅ CORS configured via Flask-Cors
- ⚠️ For production, set `FLASK_DEBUG=false`
- ⚠️ Use HTTPS in production (Render/Code Engine handle this automatically)

---

## 🛠️ Supported IBM Granite Models

| Model ID | Speed | Quality | Cost |
|---|---|---|---|
| `ibm/granite-3-3-8b-instruct` | ⚡⚡⚡ | ⭐⭐⭐⭐⭐ | 💰💰 |
| `ibm/granite-3-8b-instruct` | ⚡⚡⚡ | ⭐⭐⭐⭐ | 💰💰 |
| `ibm/granite-3-2b-instruct` | ⚡⚡⚡⚡ | ⭐⭐⭐ | 💰 |

---

## 🤝 License

MIT License — free for personal and commercial use.

---

## 🙏 Built With

- **[IBM Watsonx.ai](https://ibm.com/watsonx)** — Enterprise AI Platform
- **[IBM Granite](https://www.ibm.com/granite)** — Foundation Model Family
- **[Flask](https://flask.palletsprojects.com)** — Python Web Framework
- **[Bootstrap 5](https://getbootstrap.com)** — CSS Framework
- **[Bootstrap Icons](https://icons.getbootstrap.com)** — Icon Library
