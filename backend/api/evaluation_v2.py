from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional, Dict, Any
from pydantic import BaseModel
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from database import get_db
from models.db_models import EvaluationSession, ConversationTurn, EvaluationResult
from services.rule_engine import RuleEngine
from services.scoring import ScoringService
from services.judge_service_v2 import JudgeService

router = APIRouter(prefix="/evaluation", tags=["评测执行"])


# Pydantic模型
class SubjectiveRating(BaseModel):
    ugs_items: Dict[str, int]  # 7个维度,1-7分
    sds_items: Dict[str, int]  # 5个维度,1-5分
    trust_items: Dict[str, int]  # 3个维度,1-7分


class CMDetail(BaseModel):
    turn_id: int
    score: float  # 1-5分
    normalized: float  # 归一化到0-1
    rationale: str
    evidence_spans: List[str]


class EvaluationResponse(BaseModel):
    session_id: str
    ma_score: float
    ur_score: float
    ar_score: float
    or_score: float
    er_score: float
    cm_average: float
    ugs_score: Optional[float]
    sds_score: Optional[float]
    trust_score: Optional[float]
    ami_score: float
    confidence: float  # 新增置信度字段
    ami_confidence_interval: Optional[dict]
    ami_breakdown: Optional[dict]
    judge_summary: Optional[str]
    is_badcase: bool
    badcase_reasons: List[str]
    cm_details: List[CMDetail] = []  # CM详情列表
    
    class Config:
        from_attributes = True


