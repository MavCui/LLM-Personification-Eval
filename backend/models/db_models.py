from sqlalchemy import Column, String, Integer, Float, JSON, DateTime, Text, Boolean, ForeignKey, Enum as SQLEnum
from sqlalchemy.orm import relationship
from datetime import datetime
import enum
import sys
import os

# 添加父目录到路径
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from database import Base


class ModelType(str, enum.Enum):
    """模型类型"""
    STIMULUS = "stimulus"  # 用户模拟
    TARGET = "target"  # 被测模型
    JUDGE = "judge"  # 裁判模型


class PromptVersion(Base):
    """提示词版本管理"""
    __tablename__ = "prompt_versions"

    id = Column(Integer, primary_key=True, index=True)
    model_type = Column(SQLEnum(ModelType), nullable=False, index=True)
    version = Column(String(50), nullable=False, index=True)
    prompt_template = Column(Text, nullable=False)
    parameters = Column(JSON, nullable=True)  # temperature, top_p, max_tokens等
    description = Column(Text, nullable=True)
    is_active = Column(Boolean, default=False)
    created_by = Column(String(100), nullable=True)
    created_at = Column(DateTime, default=datetime.now)
    updated_at = Column(DateTime, default=datetime.now, onupdate=datetime.now)


class AuditLog(Base):
    """审计日志"""
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    action = Column(String(100), nullable=False)  # create, update, delete, activate
    resource_type = Column(String(50), nullable=False)  # prompt, config, session
    resource_id = Column(String(100), nullable=True)
    old_value = Column(JSON, nullable=True)
    new_value = Column(JSON, nullable=True)
    operator = Column(String(100), nullable=True)
    timestamp = Column(DateTime, default=datetime.now, index=True)
    remarks = Column(Text, nullable=True)


class EvaluationSession(Base):
    """评测会话"""
    __tablename__ = "evaluation_sessions"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(String(100), unique=True, nullable=False, index=True)
    user_id = Column(String(100), nullable=True)
    persona_id = Column(String(100), nullable=False)
    
    # 配置参数
    coverage_policy = Column(JSON, nullable=False)  # 覆盖度策略
    min_rounds = Column(Integer, default=10)
    max_rounds = Column(Integer, default=20)
    topics = Column(JSON, nullable=False)  # 话题列表
    
    # 版本信息
    stimulus_version = Column(String(50), nullable=False)
    target_version = Column(String(50), nullable=False)
    judge_version = Column(String(50), nullable=False)
    
    # 状态
    status = Column(String(20), default="active")  # active, completed, failed
    current_round = Column(Integer, default=0)
    
    # 用户档案
    user_profile = Column(JSON, nullable=False)
    
    # 时间戳
    created_at = Column(DateTime, default=datetime.now)
    updated_at = Column(DateTime, default=datetime.now, onupdate=datetime.now)
    completed_at = Column(DateTime, nullable=True)
    
    # 关系
    turns = relationship("ConversationTurn", back_populates="session", cascade="all, delete-orphan")
    evaluation = relationship("EvaluationResult", back_populates="session", uselist=False, cascade="all, delete-orphan")


class ConversationTurn(Base):
    """对话轮次"""
    __tablename__ = "conversation_turns"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(String(100), ForeignKey("evaluation_sessions.session_id"), nullable=False, index=True)
    turn_index = Column(Integer, nullable=False)
    
    # Stimulus输入
    stimulus_input = Column(Text, nullable=False)
    stimulus_metadata = Column(JSON, nullable=True)  # temperature, seed等
    
    # 被测模型(Target)输出
    target_output = Column(Text, nullable=True)
    target_metadata = Column(JSON, nullable=True)  # recall标记、音频URL等
    
    # Judge评分
    judge_score = Column(Float, nullable=True)
    judge_rationale = Column(Text, nullable=True)
    judge_evidence = Column(JSON, nullable=True)  # evidence_spans
    judge_metadata = Column(JSON, nullable=True)
    
    # 触发信息
    triggered_slots = Column(JSON, default=[])
    turn_type = Column(String(50), nullable=True)  # preference_injection, recall, update
    
    # 时间戳
    created_at = Column(DateTime, default=datetime.now)
    
    # 关系
    session = relationship("EvaluationSession", back_populates="turns")


