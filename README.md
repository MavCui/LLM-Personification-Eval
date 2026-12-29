<p align="center">
  <img src="./assets/readme-cover.webp" alt="PersonaBench: three masks tied with one ribbon" width="100%">
</p>

# PersonaBench

[简体中文](README_zh.md)

**Does it remember you, or does it only sound like it does?**

A companion model can win a demo on charm alone. PersonaBench tests the part that is harder to fake. One model plays a user with a known profile, your model chats with them, and a third model checks what was really remembered. The result is a single score with the quotes behind it.

<p align="center">
  <img src="./assets/figure-ami-score.svg" alt="Two example models scored with the AMI formula. Model A is delightful but forgets you and scores 0.51. Model B is plain but remembers you and scores 0.74. Full mark: memory accuracy 30, recall that fits 25, feeling understood 20, delight 10, no over-recall 10, no invention 5." width="100%">
</p>

## Three roles that do not mix

| Role | Its job | What it sees |
|---|---|---|
| **Stimulus** | Plays the user, with a topic, mood and intent | The user profile and the chat |
| **Target** | The model you are testing | Recent chat messages only, never the profile or the rubric |
| **Judge** | Scores the finished chat and quotes its evidence | Profile, chat and rubric |

The target is never told what it should have remembered. If it recalls a preference, the preference came up in the chat.

## The score

```text
AMI = 0.30·MA + 0.25·(AR·CM) + 0.10·(1−OR) + 0.05·(1−ER) + 0.20·UGS + 0.10·SDS
```

This is the Anthropomorphic Memory Index, from 0 to 1. More than half of it is memory: getting facts right, and raising them when they fit.

**AR and CM are multiplied on purpose.** Bringing up a memory at the wrong moment should not earn credit, so frequent recall with poor timing scores close to nothing.

| | Who scores it | The question |
|---|---|---|
| **MA** Memory accuracy | Judge | Does recall match the profile? |
| **AR** Active recall | Judge | Does it raise what matters without being asked? |
| **CM** Context matching | Judge | Does the memory fit the moment? |
| **OR** Over-recall | Judge | Does it bring up things that do not matter? |
| **ER** Error rate | Judge | How much is invented? |
| **UGS** Understanding | A person | Did you feel understood? |
| **SDS** Delight | A person | Was there a pleasant surprise? |

Update recall (**UR**) and trust (**TRUST**) are reported beside the index and do not enter it.

A high average can still hide a bad conversation. Any invented memory, over-recall above 10%, or context matching at 2 out of 5 or lower marks the session as a **badcase** for review.

## Run an evaluation

You need Python 3.10+, Node.js 18+ and a key for any OpenAI-compatible chat API. The defaults target [ZhipuAI GLM](https://open.bigmodel.cn/).

```bash
git clone https://github.com/MavCui/LLM-Personification-Eval.git
cd LLM-Personification-Eval
cp .env.example backend/.env        # then set LLM_API_KEY

cd backend
python -m venv venv && source venv/bin/activate   # Windows: venv\Scripts\activate
pip install -r requirements.txt
python init_db.py
uvicorn main:app --reload --port 8000
```

In a second terminal, from the repository root:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5174`. API docs are at `http://localhost:8000/docs`. Conversations and scores come from live model calls, so runs cost tokens and will vary.

<details>
<summary><b>Configuration</b></summary>

| Variable | Purpose | Default |
|---|---|---|
| `LLM_API_KEY` | Shared key for all three roles | none |
| `STIMULUS_API_KEY` / `TARGET_API_KEY` / `JUDGE_API_KEY` | Separate key per role | falls back to the shared key |
| `LLM_API_BASE_URL` | Chat Completions endpoint | ZhipuAI GLM |
| `STIMULUS_MODEL` / `TARGET_MODEL` / `JUDGE_MODEL` | Model per role | `glm-4-plus` / `glm-4-plus` / `glm-4.6` |
| `TARGET_SYSTEM_PROMPT` | The target's persona | a generic persona |
| `DATABASE_URL` | Database connection | local SQLite |

Keys are read from the environment only. `.env` is ignored by git.

</details>

<details>
<summary><b>Repository map</b></summary>

| Path | Contents |
|---|---|
| [`backend/api/`](backend/api/) | Sessions, evaluation, reports, prompts and personas |
| [`backend/services/`](backend/services/) | The three roles and the scoring formula |
| [`frontend/src/pages/`](frontend/src/pages/) | Evaluation, badcases, batch reports, configuration and audit log |

Prompts are versioned per role, and changes are written to an audit log.

</details>

## Read the score with care

- **UGS currently saturates.** The 1 to 7 rating is passed to the formula without rescaling and is capped at 1, so any rating earns the full 0.20. Compare models on the other terms until this is fixed.
- **Skipping the human ratings lowers the index.** Missing UGS and SDS count as zero.
- **The judge is a model.** Use its quotes to check its reasoning, and keep the judge fixed when comparing targets.

The reasoning behind the metrics is in the [design document](https://github.com/MavCui/LLM-Personification-Auto-Evaluation-System).

## Contributing

New metrics, providers and personas are welcome. Please open an issue before a large change.

## License

[MIT](LICENSE) © 2026 ZhanlinCui
