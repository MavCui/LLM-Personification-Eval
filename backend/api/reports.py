from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List, Optional, Dict, Any
from pydantic import BaseModel
import sys
import os
import statistics
import json
from datetime import datetime, timedelta

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from database import get_db
from models.db_models import EvaluationResult, EvaluationSession

router = APIRouter(prefix="/reports", tags=["批次报告"])


# Pydantic模型
class MetricsSummary(BaseModel):
    ma_mean: float
    ma_std: float
    ur_mean: float
    ur_std: float
    ar_mean: float
    ar_std: float
    or_mean: float
    or_std: float
    er_mean: float
    er_std: float
    cm_mean: float
    cm_std: float
    ami_mean: float
    ami_std: float
    ami_confidence_interval: Dict[str, float]


class BatchReport(BaseModel):
    batch_id: str
    name: str
    description: str
    created_at: str
    session_count: int
    metrics_summary: MetricsSummary
    badcase_count: int
    badcase_rate: float
    stability_score: float


class BatchComparison(BaseModel):
    batches: List[BatchReport]
    comparison_metrics: Dict[str, str]  # ami_trend, stability_trend, badcase_trend


def calculate_confidence_interval(values: List[float], confidence: float = 0.95) -> Dict[str, float]:
    """计算置信区间 (使用Bootstrap方法简化版)"""
    if not values:
        return {"lower": 0.0, "upper": 0.0, "mean": 0.0}
    
    mean = statistics.mean(values)
    if len(values) < 2:
        return {"lower": mean, "upper": mean, "mean": mean}
    
    # 简化的标准误差计算
    std = statistics.stdev(values) if len(values) > 1 else 0.0
    n = len(values)
    se = std / (n ** 0.5)
    
    # 95%置信区间 (使用z-score=1.96)
    z_score = 1.96
    margin = z_score * se
    
    return {
        "lower": max(0.0, mean - margin),
        "upper": min(1.0, mean + margin),
        "mean": mean
    }


def calculate_stability_score(values: List[float]) -> float:
    """计算稳定性分数 (1 - 变异系数)"""
    if not values or len(values) < 2:
        return 1.0
    
    mean = statistics.mean(values)
    if mean == 0:
        return 1.0
    
    std = statistics.stdev(values)
    cv = std / mean  # 变异系数
    stability = max(0.0, min(1.0, 1.0 - cv))  # 稳定性 = 1 - 变异系数
    
    return stability


def group_sessions_by_batch(sessions: List[EvaluationSession], days: int = 1) -> Dict[str, List[EvaluationSession]]:
    """按时间窗口分组会话为批次"""
    batches: Dict[str, List[EvaluationSession]] = {}
    
    for session in sessions:
        # 按日期分组 (简化版：按创建日期)
        if isinstance(session.created_at, str):
            batch_date = datetime.fromisoformat(session.created_at).date().isoformat()
        else:
            batch_date = session.created_at.date().isoformat()
        batch_id = f"batch_{batch_date}"
        
        if batch_id not in batches:
            batches[batch_id] = []
        batches[batch_id].append(session)
    
    return batches


@router.get("/batches", response_model=List[BatchReport])
async def get_batch_reports(
    days: int = 7,
    db: Session = Depends(get_db)
):
    """获取批次报告列表"""
    # 获取最近N天的评测会话
    cutoff_date = datetime.now() - timedelta(days=days)
    sessions = db.query(EvaluationSession).filter(
        EvaluationSession.created_at >= cutoff_date,
        EvaluationSession.status == "completed"
    ).all()
    
    # 按日期分组
    batches_dict = group_sessions_by_batch(sessions, days=days)
    
    batch_reports = []
    
    for batch_id, batch_sessions in batches_dict.items():
        # 获取这些会话的评测结果
        session_ids = [s.session_id for s in batch_sessions]
        results = db.query(EvaluationResult).filter(
            EvaluationResult.session_id.in_(session_ids)
        ).all()
        
        if not results:
            continue
        
        # 计算统计指标
        ma_scores = [r.ma_score for r in results if r.ma_score is not None]
        ur_scores = [r.ur_score for r in results if r.ur_score is not None]
        ar_scores = [r.ar_score for r in results if r.ar_score is not None]
        or_scores = [r.or_score for r in results if r.or_score is not None]
        er_scores = [r.er_score for r in results if r.er_score is not None]
        cm_scores = [r.cm_average for r in results if r.cm_average is not None]
        ami_scores = [r.ami_score for r in results if r.ami_score is not None]
        
        # 计算均值和标准差
        def calc_stats(values: List[float]) -> tuple:
            if not values:
                return 0.0, 0.0
            mean = statistics.mean(values)
            std = statistics.stdev(values) if len(values) > 1 else 0.0
            return mean, std
        
        ma_mean, ma_std = calc_stats(ma_scores)
        ur_mean, ur_std = calc_stats(ur_scores)
        ar_mean, ar_std = calc_stats(ar_scores)
        or_mean, or_std = calc_stats(or_scores)
        er_mean, er_std = calc_stats(er_scores)
        cm_mean, cm_std = calc_stats(cm_scores)
        ami_mean, ami_std = calc_stats(ami_scores)
        
        # 计算置信区间
        ami_ci = calculate_confidence_interval(ami_scores)
        
        # 计算Badcase数量
        badcase_count = sum(1 for r in results if r.is_badcase)
        badcase_rate = badcase_count / len(results) if results else 0.0
        
        # 计算稳定性分数
        stability_score = calculate_stability_score(ami_scores)
        
        # 获取批次创建时间
        batch_created_at = min(
            datetime.fromisoformat(s.created_at) if isinstance(s.created_at, str) else s.created_at 
            for s in batch_sessions
        )
        if isinstance(batch_created_at, datetime):
            batch_created_at_str = batch_created_at.isoformat()
        else:
            batch_created_at_str = batch_created_at
        
        batch_report = BatchReport(
            batch_id=batch_id,
            name=f"批次 {batch_id.replace('batch_', '')}",
            description=f"包含 {len(results)} 个评测会话",
            created_at=batch_created_at_str,
            session_count=len(results),
            metrics_summary=MetricsSummary(
                ma_mean=ma_mean,
                ma_std=ma_std,
                ur_mean=ur_mean,
                ur_std=ur_std,
                ar_mean=ar_mean,
                ar_std=ar_std,
                or_mean=or_mean,
                or_std=or_std,
                er_mean=er_mean,
                er_std=er_std,
                cm_mean=cm_mean,
                cm_std=cm_std,
                ami_mean=ami_mean,
                ami_std=ami_std,
                ami_confidence_interval=ami_ci
            ),
            badcase_count=badcase_count,
            badcase_rate=badcase_rate,
            stability_score=stability_score
        )
        
        batch_reports.append(batch_report)
    
    # 按创建时间排序
    batch_reports.sort(key=lambda x: x.created_at, reverse=True)
    
    return batch_reports