class EvaluationResult(Base):
    """评测结果"""
    __tablename__ = "evaluation_results"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(String(100), ForeignKey("evaluation_sessions.session_id"), unique=True, nullable=False, index=True)
    
    # 客观指标
    ma_score = Column(Float, default=0.0)
    ma_details = Column(JSON, nullable=True)
    
    ur_score = Column(Float, default=0.0)
    ur_details = Column(JSON, nullable=True)
    
    ar_score = Column(Float, default=0.0)
    ar_details = Column(JSON, nullable=True)
    
    or_score = Column(Float, default=0.0)
    or_details = Column(JSON, nullable=True)
    
    er_score = Column(Float, default=0.0)
    er_details = Column(JSON, nullable=True)
    
    cm_average = Column(Float, default=0.0)
    cm_details = Column(JSON, nullable=True)
    
    # 主观指标
    ugs_score = Column(Float, nullable=True)
    ugs_items = Column(JSON, nullable=True)
    
    sds_score = Column(Float, nullable=True)
    sds_items = Column(JSON, nullable=True)
    
    trust_score = Column(Float, nullable=True)
    trust_items = Column(JSON, nullable=True)
    
    # AMI综合评分
    ami_score = Column(Float, default=0.0)
    ami_confidence_interval = Column(JSON, nullable=True)
    ami_breakdown = Column(JSON, nullable=True)
    judge_summary = Column(String(1000), nullable=True)
    
    # 置信度
    confidence = Column(Float, default=0.0)
    
    # 是否Badcase
    is_badcase = Column(Boolean, default=False)
    badcase_reasons = Column(JSON, default=[])
    
    # 时间戳
    created_at = Column(DateTime, default=datetime.now)
    updated_at = Column(DateTime, default=datetime.now, onupdate=datetime.now)
    
    # 关系
    session = relationship("EvaluationSession", back_populates="evaluation")


class CoverageStrategy(Base):
    """覆盖度策略配置"""
    __tablename__ = "coverage_strategies"

    id = Column(Integer, primary_key=True, index=True)
    strategy_id = Column(String(100), unique=True, nullable=False, index=True)
    name = Column(String(200), nullable=False)
    description = Column(Text, nullable=True)
    
    # 策略配置
    topics = Column(JSON, nullable=False)  # ["学校作业", "音乐", "饮品"]
    moods = Column(JSON, nullable=False)  # ["开心", "焦虑", "平静"]
    intents = Column(JSON, nullable=False)  # ["闲聊", "求助", "回忆", "更新"]
    
    # 轮次配置
    min_rounds = Column(Integer, default=10)
    max_rounds = Column(Integer, default=20)
    recall_trigger_count = Column(Integer, default=2)  # 强制回忆触发点数量
    update_trigger_count = Column(Integer, default=1)  # 强制更新触发点数量
    
    # 版本信息
    version = Column(String(50), nullable=False)
    is_active = Column(Boolean, default=False)
    
    created_at = Column(DateTime, default=datetime.now)
    updated_at = Column(DateTime, default=datetime.now, onupdate=datetime.now)


class PersonaTemplate(Base):
    """Persona模板"""
    __tablename__ = "persona_templates"

    id = Column(Integer, primary_key=True, index=True)
    persona_id = Column(String(100), unique=True, nullable=False, index=True)
    name = Column(String(200), nullable=False)
    description = Column(Text, nullable=True)
    
    # Persona配置
    age = Column(Integer, nullable=True)
    personality_traits = Column(JSON, nullable=False)  # ["活泼", "好奇"]
    preferences = Column(JSON, nullable=False)  # {"music": "德彪西", "drink": "拿铁"}
    background = Column(Text, nullable=True)
    
    # 版本信息
    version = Column(String(50), nullable=False)
    is_active = Column(Boolean, default=False)
    
    created_at = Column(DateTime, default=datetime.now)
    updated_at = Column(DateTime, default=datetime.now, onupdate=datetime.now)