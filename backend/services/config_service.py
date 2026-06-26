from typing import Dict, List, Optional, Any
from sqlalchemy.orm import Session
from sqlalchemy import desc
from models.db_models import PromptVersion, AuditLog, ModelType, CoverageStrategy, PersonaTemplate
from datetime import datetime

class ConfigService:
    @staticmethod
    def create_prompt_version(
        db: Session,
        model_type: ModelType,
        version: str,
        prompt_template: str,
        parameters: Optional[Dict[str, Any]] = None,
        description: Optional[str] = None,
        created_by: Optional[str] = None
    ) -> PromptVersion:
        prompt = PromptVersion(
            model_type=model_type,
            version=version,
            prompt_template=prompt_template,
            parameters=parameters or {},
            description=description,
            created_by=created_by,
            is_active=False
        )
        db.add(prompt)
        db.commit()
        db.refresh(prompt)
        ConfigService.log_audit(
            db=db,
            action="create",
            resource_type="prompt_version",
            resource_id=str(prompt.id),
            new_value={"model_type": model_type.value, "version": version, "description": description},
            operator=created_by
        )
        return prompt

    @staticmethod
    def activate_prompt_version(db: Session, prompt_id: int, operator: Optional[str] = None) -> PromptVersion:
        prompt = db.query(PromptVersion).filter(PromptVersion.id == prompt_id).first()
        if not prompt:
            raise ValueError(f"Prompt version {prompt_id} not found")
        db.query(PromptVersion).filter(
            PromptVersion.model_type == prompt.model_type,
            PromptVersion.is_active == True
        ).update({"is_active": False})
        old_active = prompt.is_active
        prompt.is_active = True
        prompt.updated_at = datetime.now()
        db.commit()
        db.refresh(prompt)
        ConfigService.log_audit(
            db=db,
            action="activate",
            resource_type="prompt_version",
            resource_id=str(prompt.id),
            old_value={"is_active": old_active},
            new_value={"is_active": True},
            operator=operator,
            remarks=f"Activated {prompt.model_type.value} prompt version {prompt.version}"
        )
        return prompt

    @staticmethod
    def get_active_prompt(db: Session, model_type: ModelType) -> Optional[PromptVersion]:
        return db.query(PromptVersion).filter(
            PromptVersion.model_type == model_type,
            PromptVersion.is_active == True
        ).first()

    @staticmethod
    def list_prompt_versions(db: Session, model_type: Optional[ModelType] = None, limit: int = 50) -> List[PromptVersion]:
        query = db.query(PromptVersion)
        if model_type:
            query = query.filter(PromptVersion.model_type == model_type)
        return query.order_by(desc(PromptVersion.created_at)).limit(limit).all()

    @staticmethod
    def log_audit(
        db: Session,
        action: str,
        resource_type: str,
        resource_id: Optional[str] = None,
        old_value: Optional[Dict[str, Any]] = None,
        new_value: Optional[Dict[str, Any]] = None,
        operator: Optional[str] = None,
        remarks: Optional[str] = None
    ) -> AuditLog:
        log = AuditLog(
            action=action,
            resource_type=resource_type,
            resource_id=resource_id,
            old_value=old_value,
            new_value=new_value,
            operator=operator,
            remarks=remarks
        )
        db.add(log)
        db.commit()
        db.refresh(log)
        return log

    # Coverage Strategy Methods
    @staticmethod
    def create_coverage_strategy(
        db: Session,
        strategy_id: str,
        name: str,
        topics: List[str],
        moods: List[str],
        intents: List[str],
        min_rounds: int = 10,
        max_rounds: int = 20,
        recall_trigger_count: int = 2,
        update_trigger_count: int = 1,
        version: str = "v1.0",
        description: Optional[str] = None
    ) -> CoverageStrategy:
        strategy = CoverageStrategy(
            strategy_id=strategy_id,
            name=name,
            topics=topics,
            moods=moods,
            intents=intents,
            min_rounds=min_rounds,
            max_rounds=max_rounds,
            recall_trigger_count=recall_trigger_count,
            update_trigger_count=update_trigger_count,
            version=version,
            description=description,
            is_active=False
        )
        db.add(strategy)
        db.commit()
        db.refresh(strategy)
        ConfigService.log_audit(
            db=db,
            action="create",
            resource_type="coverage_strategy",
            resource_id=strategy_id,
            new_value={"name": name, "version": version, "description": description},
            remarks=f"Created coverage strategy {strategy_id}"
        )
        return strategy

    @staticmethod
    def get_coverage_strategies(db: Session, limit: int = 100) -> List[CoverageStrategy]:
        return db.query(CoverageStrategy).order_by(desc(CoverageStrategy.created_at)).limit(limit).all()

    @staticmethod
    def get_coverage_strategy(db: Session, strategy_id: str) -> Optional[CoverageStrategy]:
        return db.query(CoverageStrategy).filter(CoverageStrategy.strategy_id == strategy_id).first()

    @staticmethod
    def get_coverage_strategy_by_id(db: Session, id: int) -> Optional[CoverageStrategy]:
        return db.query(CoverageStrategy).filter(CoverageStrategy.id == id).first()

    @staticmethod
    def update_coverage_strategy(
        db: Session,
        id: int,
        name: Optional[str] = None,
        topics: Optional[List[str]] = None,
        moods: Optional[List[str]] = None,
        intents: Optional[List[str]] = None,
        min_rounds: Optional[int] = None,
        max_rounds: Optional[int] = None,
        recall_trigger_count: Optional[int] = None,
        update_trigger_count: Optional[int] = None,
        version: Optional[str] = None,
        description: Optional[str] = None,
        operator: Optional[str] = None
    ) -> CoverageStrategy:
        strategy = db.query(CoverageStrategy).filter(CoverageStrategy.id == id).first()
        if not strategy:
            raise ValueError(f"Coverage strategy {id} not found")
        
        old_value = {
            "name": strategy.name,
            "topics": strategy.topics,
            "moods": strategy.moods,
            "intents": strategy.intents,
            "min_rounds": strategy.min_rounds,
            "max_rounds": strategy.max_rounds,
            "recall_trigger_count": strategy.recall_trigger_count,
            "update_trigger_count": strategy.update_trigger_count,
            "version": strategy.version,
            "description": strategy.description
        }
        
        if name is not None:
            strategy.name = name
        if topics is not None:
            strategy.topics = topics
        if moods is not None:
            strategy.moods = moods
        if intents is not None:
            strategy.intents = intents
        if min_rounds is not None:
            strategy.min_rounds = min_rounds
        if max_rounds is not None:
            strategy.max_rounds = max_rounds
        if recall_trigger_count is not None:
            strategy.recall_trigger_count = recall_trigger_count
        if update_trigger_count is not None:
            strategy.update_trigger_count = update_trigger_count
        if version is not None:
            strategy.version = version
        if description is not None:
            strategy.description = description
        
        strategy.updated_at = datetime.now()
        db.commit()
        db.refresh(strategy)
        
        new_value = {
            "name": strategy.name,
            "topics": strategy.topics,
            "moods": strategy.moods,
            "intents": strategy.intents,
            "min_rounds": strategy.min_rounds,
            "max_rounds": strategy.max_rounds,
            "recall_trigger_count": strategy.recall_trigger_count,
            "update_trigger_count": strategy.update_trigger_count,
            "version": strategy.version,
            "description": strategy.description
        }
        
        ConfigService.log_audit(
            db=db,
            action="update",
            resource_type="coverage_strategy",
            resource_id=strategy.strategy_id,
            old_value=old_value,
            new_value=new_value,
            operator=operator,
            remarks=f"Updated coverage strategy {strategy.strategy_id}"
        )
        return strategy

    # Persona Template Methods
    @staticmethod
    def create_persona_template(
        db: Session,
        persona_id: str,
        name: str,
        personality_traits: List[str],
        preferences: Dict[str, Any],
        age: Optional[int] = None,
        background: Optional[str] = None,
        version: str = "v1.0",
        description: Optional[str] = None
    ) -> PersonaTemplate:
        persona = PersonaTemplate(
            persona_id=persona_id,
            name=name,
            personality_traits=personality_traits,
            preferences=preferences,
            age=age,
            background=background,
            version=version,
            description=description,
            is_active=False
        )
        db.add(persona)
        db.commit()
        db.refresh(persona)
        ConfigService.log_audit(
            db=db,
            action="create",
            resource_type="persona_template",
            resource_id=persona_id,
            new_value={"name": name, "version": version, "description": description},
            remarks=f"Created persona template {persona_id}"
        )
        return persona

    @staticmethod
    def get_persona_templates(db: Session, limit: int = 100) -> List[PersonaTemplate]:
        return db.query(PersonaTemplate).order_by(desc(PersonaTemplate.created_at)).limit(limit).all()

    @staticmethod
    def get_persona_template(db: Session, persona_id: str) -> Optional[PersonaTemplate]:
        return db.query(PersonaTemplate).filter(PersonaTemplate.persona_id == persona_id).first()

    @staticmethod
    def get_persona_template_by_id(db: Session, id: int) -> Optional[PersonaTemplate]:
        return db.query(PersonaTemplate).filter(PersonaTemplate.id == id).first()

    @staticmethod
    def update_persona_template(
        db: Session,
        id: int,
        name: Optional[str] = None,
        personality_traits: Optional[List[str]] = None,
        preferences: Optional[Dict[str, Any]] = None,
        age: Optional[int] = None,
        background: Optional[str] = None,
        version: Optional[str] = None,
        description: Optional[str] = None,
        operator: Optional[str] = None
    ) -> PersonaTemplate:
        persona = db.query(PersonaTemplate).filter(PersonaTemplate.id == id).first()
        if not persona:
            raise ValueError(f"Persona template {id} not found")
        
        old_value = {
            "name": persona.name,
            "personality_traits": persona.personality_traits,
            "preferences": persona.preferences,
            "age": persona.age,
            "background": persona.background,
            "version": persona.version,
            "description": persona.description
        }
        
        if name is not None:
            persona.name = name
        if personality_traits is not None:
            persona.personality_traits = personality_traits
        if preferences is not None:
            persona.preferences = preferences
        if age is not None:
            persona.age = age
        if background is not None:
            persona.background = background
        if version is not None:
            persona.version = version
        if description is not None:
            persona.description = description
        
        persona.updated_at = datetime.now()
        db.commit()
        db.refresh(persona)
        
        new_value = {
            "name": persona.name,
            "personality_traits": persona.personality_traits,
            "preferences": persona.preferences,
            "age": persona.age,
            "background": persona.background,
            "version": persona.version,
            "description": persona.description
        }
        
        ConfigService.log_audit(
            db=db,
            action="update",
            resource_type="persona_template",
            resource_id=persona.persona_id,
            old_value=old_value,
            new_value=new_value,
            operator=operator,
            remarks=f"Updated persona template {persona.persona_id}"
        )
        return persona

    @staticmethod
    def get_audit_logs(
        db: Session,
        resource_type: Optional[str] = None,
        resource_id: Optional[str] = None,
        operator: Optional[str] = None,
        limit: int = 100
    ) -> List[AuditLog]:
        query = db.query(AuditLog)
        if resource_type:
            query = query.filter(AuditLog.resource_type == resource_type)
        if resource_id:
            query = query.filter(AuditLog.resource_id == resource_id)
        if operator:
            query = query.filter(AuditLog.operator == operator)
        return query.order_by(desc(AuditLog.timestamp)).limit(limit).all()
