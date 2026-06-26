from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional
from pydantic import BaseModel
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from database import get_db
from services.config_service import ConfigService
from models.db_models import ModelType

router = APIRouter(prefix="/config", tags=["配置管理"])


# Pydantic模型
class PromptVersionCreate(BaseModel):
    model_type: str
    version: str
    prompt_template: str
    parameters: Optional[dict] = None
    description: Optional[str] = None
    created_by: Optional[str] = None


class PromptVersionResponse(BaseModel):
    id: int
    model_type: str
    version: str
    prompt_template: str
    parameters: dict
    description: Optional[str]
    is_active: bool
    created_by: Optional[str]
    created_at: str
    updated_at: str

    class Config:
        from_attributes = True


class CoverageStrategyCreate(BaseModel):
    strategy_id: str
    name: str
    topics: List[str]
    moods: List[str]
    intents: List[str]
    min_rounds: int = 10
    max_rounds: int = 20
    recall_trigger_count: int = 2
    update_trigger_count: int = 1
    version: str = "v1.0"
    description: Optional[str] = None


class PersonaTemplateCreate(BaseModel):
    persona_id: str
    name: str
    personality_traits: List[str]
    preferences: dict
    age: Optional[int] = None
    background: Optional[str] = None
    version: str = "v1.0"
    description: Optional[str] = None


class CoverageStrategyResponse(BaseModel):
    id: int
    strategy_id: str
    name: str
    description: Optional[str]
    topics: List[str]
    moods: List[str]
    intents: List[str]
    min_rounds: int
    max_rounds: int
    recall_trigger_count: int
    update_trigger_count: int
    version: str
    is_active: bool
    created_at: str
    updated_at: str

    class Config:
        from_attributes = True


class CoverageStrategyUpdate(BaseModel):
    name: Optional[str] = None
    topics: Optional[List[str]] = None
    moods: Optional[List[str]] = None
    intents: Optional[List[str]] = None
    min_rounds: Optional[int] = None
    max_rounds: Optional[int] = None
    recall_trigger_count: Optional[int] = None
    update_trigger_count: Optional[int] = None
    version: Optional[str] = None
    description: Optional[str] = None


class PersonaTemplateResponse(BaseModel):
    id: int
    persona_id: str
    name: str
    description: Optional[str]
    age: Optional[int]
    personality_traits: List[str]
    preferences: dict
    background: Optional[str]
    version: str
    is_active: bool
    created_at: str
    updated_at: str

    class Config:
        from_attributes = True


class PersonaTemplateUpdate(BaseModel):
    name: Optional[str] = None
    personality_traits: Optional[List[str]] = None
    preferences: Optional[dict] = None
    age: Optional[int] = None
    background: Optional[str] = None
    version: Optional[str] = None
    description: Optional[str] = None


class AuditLogResponse(BaseModel):
    id: int
    action: str
    resource_type: str
    resource_id: Optional[str]
    old_value: Optional[dict]
    new_value: Optional[dict]
    operator: Optional[str]
    timestamp: str
    remarks: Optional[str]

    class Config:
        from_attributes = True


@router.post("/prompts", response_model=PromptVersionResponse)
async def create_prompt_version(
    prompt: PromptVersionCreate,
    db: Session = Depends(get_db)
):
    """创建提示词版本"""
    try:
        model_type = ModelType(prompt.model_type)
    except ValueError:
        raise HTTPException(status_code=400, detail=f"Invalid model_type: {prompt.model_type}")
    
    result = ConfigService.create_prompt_version(
        db=db,
        model_type=model_type,
        version=prompt.version,
        prompt_template=prompt.prompt_template,
        parameters=prompt.parameters,
        description=prompt.description,
        created_by=prompt.created_by
    )
    
    return PromptVersionResponse(
        id=result.id,
        model_type=result.model_type.value,
        version=result.version,
        prompt_template=result.prompt_template,
        parameters=result.parameters or {},
        description=result.description,
        is_active=result.is_active,
        created_by=result.created_by,
        created_at=result.created_at.isoformat(),
        updated_at=result.updated_at.isoformat()
    )


