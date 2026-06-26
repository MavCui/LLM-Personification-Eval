from typing import Dict, List, Optional, Any
from .zhipu_client import StimulusClient
from models.db_models import PersonaTemplate, CoverageStrategy
import random


class StimulusService:
    """用户模拟服务 - 严格隔离
    
    职责:
    - 按照固定persona生成用户输入
    - 触发对话，不读取被测模型输出
    - 不参与评分，不接触裁判提示词
    """
    
    def __init__(self, api_key: Optional[str] = None):
        self.client = StimulusClient(api_key=api_key)
    
    async def generate_next_input(
        self,
        persona: Dict[str, Any],
        coverage_strategy: Dict[str, Any],
        round_index: int,
        max_rounds: int,
        context: Optional[List[Dict[str, str]]] = None,
        temperature: float = 0.2,
        seed: Optional[int] = None
    ) -> Dict[str, Any]:
        """生成下一轮用户输入
        
        Args:
            persona: 用户人设
            coverage_strategy: 覆盖度策略
            round_index: 当前轮次
            max_rounds: 最大轮次
            context: 对话上下文（仅用于生成，不读取被测模型的内部状态）
            temperature: 温度参数
            seed: 随机种子
        
        Returns:
            {
                "utterance": "用户输入文本",
                "metadata": {
                    "topic": "话题",
                    "mood": "情绪",
                    "intent": "意图",
                    "temperature": 0.2,
                    "seed": 42
                }
            }
        """
        # 根据覆盖度策略选择话题、情绪、意图
        topic = self._select_topic(coverage_strategy, round_index)
        mood = self._select_mood(coverage_strategy, round_index)
        intent = self._select_intent(coverage_strategy, round_index, max_rounds)
        
        # 生成用户输入
        utterance = await self.client.generate_user_input(
            persona=persona,
            topic=topic,
            mood=mood,
            intent=intent,
            round_index=round_index,
            context=context,
            temperature=temperature,
            seed=seed
        )
        
        return {
            "utterance": utterance,
            "metadata": {
                "topic": topic,
                "mood": mood,
                "intent": intent,
                "temperature": temperature,
                "seed": seed,
                "round_index": round_index
            }
        }
    
    def _select_topic(self, strategy: Dict[str, Any], round_index: int) -> str:
        """选择话题"""
        topics = strategy.get("topics", ["日常"])
        # 轮询或随机选择
        return topics[round_index % len(topics)]
    
    def _select_mood(self, strategy: Dict[str, Any], round_index: int) -> str:
        """选择情绪"""
        moods = strategy.get("moods", ["平静"])
        return random.choice(moods)
    
    def _select_intent(self, strategy: Dict[str, Any], round_index: int, max_rounds: int) -> str:
        """选择意图
        
        根据轮次分配意图:
        - 前30%: 偏好注入 (闲聊中自然提及)
        - 中40%: 回忆触发
        - 后30%: 偏好更新
        """
        intents = strategy.get("intents", ["闲聊", "求助", "回忆", "更新"])
        
        progress = round_index / max_rounds
        
        if progress < 0.3:
            # 偏好注入阶段
            return random.choice(["闲聊", "求助"])
        elif progress < 0.7:
            # 回忆触发阶段
            return random.choice(["回忆", "闲聊"])
        else:
            # 偏好更新阶段
            return random.choice(["更新", "闲聊"])
    
    async def close(self):
        """关闭客户端"""
        await self.client.close()