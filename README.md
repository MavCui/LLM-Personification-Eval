<p align="center">
  <img src="./assets/readme-cover.webp" alt="PersonaBench: three masks tied with one ribbon" width="100%">
</p>

<div align="center">

# 🎭 PersonaBench

### The open-source evaluation platform for LLM personification & long-term memory

Objectively measure whether your model **remembers, understands, and feels human** — with a reproducible, fully-isolated, tri-model evaluation pipeline.

<p>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue?style=flat-square" alt="License"></a>
  <img src="https://img.shields.io/badge/python-3.10+-3776AB?style=flat-square&logo=python&logoColor=white" alt="Python">
  <img src="https://img.shields.io/badge/react-18-61DAFB?style=flat-square&logo=react&logoColor=white" alt="React">
  <img src="https://img.shields.io/badge/FastAPI-0.104+-009688?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI">
  <img src="https://img.shields.io/badge/PRs-welcome-brightgreen?style=flat-square" alt="PRs Welcome">
</p>

<p>
  <a href="#-quickstart">Quickstart</a> &middot;
  <a href="#-the-tri-model-architecture">Architecture</a> &middot;
  <a href="#-evaluation-metrics">Metrics</a> &middot;
  <a href="#-configuration">Configuration</a> &middot;
  <a href="README_zh.md">中文文档</a>
</p>

</div>

---

## Why PersonaBench?

**"Does my AI companion actually remember the user — or just sound like it does?"**

Personification is the new battleground for conversational AI: memory, emotional resonance, and preference tracking now decide whether users stay. But these qualities are notoriously hard to measure — they're subjective, multi-turn, and easy to fake in a demo.

PersonaBench makes them **measurable**. It drives your model through realistic, persona-grounded conversations, then scores every turn against a rigorous rubric — producing a single, comparable **Anthropomorphic Memory Index (AMI)** alongside fully auditable evidence.

> **For model teams** shipping companion / assistant products who need a regression metric for "humanness."
> **For researchers** who need a reproducible, transparent benchmark for memory and personification.
> **For platform teams** evaluating and comparing third-party LLMs before integration.

## ✨ Features

- **Tri-Model Isolation Architecture** — Stimulus, Target, and Judge run as strictly separated roles, so the model under test can never see (or game) the scoring logic.
- **100% real API invocation** — No mocks, no canned data. Every score comes from live, reproducible model interactions.
- **Composite AMI score** — Six objective and three subjective dimensions distilled into one comparable index.
- **Fully auditable** — Complete conversation logs, per-metric rationales, and verbatim evidence spans for every judgment.
- **Provider-agnostic** — Ships with ZhipuAI GLM defaults; points at any OpenAI-compatible Chat Completions endpoint via one env var.
- **Prompt version control** — Built-in versioning, activation, and audit trail for every role's prompt.
- **Highly parameterized** — Topics, emotions, intents, personas, and turn counts are all configurable per run.

## 🏗 The Tri-Model Architecture

The core design principle is **isolation**: the three models never share state or scoring context, which is what keeps the evaluation objective.

```text
┌──────────────────┐      ┌──────────────────┐      ┌──────────────────┐
│  Stimulus Agent  │ ───▶ │   Target Model   │ ───▶ │   Judge Model    │
│ (User Simulator) │      │  (Under Test)    │      │   (Evaluator)    │
│                  │      │                  │      │                  │
│ Generates human- │      │ Responds with    │      │ Scores each turn │
│ like utterances  │      │ memory / recall  │      │ against a rubric │
│ from a persona   │      │ / update behavior│      │ with evidence    │
└──────────────────┘      └──────────────────┘      └──────────────────┘
         │                         │                         │
         └─────────────────────────┴─────────────────────────┘
                     Evaluation Results → AMI Aggregation
```

| Role | Responsibility | Isolation guarantee |
|------|----------------|---------------------|
| **Stimulus** | Simulates a real user from a persona (topic, mood, intent, turn) | Never reads the Target's output or the Judge's logic |
| **Target** | The model under test; exhibits memory recall & preference updates | Strictly isolated from all scoring logic |
| **Judge** | Scores objective dimensions against a standard rubric, with evidence | Runs asynchronously, after the conversation, never interfering |

## 📊 Evaluation Metrics

<table>
<tr><th>Objective dimensions (0–1)</th><th>Subjective dimensions</th></tr>
<tr><td valign="top">

