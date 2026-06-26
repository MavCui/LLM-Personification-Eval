# PersonaBench · Frontend

The web console for **PersonaBench**, the open-source LLM personification evaluation platform.

Built with **React 18 + TypeScript + Vite + Tailwind CSS + shadcn/ui**.

## Features

- 🎛️ **Three-Model Management** — configure prompts & parameters for Stimulus / Target / Judge
- ▶️ **Evaluation Runner** — launch conversations and watch turns stream in real time
- 📊 **Metrics & AMI Dashboard** — visualize objective/subjective dimensions and the composite AMI score
- 🧾 **Audit & Reports** — prompt version history, badcase inspection, batch reports

## Quick Start

```bash
# install dependencies
npm install        # or: pnpm install

# start dev server
npm run dev

# production build
npm run build
```

The dev server runs on `http://localhost:5174`. Make sure the backend
(`../backend`) is running on `http://localhost:8000`.

> See the [project README](../README.md) for the full architecture and setup guide.
