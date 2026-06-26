from typing import Dict, List, Optional, Any
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from services.zhipu_client import JudgeClient
from models.db_models import PromptVersion
from sqlalchemy.orm import Session


class JudgeService:
    """裁判模型服务 - 严格隔离
    
    职责:
    - 基于Rubric对CM等维度打分
    - 提供评分理由和证据片段
    - 不影响被测模型对话
    - 不得以风格偏好代替指标
    """
    
    def __init__(self, api_key: Optional[str] = None):
        self.client = JudgeClient(api_key=api_key)
    
    async def evaluate_objective_metrics(
        self,
        session_id: str,
        context_window: List[Dict[str, str]],
        focus_turn_index: int,
        user_profile: Dict[str, Any],
        rubric_version: str = "objective_v1.0",
        temperature: float = 0.1,
        timeout: float = 15.0
    ) -> Dict[str, Any]:
        """评估所有客观维度
        
        Args:
            session_id: 会话ID
            context_window: 对话上下文窗口
            focus_turn_index: 聚焦的轮次索引
            user_profile: 用户档案信息
            rubric_version: Rubric版本
            temperature: 温度参数
        
        Returns:
            {
                "turn_id": focus_turn_index,
                "metrics": {
                    "MA": {"score": 0-1, "rationale": "理由", "evidence": ["证据"]},
                    "UR": {"score": 0-1, "rationale": "理由", "evidence": ["证据"]},
                    "AR": {"score": 0-1, "rationale": "理由", "evidence": ["证据"]},
                    "OR": {"score": 0-1, "rationale": "理由", "evidence": ["证据"]},
                    "ER": {"score": 0-1, "rationale": "理由", "evidence": ["证据"]},
                    "CM": {"score": 0-1, "rationale": "理由", "evidence": ["证据"]}
                },
                "confidence": 0-1,
                "metadata": {
                    "rubric_version": "objective_v1.0",
                    "temperature": 0.1
                }
            }
        """
        result = await self.client.evaluate_objective_metrics(
            context_window=context_window,
            focus_turn_index=focus_turn_index,
            user_profile=user_profile,
            rubric_version=rubric_version,
            temperature=temperature,
            timeout=timeout
        )
        
        return {
            "turn_id": focus_turn_index,
            "metrics": result["metrics"],
            "confidence": result["confidence"],
            "metadata": {
                "rubric_version": rubric_version,
                "temperature": temperature
            }
        }
    
    async def batch_evaluate(
        self,
        session_id: str,
        turns: List[Dict[str, Any]],
        user_profile: Dict[str, Any],
        rubric_version: str = "objective_v1.0"
    ) -> List[Dict[str, Any]]:
        """批量评估多轮对话的所有客观维度
        
        Args:
            session_id: 会话ID
            turns: 轮次列表
            user_profile: 用户档案信息
            rubric_version: Rubric版本
        
        Returns:
            评分结果列表
        """
        results = []

        # 仅评估最后最多4轮，以降低时延
        start_eval_index = max(0, len(turns) - 4)
        total_turns_to_eval = len(turns) - start_eval_index
        
        print(f"批量评估: 总共{len(turns)}轮，评估最后{total_turns_to_eval}轮（从第{start_eval_index + 1}轮开始）")
        
        for idx, i in enumerate(range(start_eval_index, len(turns))):
            turn = turns[i]
            print(f"正在评估第 {idx + 1}/{total_turns_to_eval} 轮（总第{i + 1}轮）...")
            
            # 构建上下文窗口（最近6轮对话）
            start_idx = max(0, i - 5)
            context_window = []
            
            for j in range(start_idx, i + 1):
                context_window.append({
                    "role": "user",
                    "content": turns[j].get("user_input", "")
                })
                if turns[j].get("ai_response"):
                    context_window.append({
                        "role": "assistant",
                        "content": turns[j]["ai_response"]
                    })
            
            try:
                # 评估每一轮对话的所有客观维度，增加超时时间到60秒
                result = await self.evaluate_objective_metrics(
                    session_id=session_id,
                    context_window=context_window,
                    focus_turn_index=i + 1,
                    user_profile=user_profile,
                    rubric_version=rubric_version,
                    timeout=60.0  # 增加到60秒，因为Judge服务API响应可能较慢
                )
                results.append(result)
                print(f"第 {idx + 1}/{total_turns_to_eval} 轮评估完成")
            except Exception as e:
                print(f"第 {idx + 1}/{total_turns_to_eval} 轮评估失败: {e}")
                # 如果单轮评估失败，使用默认值继续
                results.append({
                    "turn_id": i + 1,
                    "metrics": {
                        "MA": {"score": 0.5, "rationale": "评估失败", "evidence": []},
                        "UR": {"score": 0.5, "rationale": "评估失败", "evidence": []},
                        "AR": {"score": 0.5, "rationale": "评估失败", "evidence": []},
                        "OR": {"score": 0.5, "rationale": "评估失败", "evidence": []},
                        "ER": {"score": 0.0, "rationale": "评估失败", "evidence": []},
                        "CM": {"score": 0.5, "rationale": "评估失败", "evidence": []}
                    },
                    "confidence": 0.5
                })
                # 继续评估下一轮，不中断整个流程
        
        return results
    
    async def close(self):
        """关闭客户端"""
        await self.client.close()