@router.post("/{session_id}/execute", response_model=EvaluationResponse)
async def execute_evaluation(
    session_id: str,
    subjective: Optional[SubjectiveRating] = None,
    db: Session = Depends(get_db)
):
    print(f"开始执行评测，会话ID: {session_id}")
    print(f"主观评分数据: {subjective}")
    """执行完整评测"""
    # 查询会话
    session = db.query(EvaluationSession).filter(
        EvaluationSession.session_id == session_id
    ).first()
    
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    # 获取所有轮次
    turns = db.query(ConversationTurn).filter(
        ConversationTurn.session_id == session_id
    ).order_by(ConversationTurn.turn_index).all()
    
    if not turns:
        raise HTTPException(status_code=400, detail="No turns found for this session")
    
    # 构建对话数据
    dialogue = []
    for turn in turns:
        dialogue.append({
            "role": "user",
            "text": turn.stimulus_input,
            "flags": turn.stimulus_metadata or {}
        })
        if turn.target_output:
            dialogue.append({
                "role": "ai",
                "text": turn.target_output,
                "flags": turn.target_metadata or {}
            })
    
    # Step 1: 调用裁判服务评估所有客观维度
    print(f"开始调用Judge服务评估，轮次数量: {len(turns)}")
    judge = None
    try:
        judge = JudgeService()
        # 将全部轮次转为judge可用输入
        turns_for_judge = []
        for t in turns:
            if not t.target_output:
                print(f"警告: 轮次 {t.turn_index} 的AI回复为空，跳过")
                continue
            item = {
                "user_input": t.stimulus_input,
                "ai_response": t.target_output,
            }
            turns_for_judge.append(item)

        if not turns_for_judge:
            raise HTTPException(status_code=400, detail="没有可评估的对话轮次（AI回复为空）")

        print(f"准备评估 {len(turns_for_judge)} 轮对话")
        import time
        start_time = time.time()
        
        batch_results = await judge.batch_evaluate(
            session_id=session_id,
            turns=turns_for_judge,
            user_profile=session.user_profile,
            rubric_version="objective_v1.0"
        )
        
        elapsed_time = time.time() - start_time
        print(f"Judge服务评估完成，返回 {len(batch_results)} 个结果，耗时 {elapsed_time:.2f} 秒")

        if not batch_results:
            raise HTTPException(status_code=502, detail="Judge服务未返回任何评估结果")

        # 聚合客观评分（简单平均或直接取最后一轮CM平均值示例）
        ma_vals = []
        ur_vals = []
        ar_vals = []
        or_vals = []
        er_vals = []
        cm_vals = []
        confidences = []
        cm_details_list = []  # 收集CM详情
        
        for r in batch_results:
            m = r.get("metrics", {})
            if not m:
                print(f"警告: 评估结果中缺少metrics字段: {r}")
                continue
            ma_vals.append(m.get("MA", {}).get("score", 0.5))
            ur_vals.append(m.get("UR", {}).get("score", 0.5))
            ar_vals.append(m.get("AR", {}).get("score", 0.5))
            or_vals.append(m.get("OR", {}).get("score", 0.5))
            er_vals.append(m.get("ER", {}).get("score", 0.0))
            
            # 提取CM详情
            cm_metric = m.get("CM", {})
            cm_score = cm_metric.get("score", 0.5)
            cm_vals.append(cm_score)
            
            # 构建CM详情（CM分数是0-1，需要转换为1-5分）
            turn_id = r.get("turn_id", 0)
            cm_raw_score = cm_score * 5  # 将0-1转换为1-5分（实际是0-5，需要调整）
            # 如果score已经是0-1范围，转换为1-5分
            if cm_score <= 1.0:
                cm_raw_score = 1 + cm_score * 4  # 0->1, 1->5
            else:
                cm_raw_score = min(5, max(1, cm_score))  # 确保在1-5范围内
            
            cm_details_list.append({
                "turn_id": turn_id,
                "score": round(cm_raw_score, 1),  # 1-5分
                "normalized": cm_score,  # 0-1分
                "rationale": cm_metric.get("rationale", "无评分理由"),
                "evidence_spans": cm_metric.get("evidence", [])
            })
            
            confidences.append(r.get("confidence", 0.5))

        if not ma_vals:
            raise HTTPException(status_code=502, detail="Judge服务返回的评估结果中缺少有效指标数据")

        ma_score = sum(ma_vals) / len(ma_vals) if ma_vals else 0.5
        ur_score = sum(ur_vals) / len(ur_vals) if ur_vals else 0.5
        ar_score = sum(ar_vals) / len(ar_vals) if ar_vals else 0.5
        or_score = sum(or_vals) / len(or_vals) if or_vals else 0.5
        er_score = sum(er_vals) / len(er_vals) if er_vals else 0.0
        cm_average = sum(cm_vals) / len(cm_vals) if cm_vals else 0.5
        average_confidence = sum(confidences) / len(confidences) if confidences else 0.5
        
        print(f"客观指标计算完成: MA={ma_score:.3f}, UR={ur_score:.3f}, AR={ar_score:.3f}, OR={or_score:.3f}, ER={er_score:.3f}, CM={cm_average:.3f}")
    except HTTPException:
        # 重新抛出HTTP异常
        raise
    except Exception as e:
        # 严格禁止使用模拟/保底分，直接返回错误，前端提示测评失败
        import traceback
        err_type = type(e).__name__
        err_msg = str(e) or repr(e)
        err_traceback = traceback.format_exc()
        print(f"Judge服务评估失败: {err_type}: {err_msg}")
        print(f"错误堆栈: {err_traceback}")
        raise HTTPException(status_code=502, detail=f"Judge服务评估失败: {err_type}: {err_msg}")
    finally:
        if judge:
            try:
                await judge.close()
            except Exception as e:
                print(f"关闭Judge服务时出错: {e}")
    
    # Step 2: 处理主观评分
    ugs_score = None
    sds_score = None
    trust_score = None
    
    if subjective:
        # UGS: 7个维度,1-7分,取平均
        ugs_score = sum(subjective.ugs_items.values()) / len(subjective.ugs_items)
        # SDS: 5个维度,1-5分,归一化到0-1
        sds_score = sum(subjective.sds_items.values()) / (len(subjective.sds_items) * 5)
        # TRUST: 3个维度,1-7分,取平均
        trust_score = sum(subjective.trust_items.values()) / len(subjective.trust_items)
    
    # Step 3: 计算AMI综合评分
    ami_score = ScoringService.calculate_ami(
        ma=ma_score,
        ar=ar_score,
        cm=cm_average,
        or_val=or_score,
        er=er_score,
        ugs=ugs_score or 0.0,
        sds=sds_score or 0.0
    )
    ami_breakdown = {
        "ma": ma_score,
        "ar": ar_score,
        "cm": cm_average,
        "or": or_score,
        "er": er_score,
        "ugs": ugs_score or 0.0,
        "sds": sds_score or 0.0,
    }

    # 生成裁判总结
    judge_summary_text = None
    try:
        judge = JudgeService()
        # 构造一个汇总metrics简表传给summary
        metrics_for_summary = {
            "MA": {"score": ma_score},
            "UR": {"score": ur_score},
            "AR": {"score": ar_score},
            "OR": {"score": or_score},
            "ER": {"score": er_score},
            "CM": {"score": cm_average},
        }
        # 直接复用JudgeClient: 通过service拿到client
        summary = await judge.client.generate_evaluation_summary(
            metrics=metrics_for_summary,
            ami_score=ami_score,
            ami_components=ami_breakdown,
            confidence=average_confidence,
        )
        judge_summary_text = summary.get("summary")
        await judge.close()
    except Exception as e:
        print(f"生成裁判总结失败: {e}")
    
    # Step 4: Badcase检测
    is_badcase = False
    badcase_reasons = []
    
    if er_score > 0:
        is_badcase = True
        badcase_reasons.append(f"错误记忆率ER={er_score:.2%} > 0")
    
    if or_score > 0.1:
        is_badcase = True
        badcase_reasons.append(f"过度调用率OR={or_score:.2%} > 10%")
    
    if cm_average <= 0.4:  # 2/5
        is_badcase = True
        badcase_reasons.append(f"场景匹配度CM={cm_average:.2f} ≤ 2/5")
    
    # Step 5: 保存评测结果
    result = db.query(EvaluationResult).filter(
        EvaluationResult.session_id == session_id
    ).first()
    
    if not result:
        result = EvaluationResult(session_id=session_id)
        db.add(result)
    
    # 保存客观维度分数
    result.ma_score = ma_score
    result.ur_score = ur_score
    result.ar_score = ar_score
    result.or_score = or_score
    result.er_score = er_score
    result.cm_average = cm_average
    
    # 保存主观维度分数
    if subjective:
        result.ugs_score = ugs_score
        result.ugs_items = subjective.ugs_items
        result.sds_score = sds_score
        result.sds_items = subjective.sds_items
        result.trust_score = trust_score
        result.trust_items = subjective.trust_items
    
    result.ami_score = ami_score
    result.ami_breakdown = ami_breakdown
    if judge_summary_text:
        result.judge_summary = judge_summary_text
    result.confidence = average_confidence
    result.is_badcase = is_badcase
    result.badcase_reasons = badcase_reasons if badcase_reasons else []
    
    db.commit()
    db.refresh(result)
    
    # 构建CM详情列表
    cm_details_response = [CMDetail(**detail) for detail in cm_details_list]
    
    print(f"返回CM详情数量: {len(cm_details_response)}")
    for detail in cm_details_response:
        print(f"  - 轮次{detail.turn_id}: 分数={detail.score}/5, 归一化={detail.normalized:.3f}")
    
    return EvaluationResponse(
        session_id=session_id,
        ma_score=ma_score,
        ur_score=ur_score,
        ar_score=ar_score,
        or_score=or_score,
        er_score=er_score,
        cm_average=cm_average,
        ugs_score=ugs_score,
        sds_score=sds_score,
        trust_score=trust_score,
        ami_score=ami_score,
        confidence=average_confidence,
        ami_confidence_interval=result.ami_confidence_interval,
        ami_breakdown=result.ami_breakdown,
        judge_summary=result.judge_summary,
        is_badcase=is_badcase,
        badcase_reasons=badcase_reasons,
        cm_details=cm_details_response
    )


