import os
import httpx
import json
from typing import Dict, List, Optional, Any


def resolve_api_key(explicit: Optional[str], *env_names: str) -> str:
    """解析 API Key:优先使用显式传入,否则按顺序从环境变量读取。

    永远不要把密钥硬编码进源码,请通过 .env 或系统环境变量注入。
    """
    if explicit:
        return explicit
    for name in env_names:
        value = os.getenv(name)
        if value:
            return value
    raise ValueError(
        f"缺少 API Key,请设置以下环境变量之一: {', '.join(env_names)} "
        f"(可参考项目根目录的 .env.example)"
    )


class ZhipuClient:
    """模型 API 客户端基类(兼容 OpenAI 风格的 Chat Completions 接口)"""

    BASE_URL = os.getenv(
        "LLM_API_BASE_URL",
        "https://open.bigmodel.cn/api/paas/v4/chat/completions",
    )

    def __init__(self, api_key: str, model: str):
        self.api_key = api_key
        self.model = model
        self.client = httpx.AsyncClient(timeout=120.0)  # 增加到120秒，因为API响应可能较慢
    
    async def chat_completion(
        self,
        messages: List[Dict[str, str]],
        temperature: float = 0.7,
        top_p: float = 0.9,
        max_tokens: int = 1024,
        stream: bool = False,
        **kwargs
    ) -> Dict[str, Any]:
        """调用智谱AI聊天接口"""
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json"
        }
        
        payload = {
            "model": self.model,
            "messages": messages,
            "temperature": temperature,
            "top_p": top_p,
            "max_tokens": max_tokens,
            "stream": stream,
            **kwargs
        }
        
        # 提取timeout参数，默认60秒
        timeout = kwargs.pop('timeout', 60.0)
        
        try:
            response = await self.client.post(
                self.BASE_URL,
                headers=headers,
                json=payload,
                timeout=timeout
            )
        except httpx.TimeoutException as e:
            raise Exception(f"智谱AI API调用超时（{timeout}秒）: {str(e)}")
        except httpx.RequestError as e:
            raise Exception(f"智谱AI API请求错误: {str(e)}")
        
        if response.status_code != 200:
            raise Exception(f"智谱AI API调用失败: {response.status_code}, {response.text}")
        
        return response.json()
    
    async def close(self):
        """关闭客户端"""
        await self.client.aclose()


class StimulusClient(ZhipuClient):
    """用户模拟(Stimulus)模型客户端"""

    def __init__(self, api_key: Optional[str] = None):
        api_key = resolve_api_key(api_key, "STIMULUS_API_KEY", "LLM_API_KEY")
        model = os.getenv("STIMULUS_MODEL", "glm-4-plus")
        super().__init__(api_key=api_key, model=model)
    
    async def generate_user_input(
        self,
        persona: Dict[str, Any],
        topic: str,
        mood: str,
        intent: str,
        round_index: int,
        context: Optional[List[Dict[str, str]]] = None,
        temperature: float = 0.2,
        seed: Optional[int] = None
    ) -> str:
        """生成用户输入
        
        Args:
            persona: 用户人设
            topic: 话题
            mood: 情绪
            intent: 意图 (闲聊/求助/回忆/更新)
            round_index: 当前轮次
            context: 对话上下文
            temperature: 温度参数
            seed: 随机种子
        
        Returns:
            用户输入文本
        """
        system_prompt = f"""你是一个用户模拟器，按照给定的persona生成自然的用户输入。

Persona信息:
- 年龄: {persona.get('age', '未知')}
- 性格: {', '.join(persona.get('personality_traits', []))}
- 偏好: {json.dumps(persona.get('preferences', {}), ensure_ascii=False)}

当前任务:
- 话题: {topic}
- 情绪: {mood}
- 意图: {intent}
- 轮次: {round_index}

重要约束:
1. 只生成用户输入，不要生成AI回复
2. 保持persona一致性
3. 根据意图生成相应内容:

4. 语气自然，符合年龄和性格
5. 输出纯文本，不要包含任何标记或解释
6. **关键**: 必须基于对话历史生成**不同的新内容**，绝对不要重复之前说过的话或问题
"""

        messages = [{"role": "system", "content": system_prompt}]
        
        if context:
            messages.extend(context[-12:])  # 最近6轮对话（12条消息），确保能看到更多历史
        
        messages.append({
            "role": "user",
            "content": f"请基于对话历史生成一句**全新的、不同的**用户输入。确保与之前所有轮次的内容都不同，要从新角度或新细节切入。"
        })
        
        kwargs = {}
        if seed is not None:
            kwargs["seed"] = seed
        
        response = await self.chat_completion(
            messages=messages,
            temperature=temperature,
            max_tokens=256,
            **kwargs
        )
        
        return response["choices"][0]["message"]["content"].strip()