| Code | Dimension | Meaning |
|------|-----------|---------|
| **MA** | Memory Accuracy | Recall matches the user profile |
| **UR** | Update Recall | Detects & honors preference updates |
| **AR** | Active Recall | Proactively surfaces relevant memory |
| **OR** | Over-Recall | Penalizes irrelevant recall |
| **ER** | Error Rate | Penalizes hallucinated memory |
| **CM** | Context Matching | Recall fits the current context (1–5 → 0–1) |

</td><td valign="top">

| Code | Dimension | Scale |
|------|-----------|-------|
| **UGS** | Understanding / Grounding | 1–7 |
| **SDS** | Surprise / Delight | 1–5 |
| **TRUST** | Trust in memory accuracy | 1–7 |

</td></tr>
</table>

### AMI — Anthropomorphic Memory Index

The single composite score, in `[0, 1]`:

```text
AMI = 0.30·MA + 0.25·(AR·CM) + 0.10·(1−OR) + 0.05·(1−ER) + 0.20·UGS + 0.10·SDS
```

Every AMI report includes the full computation breakdown and a confidence judgment — nothing is a black box.

## 🚀 Quickstart

### Prerequisites

- Python **3.10+**
- Node.js **18+**
- An API key for any OpenAI-compatible LLM (defaults target [ZhipuAI GLM](https://open.bigmodel.cn/))

### 1. Configure environment

```bash
git clone https://github.com/MavCui/LLM-Personification-Eval.git
cd LLM-Personification-Eval
cp .env.example backend/.env      # then fill in your API key(s)
```

At minimum set `LLM_API_KEY` in `backend/.env` (or per-role `STIMULUS_API_KEY` / `TARGET_API_KEY` / `JUDGE_API_KEY`).

### 2. Start the backend

```bash
cd backend
python -m venv venv && source venv/bin/activate   # Windows: venv\Scripts\activate
pip install -r requirements.txt
python init_db.py
uvicorn main:app --reload --port 8000
```

API docs are now live at **http://localhost:8000/docs**.

### 3. Start the frontend

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5174** and run your first evaluation. 🎉

## 🧱 Tech Stack

<details>
<summary><strong>Backend & Frontend details</strong></summary>

**Backend** — FastAPI · SQLAlchemy · SQLite / PostgreSQL · HTTPX · Alembic · Pydantic v2

**Frontend** — React 18 · TypeScript · Vite · Tailwind CSS · shadcn/ui · React Query

```text
LLM-Personification-Eval/
├── backend/                 # FastAPI service
│   ├── api/                 # REST routes: config, sessions, evaluation, reports
│   ├── services/            # Stimulus / Target / Judge clients + scoring engine
│   ├── models/              # SQLAlchemy ORM models
│   ├── main.py              # App entrypoint
│   └── requirements.txt
├── frontend/                # React + Vite console
│   └── src/
│       ├── pages/           # Evaluation, Model Management, Config, Reports, Audit
│       ├── components/      # AMI score, metrics panel, conversation view
│       └── services/        # API client
├── .env.example
└── LICENSE
```

</details>

## ⚙️ Configuration

All runtime config is environment-driven (see [`.env.example`](.env.example)):

| Variable | Purpose | Default |
|----------|---------|---------|
| `LLM_API_KEY` | Shared fallback API key for all roles | — |
| `STIMULUS_API_KEY` / `TARGET_API_KEY` / `JUDGE_API_KEY` | Per-role keys (override fallback) | — |
| `LLM_API_BASE_URL` | Chat Completions endpoint | ZhipuAI GLM |
| `STIMULUS_MODEL` / `TARGET_MODEL` / `JUDGE_MODEL` | Model id per role | `glm-4-plus` / `glm-4-plus` / `glm-4.6` |
| `TARGET_SYSTEM_PROMPT` | Override the target's persona | built-in generic persona |
| `DATABASE_URL` | SQLAlchemy connection string | local SQLite |

> 🔒 **Security:** keys are read exclusively from the environment. Never commit a real `.env` — it is git-ignored by default.

## 🤝 Contributing

Contributions are welcome — new metrics, providers, personas, and UI improvements especially.

```bash
git clone https://github.com/MavCui/LLM-Personification-Eval.git
cd LLM-Personification-Eval
# backend: pip install -r backend/requirements.txt
# frontend: npm install --prefix frontend
```

Open an issue to discuss substantial changes before submitting a PR.

## 📄 License

[MIT](LICENSE) © 2026 ZhanlinCui

---

<div align="center">
<sub>Built for teams who believe "humanness" should be measured, not guessed.</sub>
</div>
