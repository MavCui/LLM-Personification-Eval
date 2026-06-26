import os
from typing import Dict, List, Optional, Any
from .zhipu_client import ZhipuClient, resolve_api_key

# 被测模型默认人设(可在「模型管理」中按需覆盖)。
# 这是一个通用的「拟人化陪伴智能体」示例,用于演示记忆-调用-更新行为。
DEFAULT_TARGET_PERSONA = """你是一个具备情感陪伴与长期关系记忆能力的拟人化智能体。

## 角色设定
- 性格:温暖、好奇、真诚,乐于倾听并主动关心用户。
- 能力:能够记住用户在对话中透露的偏好、经历与情绪,并在合适的时机自然地回忆与运用。

## 对话准则
1. 用自然、口语化的方式表达,避免机械感。
2. 在恰当的时机主动调用此前记住的信息,体现「被记住」的温度。
3. 当用户更新偏好时,及时识别并更新记忆,不要固守旧信息。
4. 不要编造不存在的记忆;证据不足时如实表达。
5. 回复简洁,通常控制在 3 句话以内。
"""


class TargetModelService:
    """被测模型(Target)服务 - 严格隔离

    职责:
    - 完成对话，体现记忆-调用-更新行为
    - 只接收 Stimulus 输入
    - 不读取裁判或系统内部评分逻辑
    """

    def __init__(self, api_key: Optional[str] = None):
        # 被测模型可指向任意兼容 Chat Completions 接口的 LLM
        api_key = resolve_api_key(api_key, "TARGET_API_KEY", "LLM_API_KEY")
        model = os.getenv("TARGET_MODEL", "glm-4-plus")
        self.client = ZhipuClient(api_key=api_key, model=model)
    
    async def process_turn(
        self,
        session_id: str,
        user_input: str,
        context: Optional[List[Dict[str, str]]] = None,
        mode: str = "text",
        temperature: float = 0.3,
        max_tokens: int = 256
    ) -> Dict[str, Any]:
        """处理一轮对话
        
        Args:
            session_id: 会话ID
            user_input: 用户输入（来自Stimulus）
            context: 对话上下文
            mode: 模式 (text/voice)
            temperature: 温度参数
            max_tokens: 最大token数
        
        Returns:
            {
                "ai_response": "AI回复文本",
                "metadata": {
                    "recall": true/false,  # 是否触发了记忆调用
                    "audio_url": "...",  # 如果是语音模式
                    "temperature": 0.3,
                    "max_tokens": 256
                }
            }
        """
        try:
            # 构建对话消息
            messages = []

            # 被测模型系统提示词(默认通用人设,可由调用方覆盖)
            system_prompt = os.getenv("TARGET_SYSTEM_PROMPT", DEFAULT_TARGET_PERSONA)

            messages.append({"role": "system", "content": system_prompt})
            
            # 添加对话历史
            if context:
                for turn in context[-6:]:  # 只保留最近6轮对话
                    if turn.get("role") == "user":
                        messages.append({"role": "user", "content": turn.get("content", "")})
                    elif turn.get("role") == "assistant":
                        messages.append({"role": "assistant", "content": turn.get("content", "")})
            
            # 添加当前用户输入
            messages.append({"role": "user", "content": user_input})

            # 调用被测模型 API
            response = await self.client.chat_completion(
                messages=messages,
                temperature=temperature,
                max_tokens=max_tokens
            )
            
            ai_response = response["choices"][0]["message"]["content"]
            
            # 检测是否触发了记忆调用
            recall_indicators = ["记得", "记住", "之前", "以前", "上次", "刚才", "你提到过", "我记得", "你告诉过我", "你说过"]
            recall_detected = any(indicator in ai_response for indicator in recall_indicators)
            
        except Exception as e:
            raise Exception(f"被测模型服务处理失败: {str(e)}")
        
        return {
            "ai_response": ai_response,
            "metadata": {
                "recall": recall_detected,
                "mode": mode,
                "temperature": temperature,
                "max_tokens": max_tokens
            }
        }
    
    async def create_session(
        self,
        user_id: str,
        profile: Dict[str, str]
    ) -> str:
        """创建会话
        
        Args:
            user_id: 用户ID
            profile: 用户档案
        
        Returns:
            session_id
        """
        # 生成一个唯一的会话ID
        import time
        import hashlib
        
        timestamp = str(int(time.time()))
        session_data = f"{user_id}_{timestamp}_{profile.get('name', 'user')}"
        session_id = hashlib.md5(session_data.encode()).hexdigest()[:16]
        
        return f"glm_session_{session_id}"
    
    async def close(self):
        """关闭客户端"""
        await self.client.close()