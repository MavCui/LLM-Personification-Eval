import { Conversation, EvaluationResult, TurnResponse, SubjectiveRatingRequest, EvaluationResponse, ExportResponse } from '@/types';

const API_BASE_URL = 'http://localhost:8000/api/v1';

export const api = {
  // 会话管理
  async createConversation(userId: string, profilePreset: string = 'default'): Promise<{ session_id: string; profile: Record<string, string> }> {
    const response = await fetch(`${API_BASE_URL}/sessions/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        user_id: userId, 
        persona_id: 'default_persona',
        coverage_policy: {
          topics: ['日常', '学习', '娱乐'],
          moods: ['开心', '平静', '焦虑'],
          intents: ['闲聊', '求助', '回忆', '更新']
        },
        min_rounds: 10,
        max_rounds: 20,
        topics: ['日常', '学习', '娱乐'],
        user_profile: {
          age: 25,
          personality_traits: ['活泼', '好奇'],
          preferences: {
            music: '德彪西',
            drink: '拿铁',
            pet: '猫'
          }
        }
      }),
    });
    if (!response.ok) throw new Error('Failed to create session');
    const result = await response.json();
    return { session_id: result.session_id, profile: result.user_profile || {} };
  },

  async addTurn(sessionId: string, turnData: { turn_id: number; turn_type: string; user_message: string; triggered_slots: string[] }): Promise<TurnResponse> {
    // 每轮使用不同的seed和时间戳，确保生成多样性
    const seed = turnData.turn_id ? turnData.turn_id * 1000 + Date.now() % 1000 : undefined;
    const response = await fetch(`${API_BASE_URL}/sessions/${sessionId}/turns`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        temperature: 0.8,  // 提高温度增加多样性
        seed: seed  // 每轮不同的seed
      }),
    });
    if (!response.ok) throw new Error('Failed to add turn');
    return response.json();
  },

  async getConversation(sessionId: string): Promise<Conversation> {
    const response = await fetch(`${API_BASE_URL}/sessions/${sessionId}`);
    if (!response.ok) throw new Error('Failed to get session');
    const session = await response.json();
    
    // 获取轮次数据
    const turnsResponse = await fetch(`${API_BASE_URL}/sessions/${sessionId}/turns`);
    const turns = turnsResponse.ok ? await turnsResponse.json() : [];
    
    return {
      session_id: session.session_id,
      user_id: session.user_id,
      profile: session.user_profile || {},
      turns: turns.map((turn: any) => ({
        turn_id: turn.turn_index,
        turn_type: turn.turn_type || 'preference_injection',
        user_message: turn.stimulus_input || '',
        ai_response: turn.target_output || '',
        triggered_slots: turn.triggered_slots || [],
        timestamp: turn.created_at
      })),
      created_at: session.created_at,
      status: session.status
    };
  },

  async listConversations(): Promise<{ conversations: Conversation[] }> {
    // 暂时返回空数组，因为后端没有这个端点
    return { conversations: [] };
  },

  // 评测
  async evaluateConversation(sessionId: string, subjectiveData?: { ugs_items: Record<string, number>; sds_items: Record<string, number>; trust_items: Record<string, number> }): Promise<any> {
    try {
      // 创建一个带超时的fetch请求（3分钟超时，因为Judge服务可能需要较长时间）
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3 * 60 * 1000); // 3分钟超时
      
      try {
        const response = await fetch(`${API_BASE_URL}/evaluation/${sessionId}/execute`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(subjectiveData || {}),
          signal: controller.signal,
        });
        clearTimeout(timeoutId);
      
        if (!response.ok) {
          let errorMessage = `HTTP ${response.status}: ${response.statusText}`;
          try {
            const errorData = await response.json();
            if (errorData.detail) {
              errorMessage = errorData.detail;
            } else if (errorData.message) {
              errorMessage = errorData.message;
            }
          } catch (e) {
            const errorText = await response.text();
            if (errorText) {
              errorMessage = errorText;
            }
          }
          const error = new Error(errorMessage);
          (error as any).status = response.status;
          throw error;
        }
        
        return await response.json();
      } catch (fetchError: any) {
        clearTimeout(timeoutId);
        if (fetchError.name === 'AbortError') {
          throw new Error('评测请求超时（3分钟），Judge服务可能需要较长时间。请检查后端日志或稍后重试。');
        }
        throw fetchError;
      }
    } catch (error: any) {
      // 如果是网络错误，添加更多上下文
      if (error.name === 'TypeError' && error.message.includes('fetch')) {
        throw new Error(`无法连接到后端服务: ${API_BASE_URL}。请确保后端服务正在运行。`);
      }
      // 如果是超时错误，已经在上面的catch中处理了
      if (error.message.includes('超时')) {
        throw error;
      }
      throw error;
    }
  },

  async getEvaluationResult(sessionId: string): Promise<EvaluationResult> {
    const response = await fetch(`${API_BASE_URL}/evaluation/${sessionId}/result`);
    if (!response.ok) throw new Error('Failed to get evaluation result');
    return response.json();
  },

  async exportReport(sessionId: string, format: string = 'json'): Promise<ExportResponse> {
    const response = await fetch(`${API_BASE_URL}/evaluation/${sessionId}/export?format=${format}`, {
      method: 'POST',
    });
    if (!response.ok) throw new Error('Failed to export report');
    return response.json();
  },

  // 三模型管理
  async getPromptVersions(modelType: string): Promise<any[]> {
    const response = await fetch(`${API_BASE_URL}/config/prompts?model_type=${modelType}`);
    if (!response.ok) throw new Error('Failed to get prompt versions');
    return response.json();
  },

  async createPromptVersion(data: any): Promise<any> {
    const response = await fetch(`${API_BASE_URL}/config/prompts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!response.ok) throw new Error('Failed to create prompt version');
    return response.json();
  },

  async activatePromptVersion(promptId: number, operator?: string): Promise<any> {
    const response = await fetch(`${API_BASE_URL}/config/prompts/${promptId}/activate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ operator }),
    });
    if (!response.ok) throw new Error('Failed to activate prompt version');
    return response.json();
  },

  // 配置管理
  async getCoverageStrategies(): Promise<any[]> {
    const response = await fetch(`${API_BASE_URL}/config/coverage-strategies`);
    if (!response.ok) throw new Error('Failed to get coverage strategies');
    return response.json();
  },

  async createCoverageStrategy(data: any): Promise<any> {
    const response = await fetch(`${API_BASE_URL}/config/coverage-strategies`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!response.ok) throw new Error('Failed to create coverage strategy');
    return response.json();
  },

  async updateCoverageStrategy(id: number, data: any): Promise<any> {
    const response = await fetch(`${API_BASE_URL}/config/coverage-strategies/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!response.ok) throw new Error('Failed to update coverage strategy');
    return response.json();
  },

  async getPersonaTemplates(): Promise<any[]> {
    const response = await fetch(`${API_BASE_URL}/config/personas`);
    if (!response.ok) throw new Error('Failed to get persona templates');
    return response.json();
  },

  async createPersonaTemplate(data: any): Promise<any> {
    const response = await fetch(`${API_BASE_URL}/config/personas`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!response.ok) throw new Error('Failed to create persona template');
    return response.json();
  },

  async updatePersonaTemplate(id: number, data: any): Promise<any> {
    const response = await fetch(`${API_BASE_URL}/config/personas/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!response.ok) throw new Error('Failed to update persona template');
    return response.json();
  },

  // Badcase管理
  async getBadcases(): Promise<any[]> {
    const response = await fetch(`${API_BASE_URL}/evaluation/badcases`);
    if (!response.ok) throw new Error('Failed to get badcases');
    return response.json();
  },

  // 批次报告
  async getBatchReports(): Promise<any[]> {
    const response = await fetch(`${API_BASE_URL}/reports/batches`);
    if (!response.ok) throw new Error('Failed to get batch reports');
    return response.json();
  },

  async getBatchComparison(): Promise<any> {
    const response = await fetch(`${API_BASE_URL}/reports/batch-comparison`);
    if (!response.ok) throw new Error('Failed to get batch comparison');
    return response.json();
  },

  async exportBatchReport(batchId: string): Promise<any> {
    const response = await fetch(`${API_BASE_URL}/reports/batches/${batchId}/export`);
    if (!response.ok) throw new Error('Failed to export batch report');
    return response.json();
  },

  // 审计日志
  async getAuditLogs(): Promise<any[]> {
    const response = await fetch(`${API_BASE_URL}/config/audit-logs`);
    if (!response.ok) throw new Error('Failed to get audit logs');
    return response.json();
  },
};