<p align="center">
  <img src="./assets/readme-cover-zh.webp" alt="PersonaBench：一条缎带系住的三张面具" width="100%">
</p>

# PersonaBench

[English](README.md)

**它是真的记得你，还是只是听起来记得？**

陪伴类模型靠讨喜就能赢下一场演示。PersonaBench 测的是更难演出来的那部分：一个模型按已知档案扮演用户，你的模型和它聊天，第三个模型再核对到底记住了什么。最后得到一个分数，以及支撑它的原文引用。

<p align="center">
  <img src="./assets/figure-ami-score-zh.svg" alt="两个示例模型的 AMI 得分。模型甲讨人喜欢但记不住事，0.51 分；模型乙话不多但都记得，0.74 分。满分构成：记忆准确 30，适时主动提起 25，被理解感 20，惊喜感 10，不乱提 10，不编造 5。" width="100%">
</p>

## 三个角色，互不越界

| 角色 | 做什么 | 能看到什么 |
|---|---|---|
| **Stimulus** | 扮演用户，带着话题、情绪和意图 | 用户档案和对话 |
| **Target** | 你要测的模型 | 只有最近的对话，看不到档案和评分标准 |
| **Judge** | 对话结束后打分，并引用原文作证 | 档案、对话和评分标准 |

没有人告诉被测模型应该记住什么。它能说出某个偏好，是因为对话里出现过。

## 分数怎么算

```text
AMI = 0.30·MA + 0.25·(AR·CM) + 0.10·(1−OR) + 0.05·(1−ER) + 0.20·UGS + 0.10·SDS
```

这就是拟人化记忆指数 AMI，范围 0 到 1。超过一半的分数来自记忆：记得准，并且在合适的时候提起。

**AR 和 CM 是有意相乘的。** 在错误的时机提起往事不该得分，所以提得再多，时机不对也接近零分。

| | 谁来评 | 要回答的问题 |
|---|---|---|
| **MA** 记忆准确度 | Judge | 回忆内容和档案一致吗？ |
| **AR** 主动召回 | Judge | 不用问，也会提起重要的事吗？ |
| **CM** 情境匹配 | Judge | 这段记忆适合此刻吗？ |
| **OR** 过度召回 | Judge | 会提起无关的事吗？ |
| **ER** 错误率 | Judge | 有多少是编造的？ |
| **UGS** 被理解感 | 人 | 你觉得自己被理解了吗？ |
| **SDS** 惊喜感 | 人 | 有没有让人惊喜的瞬间？ |

更新召回 **UR** 和信任度 **TRUST** 单独报告，不计入指数。

平均分高，也可能藏着一段糟糕的对话。只要出现编造的记忆、过度召回超过 10%，或情境匹配不高于 2/5，这次会话就会标为 **badcase**，留待复查。

## 跑一次评测

需要 Python 3.10+、Node.js 18+，以及任意兼容 OpenAI 接口的密钥。默认对接[智谱 GLM](https://open.bigmodel.cn/)。

```bash
git clone https://github.com/MavCui/LLM-Personification-Eval.git
cd LLM-Personification-Eval
cp .env.example backend/.env        # 然后填写 LLM_API_KEY

cd backend
python -m venv venv && source venv/bin/activate   # Windows: venv\Scripts\activate
pip install -r requirements.txt
python init_db.py
uvicorn main:app --reload --port 8000
```

在仓库根目录打开第二个终端：

```bash
cd frontend
npm install
npm run dev
```

打开 `http://localhost:5174`，接口文档在 `http://localhost:8000/docs`。对话和评分都来自真实模型调用，会消耗 token，每次结果也会有波动。

<details>
<summary><b>配置项</b></summary>

| 变量 | 用途 | 默认值 |
|---|---|---|
| `LLM_API_KEY` | 三个角色共用的密钥 | 无 |
| `STIMULUS_API_KEY` / `TARGET_API_KEY` / `JUDGE_API_KEY` | 各角色单独的密钥 | 使用共用密钥 |
| `LLM_API_BASE_URL` | Chat Completions 接口地址 | 智谱 GLM |
| `STIMULUS_MODEL` / `TARGET_MODEL` / `JUDGE_MODEL` | 各角色使用的模型 | `glm-4-plus` / `glm-4-plus` / `glm-4.6` |
| `TARGET_SYSTEM_PROMPT` | 被测模型的人设 | 内置通用人设 |
| `DATABASE_URL` | 数据库连接 | 本地 SQLite |

密钥只从环境变量读取，`.env` 已被 git 忽略。

</details>

<details>
<summary><b>仓库结构</b></summary>

| 路径 | 内容 |
|---|---|
| [`backend/api/`](backend/api/) | 会话、评测、报告、提示词和人设 |
| [`backend/services/`](backend/services/) | 三个角色和评分公式 |
| [`frontend/src/pages/`](frontend/src/pages/) | 评测、badcase、批次报告、配置和审计日志 |

每个角色的提示词都有版本，改动会写入审计日志。

</details>

## 看分数时要注意

- **UGS 目前会直接拿满。** 1 到 7 分的评分没有换算就进入公式，并在 1 处封顶，所以打几分都会得到完整的 0.20。修复之前，请比较其他几项。
- **不填人工评分会拉低指数。** 缺少的 UGS 和 SDS 按零分计算。
- **裁判也是模型。** 请用它引用的原文核对判断；比较不同模型时，不要更换裁判。

指标背后的思路见[设计文档](https://github.com/MavCui/LLM-Personification-Auto-Evaluation-System)。

## 参与贡献

欢迎贡献新的指标、模型接口和人设。较大的改动请先开 issue 讨论。

## 许可证

[MIT](LICENSE) © 2026 ZhanlinCui
