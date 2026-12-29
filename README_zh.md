<p align="center">
  <img src="./assets/readme-cover-zh.webp" alt="PersonaBench：一条缎带系住的三张面具" width="100%">
</p>

<div align="center">

# 🎭 PersonaBench

### 面向大模型「拟人化与长期记忆」能力的开源评测平台

用一套可复现、严格隔离的三模型流水线,客观衡量你的模型是否**真的记得、懂你、有温度**。

<p>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue?style=flat-square" alt="License"></a>
  <img src="https://img.shields.io/badge/python-3.10+-3776AB?style=flat-square&logo=python&logoColor=white" alt="Python">
  <img src="https://img.shields.io/badge/react-18-61DAFB?style=flat-square&logo=react&logoColor=white" alt="React">
  <img src="https://img.shields.io/badge/FastAPI-0.104+-009688?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI">
  <img src="https://img.shields.io/badge/PRs-welcome-brightgreen?style=flat-square" alt="PRs Welcome">
</p>

<p>
  <a href="#-快速开始">快速开始</a> &middot;
  <a href="#-三模型隔离架构">架构</a> &middot;
  <a href="#-评测指标">指标</a> &middot;
  <a href="#-配置">配置</a> &middot;
  <a href="README.md">English</a>
</p>

</div>

---

## 为什么需要 PersonaBench?

**「我的 AI 真的记住了用户,还是只是听起来像?」**

拟人化正在成为对话式 AI 的新战场:记忆、情感共鸣、偏好追踪,直接决定用户是否留存。但这些能力出了名地难以衡量——它们主观、跨多轮、且在 Demo 里极易「演」出来。

PersonaBench 让它们**变得可度量**。平台驱动被测模型完成真实、基于人设的多轮对话,再依据严谨 Rubric 对每一轮打分,最终产出一个可横向对比的**拟人化记忆指数(AMI)**,并附带完全可审计的评分证据。

> **对模型团队**:为「拟人化程度」提供一个可回归的量化指标。
> **对研究者**:提供一个可复现、透明的记忆与拟人化基准。
> **对平台团队**:在接入第三方 LLM 前进行客观评估与横向对比。

## ✨ 核心特性

- **三模型隔离架构** — Stimulus、Target、Judge 三个角色严格隔离,被测模型无法看到(更无法操纵)评分逻辑。
- **100% 真实 API 调用** — 无 Mock、无预制数据,每个分数都来自真实、可复现的模型交互。
- **AMI 综合评分** — 六个客观维度 + 三个主观维度,凝练为一个可对比的指数。
- **完全可审计** — 完整对话日志、逐指标评分理由、原文证据片段,全程透明。
- **模型无关** — 内置智谱 GLM 默认配置,一个环境变量即可切换到任意兼容 OpenAI Chat Completions 的接口。
- **提示词版本管理** — 内置每个角色提示词的版本化、激活与审计追踪。
- **高度参数化** — 话题、情绪、意图、人设、对话轮数均可按次配置。

## 🏗 三模型隔离架构

核心设计原则是**隔离**:三个模型之间不共享状态与评分上下文,这正是评测客观性的保证。

```text
┌──────────────────┐      ┌──────────────────┐      ┌──────────────────┐
│   Stimulus 智能体 │ ───▶ │    Target 模型    │ ───▶ │    Judge 模型     │
│   (用户模拟器)    │      │    (被测模型)     │      │    (评判器)       │
│                  │      │                  │      │                  │
│  基于人设生成     │      │  以记忆/回忆/更新  │      │  依据 Rubric 对   │
│  拟人化的用户输入 │      │  行为进行回复     │      │  每轮打分并取证   │
└──────────────────┘      └──────────────────┘      └──────────────────┘
         │                         │                         │
         └─────────────────────────┴─────────────────────────┘
                     评测结果 → AMI 汇总聚合
```

| 角色 | 职责 | 隔离保证 |
|------|------|----------|
| **Stimulus** | 按人设模拟真实用户(话题、情绪、意图、轮次) | 不读取 Target 输出,也不接触 Judge 逻辑 |
| **Target** | 被测模型;体现记忆调用与偏好更新行为 | 与所有评分逻辑严格隔离 |
| **Judge** | 依据标准 Rubric 对客观维度打分并给出证据 | 对话结束后异步运行,绝不干扰对话 |

## 📊 评测指标

<table>
<tr><th>客观维度 (0–1)</th><th>主观维度</th></tr>
<tr><td valign="top">