@router.get("/batch-comparison", response_model=BatchComparison)
async def get_batch_comparison(
    days: int = 30,
    db: Session = Depends(get_db)
):
    """获取批次对比数据"""
    # 获取批次报告
    batches = await get_batch_reports(days=days, db=db)
    
    if len(batches) < 2:
        # 如果批次少于2个，返回稳定趋势
        return BatchComparison(
            batches=batches,
            comparison_metrics={
                "ami_trend": "stable",
                "stability_trend": "stable",
                "badcase_trend": "stable"
            }
        )
    
    # 按时间排序
    sorted_batches = sorted(batches, key=lambda x: x.created_at)
    
    # 计算趋势
    ami_scores = [b.metrics_summary.ami_mean for b in sorted_batches]
    stability_scores = [b.stability_score for b in sorted_batches]
    badcase_rates = [b.badcase_rate for b in sorted_batches]
    
    # 简化的趋势判断：比较最后两个批次
    def calculate_trend(values: List[float]) -> str:
        if len(values) < 2:
            return "stable"
        
        # 计算最近两个值的趋势
        recent = values[-2:]
        if recent[1] > recent[0] * 1.05:  # 提高5%以上
            return "improving"
        elif recent[1] < recent[0] * 0.95:  # 降低5%以上
            return "declining"
        else:
            return "stable"
    
    ami_trend = calculate_trend(ami_scores)
    stability_trend = calculate_trend(stability_scores)
    # Badcase趋势相反：降低是improving，提高是declining
    badcase_trend_raw = calculate_trend(badcase_rates)
    badcase_trend_map = {
        "improving": "declining",
        "declining": "improving",
        "stable": "stable"
    }
    badcase_trend = badcase_trend_map[badcase_trend_raw]
    
    return BatchComparison(
        batches=batches,
        comparison_metrics={
            "ami_trend": ami_trend,
            "stability_trend": stability_trend,
            "badcase_trend": badcase_trend
        }
    )


@router.post("/batches/{batch_id}/export")
async def export_batch_report(
    batch_id: str,
    format: str = "json",
    db: Session = Depends(get_db)
):
    """导出批次报告"""
    # 解析批次ID获取日期
    if not batch_id.startswith("batch_"):
        raise HTTPException(status_code=400, detail="Invalid batch_id format")
    
    date_str = batch_id.replace("batch_", "")
    try:
        # 尝试解析日期字符串 (格式: YYYY-MM-DD)
        from datetime import date as date_class
        batch_date = date_class.fromisoformat(date_str)
    except ValueError:
        raise HTTPException(status_code=400, detail=f"Invalid batch_id date format: {date_str}")
    
    # 获取该批次的所有会话
    start_date = datetime.combine(batch_date, datetime.min.time())
    end_date = datetime.combine(batch_date, datetime.max.time())
    
    sessions = db.query(EvaluationSession).filter(
        EvaluationSession.created_at >= start_date,
        EvaluationSession.created_at <= end_date,
        EvaluationSession.status == "completed"
    ).all()
    
    session_ids = [s.session_id for s in sessions]
    results = db.query(EvaluationResult).filter(
        EvaluationResult.session_id.in_(session_ids)
    ).all()
    
    # 构建导出数据
    export_data = {
        "batch_id": batch_id,
        "batch_date": date_str,
        "session_count": len(results),
        "exported_at": datetime.now().isoformat(),
        "sessions": []
    }
    
    for result in results:
        session = db.query(EvaluationSession).filter(
            EvaluationSession.session_id == result.session_id
        ).first()
        
        session_data = {
            "session_id": result.session_id,
            "created_at": (
                session.created_at.isoformat() 
                if session and hasattr(session.created_at, 'isoformat') 
                else (session.created_at if session else None)
            ),
            "metrics": {
                "ma_score": result.ma_score,
                "ur_score": result.ur_score,
                "ar_score": result.ar_score,
                "or_score": result.or_score,
                "er_score": result.er_score,
                "cm_average": result.cm_average,
                "ami_score": result.ami_score,
                "confidence": result.confidence,
                "is_badcase": result.is_badcase,
                "badcase_reasons": result.badcase_reasons
            },
            "subjective": {
                "ugs_score": result.ugs_score,
                "sds_score": result.sds_score,
                "trust_score": result.trust_score
            }
        }
        export_data["sessions"].append(session_data)
    
    if format == "json":
        return export_data
    else:
        raise HTTPException(status_code=400, detail=f"Unsupported format: {format}")

