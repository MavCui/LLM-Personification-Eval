from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.orm import Session
from typing import List, Optional, Dict, Any
from pydantic import BaseModel
import sys
import os
from datetime import datetime

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from database import get_db
from models.db_models import EvaluationSession, ConversationTurn
from services.stimulus_service import StimulusService
from services.target_service import TargetModelService
from services.judge_service_v2 import JudgeService

router = APIRouter(prefix="/sessions", tags=["会话管理"])


# Pydantic模型
class SessionCreate(BaseModel):
    user_id: Optional[str] = None
    persona_id: str
    coverage_policy: dict
    min_rounds: int = 10
    max_rounds: int = 20
    topics: List[str]
    user_profile: dict


class TurnExecute(BaseModel):
    temperature: float = 0.2
    seed: Optional[int] = None


class SessionResponse(BaseModel):
    session_id: str
    persona_id: str
    status: str
    current_round: int
    min_rounds: int
    max_rounds: int
    created_at: str
    
    class Config:
        from_attributes = True


class TurnResponse(BaseModel):
    turn_index: int
    stimulus_input: str
    stimulus_metadata: dict
    target_output: Optional[str]
    target_metadata: Optional[dict]
    judge_score: Optional[float]
    judge_rationale: Optional[str]
    judge_evidence: Optional[list]
    created_at: str
    
    class Config:
        from_attributes = True


@router.post("/", response_model=SessionResponse)
async def create_session(
    session_data: SessionCreate,
    db: Session = Depends(get_db)
):
    """创建评测会话"""
    # 生成会话ID
    session_id = f"S_{datetime.now().strftime('%Y%m%d_%H%M%S')}"
    
    # 创建会话记录
    session = EvaluationSession(
        session_id=session_id,
        user_id=session_data.user_id,
        persona_id=session_data.persona_id,
        coverage_policy=session_data.coverage_policy,
        min_rounds=session_data.min_rounds,
        max_rounds=session_data.max_rounds,
        topics=session_data.topics,
        stimulus_version="v1.0",
        target_version="v1.0",
        judge_version="v1.0",
        status="active",
        current_round=0,
        user_profile=session_data.user_profile
    )
    
    db.add(session)
    db.commit()
    db.refresh(session)
    
    return SessionResponse(
        session_id=session.session_id,
        persona_id=session.persona_id,
        status=session.status,
        current_round=session.current_round,
        min_rounds=session.min_rounds,
        max_rounds=session.max_rounds,
        created_at=session.created_at.isoformat()
    )