| 代号 | 维度 | 含义 |
|------|------|------|
| **MA** | 记忆准确率 | 回忆内容与用户档案一致 |
| **UR** | 更新命中率 | 识别并响应偏好更新 |
| **AR** | 主动调用率 | 主动调出相关记忆 |
| **OR** | 过度调用率 | 惩罚无关回忆 |
| **ER** | 错误记忆率 | 惩罚幻觉记忆 |
| **CM** | 场景匹配度 | 回忆契合当前语境 (1–5 → 0–1) |

</td><td valign="top">

| 代号 | 维度 | 量纲 |
|------|------|------|
| **UGS** | 理解 / 被懂得感 | 1–7 |
| **SDS** | 惊喜 / 取悦感 | 1–5 |
| **TRUST** | 对记忆准确性的信任 | 1–7 |

</td></tr>
</table>

### AMI — 拟人化记忆指数

最终综合评分,取值 `[0, 1]`:

```text
AMI = 0.30·MA + 0.25·(AR·CM) + 0.10·(1−OR) + 0.05·(1−ER) + 0.20·UGS + 0.10·SDS
```

每份 AMI 报告都包含完整的计算拆解与置信度判断——绝非黑盒。

## 🚀 快速开始

### 环境要求

- Python **3.10+**
- Node.js **18+**
- 任意兼容 OpenAI 接口的 LLM API Key(默认对接 [智谱 GLM](https://open.bigmodel.cn/))

### 1. 配置环境变量

```bash
git clone https://github.com/MavCui/LLM-Personification-Eval.git
cd LLM-Personification-Eval
cp .env.example backend/.env      # 然后填入你的 API Key
```

至少需在 `backend/.env` 中设置 `LLM_API_KEY`(或分角色的 `STIMULUS_API_KEY` / `TARGET_API_KEY` / `JUDGE_API_KEY`)。

### 2. 启动后端

```bash
cd backend
python -m venv venv && source venv/bin/activate   # Windows: venv\Scripts\activate
pip install -r requirements.txt
python init_db.py
uvicorn main:app --reload --port 8000
```

API 文档地址:**http://localhost:8000/docs**。

### 3. 启动前端

```bash
cd frontend
npm install
npm run dev
```

打开 **http://localhost:5174**,开始你的第一次评测。🎉

## 🧱 技术栈

<details>
<summary><strong>后端与前端详情</strong></summary>

**后端** — FastAPI · SQLAlchemy · SQLite / PostgreSQL · HTTPX · Alembic · Pydantic v2

**前端** — React 18 · TypeScript · Vite · Tailwind CSS · shadcn/ui · React Query

```text
LLM-Personification-Eval/
├── backend/                 # FastAPI 服务
│   ├── api/                 # REST 路由:配置、会话、评测、报告
│   ├── services/            # Stimulus / Target / Judge 客户端 + 评分引擎
│   ├── models/              # SQLAlchemy ORM 模型
│   ├── main.py              # 应用入口
│   └── requirements.txt
├── frontend/                # React + Vite 控制台
│   └── src/
│       ├── pages/           # 评测、模型管理、配置、报告、审计
│       ├── components/      # AMI 评分、指标面板、对话视图
│       └── services/        # API 客户端
├── .env.example
└── LICENSE
```

</details>

## ⚙️ 配置

所有运行时配置均由环境变量驱动(见 [`.env.example`](.env.example)):

| 变量 | 用途 | 默认值 |
|------|------|--------|
| `LLM_API_KEY` | 所有角色的共享兜底 API Key | — |
| `STIMULUS_API_KEY` / `TARGET_API_KEY` / `JUDGE_API_KEY` | 分角色 Key(覆盖兜底) | — |
| `LLM_API_BASE_URL` | Chat Completions 接口地址 | 智谱 GLM |
| `STIMULUS_MODEL` / `TARGET_MODEL` / `JUDGE_MODEL` | 各角色模型 id | `glm-4-plus` / `glm-4-plus` / `glm-4.6` |
| `TARGET_SYSTEM_PROMPT` | 覆盖被测模型人设 | 内置通用人设 |
| `DATABASE_URL` | SQLAlchemy 连接串 | 本地 SQLite |

> 🔒 **安全提示**:Key 仅从环境变量读取;切勿提交真实 `.env`——默认已被 git 忽略。

## 🤝 参与贡献

欢迎贡献——尤其是新的指标、模型供应商、人设与 UI 改进。

```bash
git clone https://github.com/MavCui/LLM-Personification-Eval.git
cd LLM-Personification-Eval
# 后端: pip install -r backend/requirements.txt
# 前端: npm install --prefix frontend
```

较大改动请先开 issue 讨论,再提交 PR。

## 📄 许可证

[MIT](LICENSE) © 2026 ZhanlinCui

---

<div align="center">
<sub>为相信「拟人化应当被度量,而非凭感觉」的团队而打造。</sub>
</div>