@router.post("/prompts/{prompt_id}/activate", response_model=PromptVersionResponse)
async def activate_prompt_version(
    prompt_id: int,
    operator: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """激活提示词版本"""
    result = ConfigService.activate_prompt_version(
        db=db,
        prompt_id=prompt_id,
        operator=operator
    )
    
    return PromptVersionResponse(
        id=result.id,
        model_type=result.model_type.value,
        version=result.version,
        prompt_template=result.prompt_template,
        parameters=result.parameters or {},
        description=result.description,
        is_active=result.is_active,
        created_by=result.created_by,
        created_at=result.created_at.isoformat(),
        updated_at=result.updated_at.isoformat()
    )


@router.get("/prompts", response_model=List[PromptVersionResponse])
async def list_prompt_versions(
    model_type: Optional[str] = None,
    limit: int = 50,
    db: Session = Depends(get_db)
):
    """列出提示词版本"""
    model_type_enum = None
    if model_type:
        try:
            model_type_enum = ModelType(model_type)
        except ValueError:
            raise HTTPException(status_code=400, detail=f"Invalid model_type: {model_type}")
    
    results = ConfigService.list_prompt_versions(
        db=db,
        model_type=model_type_enum,
        limit=limit
    )
    
    return [
        PromptVersionResponse(
            id=r.id,
            model_type=r.model_type.value,
            version=r.version,
            prompt_template=r.prompt_template,
            parameters=r.parameters or {},
            description=r.description,
            is_active=r.is_active,
            created_by=r.created_by,
            created_at=r.created_at.isoformat(),
            updated_at=r.updated_at.isoformat()
        )
        for r in results
    ]


@router.get("/prompts/active/{model_type}", response_model=PromptVersionResponse)
async def get_active_prompt(
    model_type: str,
    db: Session = Depends(get_db)
):
    """获取激活的提示词版本"""
    try:
        model_type_enum = ModelType(model_type)
    except ValueError:
        raise HTTPException(status_code=400, detail=f"Invalid model_type: {model_type}")
    
    result = ConfigService.get_active_prompt(db=db, model_type=model_type_enum)
    if not result:
        raise HTTPException(status_code=404, detail=f"No active prompt found for {model_type}")
    
    return PromptVersionResponse(
        id=result.id,
        model_type=result.model_type.value,
        version=result.version,
        prompt_template=result.prompt_template,
        parameters=result.parameters or {},
        description=result.description,
        is_active=result.is_active,
        created_by=result.created_by,
        created_at=result.created_at.isoformat(),
        updated_at=result.updated_at.isoformat()
    )


@router.get("/coverage-strategies", response_model=List[CoverageStrategyResponse])
async def get_coverage_strategies(
    limit: int = 100,
    db: Session = Depends(get_db)
):
    """获取覆盖度策略列表"""
    results = ConfigService.get_coverage_strategies(db=db, limit=limit)
    return [
        CoverageStrategyResponse(
            id=r.id,
            strategy_id=r.strategy_id,
            name=r.name,
            description=r.description,
            topics=r.topics,
            moods=r.moods,
            intents=r.intents,
            min_rounds=r.min_rounds,
            max_rounds=r.max_rounds,
            recall_trigger_count=r.recall_trigger_count,
            update_trigger_count=r.update_trigger_count,
            version=r.version,
            is_active=r.is_active,
            created_at=r.created_at.isoformat(),
            updated_at=r.updated_at.isoformat()
        )
        for r in results
    ]


@router.post("/coverage-strategies", response_model=CoverageStrategyResponse)
async def create_coverage_strategy(
    strategy: CoverageStrategyCreate,
    db: Session = Depends(get_db)
):
    """创建覆盖度策略"""
    result = ConfigService.create_coverage_strategy(
        db=db,
        strategy_id=strategy.strategy_id,
        name=strategy.name,
        topics=strategy.topics,
        moods=strategy.moods,
        intents=strategy.intents,
        min_rounds=strategy.min_rounds,
        max_rounds=strategy.max_rounds,
        recall_trigger_count=strategy.recall_trigger_count,
        update_trigger_count=strategy.update_trigger_count,
        version=strategy.version,
        description=strategy.description
    )
    
    return CoverageStrategyResponse(
        id=result.id,
        strategy_id=result.strategy_id,
        name=result.name,
        description=result.description,
        topics=result.topics,
        moods=result.moods,
        intents=result.intents,
        min_rounds=result.min_rounds,
        max_rounds=result.max_rounds,
        recall_trigger_count=result.recall_trigger_count,
        update_trigger_count=result.update_trigger_count,
        version=result.version,
        is_active=result.is_active,
        created_at=result.created_at.isoformat(),
        updated_at=result.updated_at.isoformat()
    )


@router.put("/coverage-strategies/{id}", response_model=CoverageStrategyResponse)
async def update_coverage_strategy(
    id: int,
    strategy: CoverageStrategyUpdate,
    operator: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """更新覆盖度策略"""
    try:
        result = ConfigService.update_coverage_strategy(
            db=db,
            id=id,
            name=strategy.name,
            topics=strategy.topics,
            moods=strategy.moods,
            intents=strategy.intents,
            min_rounds=strategy.min_rounds,
            max_rounds=strategy.max_rounds,
            recall_trigger_count=strategy.recall_trigger_count,
            update_trigger_count=strategy.update_trigger_count,
            version=strategy.version,
            description=strategy.description,
            operator=operator
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    
    return CoverageStrategyResponse(
        id=result.id,
        strategy_id=result.strategy_id,
        name=result.name,
        description=result.description,
        topics=result.topics,
        moods=result.moods,
        intents=result.intents,
        min_rounds=result.min_rounds,
        max_rounds=result.max_rounds,
        recall_trigger_count=result.recall_trigger_count,
        update_trigger_count=result.update_trigger_count,
        version=result.version,
        is_active=result.is_active,
        created_at=result.created_at.isoformat(),
        updated_at=result.updated_at.isoformat()
    )


@router.get("/personas", response_model=List[PersonaTemplateResponse])
async def get_persona_templates(
    limit: int = 100,
    db: Session = Depends(get_db)
):
    """获取Persona模板列表"""
    results = ConfigService.get_persona_templates(db=db, limit=limit)
    return [
        PersonaTemplateResponse(
            id=r.id,
            persona_id=r.persona_id,
            name=r.name,
            description=r.description,
            age=r.age,
            personality_traits=r.personality_traits,
            preferences=r.preferences,
            background=r.background,
            version=r.version,
            is_active=r.is_active,
            created_at=r.created_at.isoformat(),
            updated_at=r.updated_at.isoformat()
        )
        for r in results
    ]


@router.post("/personas", response_model=PersonaTemplateResponse)
async def create_persona_template(
    persona: PersonaTemplateCreate,
    db: Session = Depends(get_db)
):
    """创建Persona模板"""
    result = ConfigService.create_persona_template(
        db=db,
        persona_id=persona.persona_id,
        name=persona.name,
        personality_traits=persona.personality_traits,
        preferences=persona.preferences,
        age=persona.age,
        background=persona.background,
        version=persona.version,
        description=persona.description
    )
    
    return PersonaTemplateResponse(
        id=result.id,
        persona_id=result.persona_id,
        name=result.name,
        description=result.description,
        age=result.age,
        personality_traits=result.personality_traits,
        preferences=result.preferences,
        background=result.background,
        version=result.version,
        is_active=result.is_active,
        created_at=result.created_at.isoformat(),
        updated_at=result.updated_at.isoformat()
    )


@router.put("/personas/{id}", response_model=PersonaTemplateResponse)
async def update_persona_template(
    id: int,
    persona: PersonaTemplateUpdate,
    operator: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """更新Persona模板"""
    try:
        result = ConfigService.update_persona_template(
            db=db,
            id=id,
            name=persona.name,
            personality_traits=persona.personality_traits,
            preferences=persona.preferences,
            age=persona.age,
            background=persona.background,
            version=persona.version,
            description=persona.description,
            operator=operator
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    
    return PersonaTemplateResponse(
        id=result.id,
        persona_id=result.persona_id,
        name=result.name,
        description=result.description,
        age=result.age,
        personality_traits=result.personality_traits,
        preferences=result.preferences,
        background=result.background,
        version=result.version,
        is_active=result.is_active,
        created_at=result.created_at.isoformat(),
        updated_at=result.updated_at.isoformat()
    )


@router.get("/audit-logs", response_model=List[AuditLogResponse])
async def get_audit_logs(
    resource_type: Optional[str] = None,
    resource_id: Optional[str] = None,
    operator: Optional[str] = None,
    limit: int = 100,
    db: Session = Depends(get_db)
):
    """获取审计日志"""
    results = ConfigService.get_audit_logs(
        db=db,
        resource_type=resource_type,
        resource_id=resource_id,
        operator=operator,
        limit=limit
    )
    
    return [
        AuditLogResponse(
            id=r.id,
            action=r.action,
            resource_type=r.resource_type,
            resource_id=r.resource_id,
            old_value=r.old_value,
            new_value=r.new_value,
            operator=r.operator,
            timestamp=r.timestamp.isoformat(),
            remarks=r.remarks
        )
        for r in results
    ]