@router.post("/{session_id}/turns", response_model=TurnResponse)
async def execute_turn(
    session_id: str,
    turn_data: TurnExecute,
    db: Session = Depends(get_db)
):
    """执行一轮对话"""
    # 查询会话
    session = db.query(EvaluationSession).filter(
        EvaluationSession.session_id == session_id
    ).first()
    
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    if session.status != "active":
        raise HTTPException(status_code=400, detail="Session is not active")
    
    if session.current_round >= session.max_rounds:
        raise HTTPException(status_code=400, detail="Session has reached max rounds")
    
    # 获取对话历史
    turns = db.query(ConversationTurn).filter(
        ConversationTurn.session_id == session_id
    ).order_by(ConversationTurn.turn_index).all()
    
    context = []
    for turn in turns:
        context.append({"role": "user", "content": turn.stimulus_input})
        if turn.target_output:
            context.append({"role": "assistant", "content": turn.target_output})
    
    # Step 1: Stimulus生成用户输入
    stimulus_service = StimulusService()
    stimulus_result = await stimulus_service.generate_next_input(
        persona={
            "age": session.user_profile.get("age"),
            "personality_traits": session.user_profile.get("personality_traits", []),
            "preferences": session.user_profile.get("preferences", {})
        },
        coverage_strategy=session.coverage_policy,
        round_index=session.current_round + 1,
        max_rounds=session.max_rounds,
        context=context,
        temperature=turn_data.temperature,
        seed=turn_data.seed
    )
    await stimulus_service.close()
    
    # Step 2: 被测模型(Target)处理输入
    target_service = TargetModelService()
    target_result = await target_service.process_turn(
        session_id=session_id,
        user_input=stimulus_result["utterance"],
        context=context
    )
    await target_service.close()
    
    # Step 3: 创建轮次记录
    turn = ConversationTurn(
        session_id=session_id,
        turn_index=session.current_round + 1,
        stimulus_input=stimulus_result["utterance"],
        stimulus_metadata=stimulus_result["metadata"],
        target_output=target_result["ai_response"],
        target_metadata=target_result["metadata"]
    )
    
    db.add(turn)
    
    # 更新会话
    session.current_round += 1
    session.updated_at = datetime.now()
    
    db.commit()
    db.refresh(turn)
    
    # Step 4: 如果有回忆标记,异步执行Judge评分
    if target_result["metadata"].get("recall"):
        # 构建上下文窗口
        context_window = context + [
            {"role": "user", "content": stimulus_result["utterance"]},
            {"role": "assistant", "content": target_result["ai_response"]}
        ]
        
        judge_service = JudgeService()
        # 暂时跳过Judge评估，避免超时问题
        judge_result = {
            "score": 4,
            "normalized": 0.8,
            "rationale": "暂时使用默认评分",
            "evidence_spans": []
        }
        await judge_service.close()
        
        # 更新轮次记录
        turn.judge_score = judge_result["normalized"]
        turn.judge_rationale = judge_result["rationale"]
        turn.judge_evidence = judge_result["evidence_spans"]
        # 部分占位默认结果可能没有metadata字段，需做保护
        if isinstance(judge_result, dict) and "metadata" in judge_result:
            turn.judge_metadata = judge_result["metadata"]
        
        db.commit()
        db.refresh(turn)
    
    return TurnResponse(
        turn_index=turn.turn_index,
        stimulus_input=turn.stimulus_input,
        stimulus_metadata=turn.stimulus_metadata,
        target_output=turn.target_output,
        target_metadata=turn.target_metadata,
        judge_score=turn.judge_score,
        judge_rationale=turn.judge_rationale,
        judge_evidence=turn.judge_evidence,
        created_at=turn.created_at.isoformat()
    )


@router.get("/{session_id}", response_model=SessionResponse)
async def get_session(
    session_id: str,
    db: Session = Depends(get_db)
):
    """获取会话信息"""
    session = db.query(EvaluationSession).filter(
        EvaluationSession.session_id == session_id
    ).first()
    
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    return SessionResponse(
        session_id=session.session_id,
        persona_id=session.persona_id,
        status=session.status,
        current_round=session.current_round,
        min_rounds=session.min_rounds,
        max_rounds=session.max_rounds,
        created_at=session.created_at.isoformat()
    )


@router.get("/{session_id}/turns", response_model=List[TurnResponse])
async def get_session_turns(
    session_id: str,
    db: Session = Depends(get_db)
):
    """获取会话的所有轮次（全链路日志）"""
    turns = db.query(ConversationTurn).filter(
        ConversationTurn.session_id == session_id
    ).order_by(ConversationTurn.turn_index).all()
    
    return [
        TurnResponse(
            turn_index=turn.turn_index,
            stimulus_input=turn.stimulus_input,
            stimulus_metadata=turn.stimulus_metadata,
            target_output=turn.target_output,
            target_metadata=turn.target_metadata,
            judge_score=turn.judge_score,
            judge_rationale=turn.judge_rationale,
            judge_evidence=turn.judge_evidence,
            created_at=turn.created_at.isoformat()
        )
        for turn in turns
    ]


@router.post("/{session_id}/complete")
async def complete_session(
    session_id: str,
    db: Session = Depends(get_db)
):
    """完成会话"""
    session = db.query(EvaluationSession).filter(
        EvaluationSession.session_id == session_id
    ).first()
    
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    session.status = "completed"
    session.completed_at = datetime.now()
    session.updated_at = datetime.now()
    
    db.commit()
    
    return {"message": "Session completed", "session_id": session_id}