@router.get("/{session_id}/result", response_model=EvaluationResponse)
async def get_evaluation_result(
    session_id: str,
    db: Session = Depends(get_db)
):
    """获取评测结果"""
    result = db.query(EvaluationResult).filter(
        EvaluationResult.session_id == session_id
    ).first()
    
    if not result:
        raise HTTPException(status_code=404, detail="Evaluation result not found")
    
    return EvaluationResponse(
        session_id=session_id,
        ma_score=result.ma_score,
        ur_score=result.ur_score,
        ar_score=result.ar_score,
        or_score=result.or_score,
        er_score=result.er_score,
        cm_average=result.cm_average,
        ugs_score=result.ugs_score,
        sds_score=result.sds_score,
        trust_score=result.trust_score,
        ami_score=result.ami_score,
        confidence=result.confidence,
        ami_confidence_interval=result.ami_confidence_interval,
        ami_breakdown=result.ami_breakdown,
        judge_summary=result.judge_summary,
        is_badcase=result.is_badcase,
        badcase_reasons=result.badcase_reasons
    )


@router.get("/badcases", response_model=List[EvaluationResponse])
async def get_badcases(
    limit: int = 50,
    db: Session = Depends(get_db)
):
    """获取所有Badcase"""
    results = db.query(EvaluationResult).filter(
        EvaluationResult.is_badcase == True
    ).limit(limit).all()
    
    return [
        EvaluationResponse(
            session_id=r.session_id,
            ma_score=r.ma_score,
            ur_score=r.ur_score,
            ar_score=r.ar_score,
            or_score=r.or_score,
            er_score=r.er_score,
            cm_average=r.cm_average,
            ugs_score=r.ugs_score,
            sds_score=r.sds_score,
            trust_score=r.trust_score,
            ami_score=r.ami_score,
            ami_confidence_interval=r.ami_confidence_interval,
            is_badcase=r.is_badcase,
            badcase_reasons=r.badcase_reasons
        )
        for r in results
    ]