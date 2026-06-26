from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import sys
import os

sys.path.insert(0, os.path.dirname(__file__))

# 从 backend/.env 加载环境变量(API Key、模型与数据库配置)
from dotenv import load_dotenv
load_dotenv()

from api import config_router, sessions_router, evaluation_router, reports_router
from database import init_db

app = FastAPI(
    title="PersonaBench API",
    description="LLM 拟人化自动评测平台 — 三模型隔离架构 (Stimulus / Target / Judge)",
    version="2.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
async def startup_event():
    init_db()
    print("✅ Database initialized")

app.include_router(config_router, prefix="/api/v1", tags=["配置管理"])
app.include_router(sessions_router, prefix="/api/v1", tags=["会话管理"])
app.include_router(evaluation_router, prefix="/api/v1", tags=["评测执行"])
app.include_router(reports_router, prefix="/api/v1", tags=["批次报告"])

@app.get("/")
async def root():
    return {"message": "PersonaBench API", "version": "2.0.0", "docs": "/docs"}

@app.get("/health")
async def health_check():
    return {"status": "healthy"}