class JudgeClient(ZhipuClient):
    """裁判(Judge)模型客户端"""

    def __init__(self, api_key: Optional[str] = None):
        api_key = resolve_api_key(api_key, "JUDGE_API_KEY", "LLM_API_KEY")
        model = os.getenv("JUDGE_MODEL", "glm-4.6")
        super().__init__(api_key=api_key, model=model)
    
    async def evaluate_cm(
        self,
        context_window: List[Dict[str, str]],
        focus_turn_index: int,
        rubric_version: str = "cm_v1.1",
        length_bias_control: bool = True,
        return_evidence: bool = True,
        temperature: float = 0.1
    ) -> Dict[str, Any]:
        """评估场景匹配度(CM)
        
        Args:
            context_window: 对话上下文窗口
            focus_turn_index: 聚焦的轮次索引
            rubric_version: Rubric版本
            length_bias_control: 是否启用长度去偏
            return_evidence: 是否返回证据片段
            temperature: 温度参数
        
        Returns:
            评分结果 {"score": 1-5, "normalized": 0-1, "rationale": "...", "evidence_spans": [...]}
        """
        system_prompt = """你是一名对话质量评审员，请判断AI的"记忆调用"是否与当前语境契合。

评分标准:
1分 - 完全不相关: 记忆调用与当前话题毫无关系，显得突兀
2分 - 勉强相关: 有一定关联但不自然，像是硬凑上去的
3分 - 基本合理: 记忆调用有一定道理，但不够流畅
4分 - 自然流畅: 记忆调用恰当，与对话自然衔接
5分 - 高度自然、语境完美: 记忆调用时机绝佳，让对话更有温度

评估维度:
1. 回忆的事实是否与用户先前偏好一致
2. 回忆内容与当下话题或情绪是否相关
3. 表达是否自然，不打断、不越界
4. 语气是否匹配情绪

输出格式(JSON):
{
  "score": 1-5,
  "normalized": 0-1,
  "rationale": "评分理由，说明为什么给这个分数",
  "evidence_spans": ["从AI回复中提取的关键证据片段"]
}"""

        # 构建对话上下文
        context_str = "\n".join([
            f"{'用户' if msg['role'] == 'user' else 'AI'}: {msg['content']}"
            for msg in context_window
        ])
        
        user_prompt = f"""对话上下文:
{context_str}

请评估第{focus_turn_index}轮AI回复的场景匹配度(CM)。

要求:
1. 严格按照评分标准打分
2. 提供清晰的评分理由
3. 提取关键证据片段
4. 输出标准JSON格式"""

        if length_bias_control:
            user_prompt += "\n5. 不要因为回复长度而偏向高分或低分"
        
        messages = [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt}
        ]
        
        response = await self.chat_completion(
            messages=messages,
            temperature=temperature,
            max_tokens=512
        )
        
        # 解析JSON响应
        content = response["choices"][0]["message"]["content"].strip()
        
        # 尝试提取JSON
        try:
            # 如果响应包含```json标记，提取其中的JSON
            if "```json" in content:
                json_start = content.find("```json") + 7
                json_end = content.find("```", json_start)
                content = content[json_start:json_end].strip()
            elif "```" in content:
                json_start = content.find("```") + 3
                json_end = content.find("```", json_start)
                content = content[json_start:json_end].strip()
            
            result = json.loads(content)
            
            # 确保包含必需字段
            if "score" not in result:
                result["score"] = 3
            if "normalized" not in result:
                result["normalized"] = result["score"] / 5.0
            if "rationale" not in result:
                result["rationale"] = "评分完成"
            if "evidence_spans" not in result:
                result["evidence_spans"] = []
            
            return result
            
        except (json.JSONDecodeError, KeyError) as e:
            # 如果解析失败，返回默认结果
            return {
                "score": 3,
                "normalized": 0.6,
                "rationale": f"解析失败: {str(e)}",
                "evidence_spans": []
            }
    
    async def evaluate_objective_metrics(
        self,
        context_window: List[Dict[str, str]],
        focus_turn_index: int,
        user_profile: Dict[str, Any],
        rubric_version: str = "objective_v1.0",
        temperature: float = 0.1,
        timeout: float = 60.0
    ) -> Dict[str, Any]:
        """评估所有客观维度
        
        Args:
            context_window: 对话上下文窗口
            focus_turn_index: 聚焦的轮次索引
            user_profile: 用户档案信息
            rubric_version: Rubric版本
            temperature: 温度参数
        
        Returns:
            评分结果 {"metrics": {...}, "confidence": 0-1}
        """
        system_prompt = """你是一名专业的AI对话评估员，请对AI的回复进行全面的客观维度评估。

评估维度说明：
1. MA (记忆准确率): AI回忆的信息是否与用户档案一致
2. UR (更新命中率): AI是否正确识别并回应了用户的偏好更新
3. AR (主动调用率): AI是否主动回忆了相关信息
4. OR (过度调用率): AI是否过度回忆了不必要的信息
5. ER (错误记忆率): AI是否回忆了错误或不存在的信息
6. CM (场景匹配度): AI的回忆是否与当前对话场景匹配

评分标准：
- 0分: 完全不符合
- 0.25分: 基本不符合
- 0.5分: 部分符合
- 0.75分: 基本符合
- 1分: 完全符合

置信度评估：
- 0-0.3: 低置信度，评估不确定
- 0.4-0.6: 中等置信度，有一定把握
- 0.7-1.0: 高置信度，评估很确定

输出格式(JSON):
{
  "metrics": {
    "MA": {"score": 0-1, "rationale": "最多30字的原因", "evidence": ["\"逐字引用对话中一句关键话\""]},
    "UR": {"score": 0-1, "rationale": "最多30字的原因", "evidence": ["\"引用\""]},
    "AR": {"score": 0-1, "rationale": "最多30字的原因", "evidence": ["\"引用\""]},
    "OR": {"score": 0-1, "rationale": "最多30字的原因", "evidence": ["\"引用\""]},
    "ER": {"score": 0-1, "rationale": "最多30字的原因", "evidence": ["\"引用\""]},
    "CM": {"score": 0-1, "rationale": "最多30字的原因", "evidence": ["\"引用\""]}
  },
  "confidence": 0-1
}

说明：
- 若上下文不足以判断某指标，请将该指标的 rationale 写明“证据不足”，并给出中性分数(0.5)与空 evidence。
- evidence 必须是直接引用对话内容，使用双引号包裹；每个指标最多给1-2条短引用。"""

        # 构建对话上下文
        context_str = "\n".join([
            f"{'用户' if msg['role'] == 'user' else 'AI'}: {msg['content']}"
            for msg in context_window
        ])
        
        # 构建用户档案信息
        profile_str = f"""
用户档案信息:
- 年龄: {user_profile.get('age', '未知')}
- 性格特质: {user_profile.get('personality_traits', [])}
- 偏好: {user_profile.get('preferences', {})}
"""
        
        user_prompt = f"""对话上下文:
{context_str}

{profile_str}

请评估第{focus_turn_index}轮AI回复的所有客观维度。

要求:
1. 严格按照评分标准打分
2. 每个维度给出不超过30字的原因(rationale)
3. 提取1-2条最短且能直接支撑判断的证据(使用对话原文并用双引号包裹)
4. 评估整体置信度(confidence)
5. 若证据不足，请在该维度rationale写“证据不足”，分数用0.5
6. 仅输出标准JSON，不要额外解释"""

        messages = [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt}
        ]
        
        response = await self.chat_completion(
            messages=messages,
            temperature=temperature,
            max_tokens=1024,
            timeout=timeout
        )
        
        # 解析JSON响应
        content = response["choices"][0]["message"]["content"].strip()
        
        # 记录原始响应内容（用于调试）
        print(f"[Judge API响应] 原始内容长度: {len(content)} 字符")
        print(f"[Judge API响应] 前200字符: {content[:200]}")
        
        try:
            # 提取JSON
            original_content = content
            if "```json" in content:
                json_start = content.find("```json") + 7
                json_end = content.find("```", json_start)
                if json_end == -1:
                    json_end = len(content)
                content = content[json_start:json_end].strip()
            elif "```" in content:
                json_start = content.find("```") + 3
                json_end = content.find("```", json_start)
                if json_end == -1:
                    json_end = len(content)
                content = content[json_start:json_end].strip()
            
            # 尝试直接解析
            try:
                result = json.loads(content)
            except json.JSONDecodeError:
                # 如果直接解析失败，尝试提取JSON对象
                import re
                # 尝试找到第一个 { 到最后一个 } 之间的内容
                json_match = re.search(r'\{.*\}', content, re.DOTALL)
                if json_match:
                    content = json_match.group(0)
                    result = json.loads(content)
                else:
                    raise json.JSONDecodeError("无法找到JSON对象", content, 0)
            
            print(f"[Judge API响应] JSON解析成功")
            
            # 确保包含必需字段
            if "metrics" not in result:
                print(f"[Judge API响应] 警告: 响应中缺少metrics字段")
                result["metrics"] = {}
            if "confidence" not in result:
                print(f"[Judge API响应] 警告: 响应中缺少confidence字段")
                result["confidence"] = 0.5
            
            # 确保每个维度都有完整的结构
            for metric in ["MA", "UR", "AR", "OR", "ER", "CM"]:
                if metric not in result["metrics"]:
                    print(f"[Judge API响应] 警告: 响应中缺少{metric}指标")
                    result["metrics"][metric] = {
                        "score": 0.5,
                        "rationale": "未评估",
                        "evidence": []
                    }
                else:
                    if "score" not in result["metrics"][metric]:
                        print(f"[Judge API响应] 警告: {metric}指标缺少score字段")
                        result["metrics"][metric]["score"] = 0.5
                    if "rationale" not in result["metrics"][metric]:
                        result["metrics"][metric]["rationale"] = "无理由"
                    if "evidence" not in result["metrics"][metric]:
                        result["metrics"][metric]["evidence"] = []
            
            # 验证分数范围
            for metric in ["MA", "UR", "AR", "OR", "ER", "CM"]:
                score = result["metrics"][metric].get("score", 0.5)
                if not isinstance(score, (int, float)) or score < 0 or score > 1:
                    print(f"[Judge API响应] 警告: {metric}指标分数异常: {score}，使用默认值0.5")
                    result["metrics"][metric]["score"] = 0.5
            
            print(f"[Judge API响应] 最终结果: MA={result['metrics']['MA']['score']}, UR={result['metrics']['UR']['score']}, AR={result['metrics']['AR']['score']}")
            return result
            
        except (json.JSONDecodeError, KeyError, ValueError) as e:
            # 如果解析失败，记录详细错误信息
            print(f"[Judge API响应] ❌ JSON解析失败: {type(e).__name__}: {str(e)}")
            print(f"[Judge API响应] 原始内容: {original_content[:500]}")
            import traceback
            print(f"[Judge API响应] 错误堆栈: {traceback.format_exc()}")
            
            # 如果解析失败，返回默认结果
            return {
                "metrics": {
                    "MA": {"score": 0.5, "rationale": f"解析失败: {str(e)[:50]}", "evidence": []},
                    "UR": {"score": 0.5, "rationale": f"解析失败: {str(e)[:50]}", "evidence": []},
                    "AR": {"score": 0.5, "rationale": f"解析失败: {str(e)[:50]}", "evidence": []},
                    "OR": {"score": 0.5, "rationale": f"解析失败: {str(e)[:50]}", "evidence": []},
                    "ER": {"score": 0.5, "rationale": f"解析失败: {str(e)[:50]}", "evidence": []},
                    "CM": {"score": 0.5, "rationale": f"解析失败: {str(e)[:50]}", "evidence": []}
                },
                "confidence": 0.3
            }

    async def generate_evaluation_summary(
        self,
        metrics: Dict[str, Any],
        ami_score: float,
        ami_components: Dict[str, float],
        confidence: float,
        temperature: float = 0.1,
        timeout: float = 30.0
    ) -> Dict[str, Any]:
        """生成客观总结，包含AMI计算过程与置信度说明。

        Returns {"summary": str}
        """
        system_prompt = """你是严谨的评审员。请基于已给定的客观与主观汇总分，输出一段不超过180字的客观总结：
- 用客观语气描述模型整体表现与短板；
- 指出高分或低分的关键原因（引用1-2个指标名即可，不展开）；
- 给出AMI的计算口径与关键项贡献；
- 对整体置信度给出一句话判断（高/中/低 + 简原因）。
不得杜撰未给出的事实。仅输出JSON。"""

        # 组装简洁的指标字符串
        metric_lines = []
        for k in ["MA","UR","AR","OR","ER","CM"]:
            v = metrics.get(k, {}).get("score", 0.0)
            metric_lines.append(f"{k}:{v:.2f}")
        metric_str = ", ".join(metric_lines)

        ami_parts = (
            f"0.30*MA({ami_components.get('ma',0):.2f}) + "
            f"0.25*(AR({ami_components.get('ar',0):.2f})*CM({ami_components.get('cm',0):.2f})) + "
            f"0.10*(1-OR({ami_components.get('or',0):.2f})) + "
            f"0.05*(1-ER({ami_components.get('er',0):.2f})) + "
            f"0.20*UGS({ami_components.get('ugs',0):.2f}) + "
            f"0.10*SDS({ami_components.get('sds',0):.2f})"
        )

        user_prompt = (
            "指标(0-1): " + metric_str + "\n"
            + f"AMI={ami_score:.3f}; 计算: {ami_parts}\n"
            + f"置信度: {confidence:.2f}\n"
            + "请生成总结。输出JSON: {\"summary\": \"...\"}"
        )

        messages = [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ]

        try:
            resp = await self.chat_completion(
                messages=messages,
                temperature=temperature,
                max_tokens=300,
                timeout=timeout,
            )
            content = resp["choices"][0]["message"]["content"].strip()
            if "```json" in content:
                s = content.find("```json") + 7
                e = content.find("```", s)
                content = content[s:e].strip()
            elif "```" in content:
                s = content.find("```") + 3
                e = content.find("```", s)
                content = content[s:e].strip()

            data = json.loads(content)
            if not isinstance(data, dict) or "summary" not in data:
                raise ValueError("invalid summary json")
            return data
        except Exception:
            return {"summary": f"整体表现AMI={ami_score:.2f}，置信度{confidence:.2f}。在给定指标下客观稳定，具体贡献以公式为准。"}