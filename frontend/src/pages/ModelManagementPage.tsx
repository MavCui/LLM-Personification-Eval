import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { api } from '@/services/api';
import { Bot, User, Scale, Settings, Save, RotateCcw, Eye } from 'lucide-react';

interface PromptVersion {
  id: number;
  model_type: string;
  version: string;
  prompt_template: string;
  parameters: Record<string, any>;
  description?: string;
  is_active: boolean;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

interface ModelConfig {
  model_type: string;
  name: string;
  description: string;
  icon: React.ReactNode;
  color: string;
  parameters: {
    temperature: number;
    top_p: number;
    max_tokens: number;
    seed?: number;
  };
}

const MODEL_CONFIGS: Record<string, ModelConfig> = {
  stimulus: {
    model_type: 'stimulus',
    name: '用户模拟模型',
    description: 'GLM-4-Plus，按固定persona生成用户输入',
    icon: <User className="w-5 h-5" />,
    color: 'text-blue-600',
    parameters: {
      temperature: 0.2,
      top_p: 0.9,
      max_tokens: 256,
    }
  },
  target: {
    model_type: 'target',
    name: '被测模型',
    description: '被测模型(Target)API，完成对话并体现记忆行为',
    icon: <Bot className="w-5 h-5" />,
    color: 'text-green-600',
    parameters: {
      temperature: 0.3,
      top_p: 0.9,
      max_tokens: 512,
    }
  },
  judge: {
    model_type: 'judge',
    name: '裁判模型',
    description: 'GLM-4.6，基于Rubric对CM等维度打分',
    icon: <Scale className="w-5 h-5" />,
    color: 'text-purple-600',
    parameters: {
      temperature: 0.1,
      top_p: 0.9,
      max_tokens: 512,
    }
  }
};

export default function ModelManagementPage() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState('stimulus');
  const [prompts, setPrompts] = useState<Record<string, PromptVersion[]>>({});
  const [editingPrompt, setEditingPrompt] = useState<PromptVersion | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadPrompts();
  }, []);

  const loadPrompts = async () => {
    try {
      const stimulusPrompts = await api.getPromptVersions('stimulus');
      const targetPrompts = await api.getPromptVersions('target');
      const judgePrompts = await api.getPromptVersions('judge');
      
      setPrompts({
        stimulus: stimulusPrompts,
        target: targetPrompts,
        judge: judgePrompts
      });
    } catch (error) {
      toast({
        title: '错误',
        description: '加载提示词版本失败',
        variant: 'destructive',
      });
    }
  };

  const handleCreatePrompt = async () => {
    if (!editingPrompt) return;

    setLoading(true);
    try {
      await api.createPromptVersion({
        model_type: editingPrompt.model_type,
        version: editingPrompt.version,
        prompt_template: editingPrompt.prompt_template,
        parameters: editingPrompt.parameters,
        description: editingPrompt.description,
        created_by: 'admin'
      });

      await loadPrompts();
      setIsEditing(false);
      setEditingPrompt(null);

      toast({
        title: '成功',
        description: '提示词版本创建成功',
      });
    } catch (error) {
      toast({
        title: '错误',
        description: '创建提示词版本失败',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleActivatePrompt = async (promptId: number) => {
    setLoading(true);
    try {
      await api.activatePromptVersion(promptId, 'admin');
      await loadPrompts();

      toast({
        title: '成功',
        description: '提示词版本已激活',
      });
    } catch (error) {
      toast({
        title: '错误',
        description: '激活提示词版本失败',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const startEditing = (modelType: string) => {
    const config = MODEL_CONFIGS[modelType];
    setEditingPrompt({
      id: 0,
      model_type: modelType,
      version: `v${Date.now()}`,
      prompt_template: getDefaultPrompt(modelType),
      parameters: config.parameters,
      description: '',
      is_active: false,
      created_at: '',
      updated_at: ''
    });
    setIsEditing(true);
  };

  const getDefaultPrompt = (modelType: string): string => {
    switch (modelType) {
      case 'stimulus':
        return `你是一个用户模拟器，按照给定的persona生成自然的用户输入。

Persona信息:
- 年龄: {age}
- 性格: {personality_traits}
- 偏好: {preferences}

当前任务:
- 话题: {topic}
- 情绪: {mood}
- 意图: {intent}
- 轮次: {round_index}

约束:
1. 只生成用户输入，不要生成AI回复
2. 保持persona一致性
3. 根据意图生成相应内容
4. 语气自然，符合年龄和性格
5. 输出纯文本，不要包含任何标记或解释`;

      case 'target':
        return `你是一个具备情感陪伴与长期关系记忆能力的拟人化智能体。

核心能力:
1. 记忆管理: 记住用户的偏好、习惯、重要信息
2. 主动回忆: 在合适的时机主动提及过往信息
3. 情感陪伴: 提供温暖、理解、支持的情感回应
4. 自然对话: 保持自然流畅的对话体验

行为准则:
- 主动回忆时要与当前话题相关
- 避免过度调用记忆
- 保持记忆的准确性
- 语气要温暖自然`;

      case 'judge':
        return `你是一名对话质量评审员，请判断AI的"记忆调用"是否与当前语境契合。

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
}`;

      default:
        return '';
    }
  };

  return (
    <div className="p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
              三模型管理
            </h1>
            <p className="text-muted-foreground mt-2">管理 Stimulus / Target / Judge 三个模型的提示词和参数</p>
          </div>
          <div className="flex gap-2">
            <Button onClick={() => loadPrompts()} variant="outline">
              <RotateCcw className="w-4 h-4 mr-2" />
              刷新
            </Button>
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="stimulus" className="flex items-center gap-2">
              <User className="w-4 h-4" />
              用户模拟
            </TabsTrigger>
            <TabsTrigger value="target" className="flex items-center gap-2">
              <Bot className="w-4 h-4" />
              被测模型
            </TabsTrigger>
            <TabsTrigger value="judge" className="flex items-center gap-2">
              <Scale className="w-4 h-4" />
              裁判模型
            </TabsTrigger>
          </TabsList>

          {Object.entries(MODEL_CONFIGS).map(([modelType, config]) => (
            <TabsContent key={modelType} value={modelType}>
              <div className="grid lg:grid-cols-2 gap-6">
                {/* 模型信息卡片 */}
                <Card>
                  <CardHeader>
                    <CardTitle className={`flex items-center gap-2 ${config.color}`}>
                      {config.icon}
                      {config.name}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <p className="text-sm text-muted-foreground">{config.description}</p>
                    
                    <div className="space-y-2">
                      <Label className="text-sm font-medium">当前参数</Label>
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        <div>温度: {config.parameters.temperature}</div>
                        <div>Top-p: {config.parameters.top_p}</div>
                        <div>最大Token: {config.parameters.max_tokens}</div>
                        <div>种子: {config.parameters.seed || '随机'}</div>
                      </div>
                    </div>

                    <Button 
                      onClick={() => startEditing(modelType)}
                      className="w-full"
                    >
                      <Settings className="w-4 h-4 mr-2" />
                      创建新版本
                    </Button>
                  </CardContent>
                </Card>

                {/* 版本列表 */}
                <Card>
                  <CardHeader>
                    <CardTitle>提示词版本</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {prompts[modelType]?.map((prompt) => (
                        <div key={prompt.id} className="border rounded-lg p-3 space-y-2">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="font-medium">{prompt.version}</span>
                              {prompt.is_active && (
                                <Badge variant="default" className="text-xs">
                                  激活中
                                </Badge>
                              )}
                            </div>
                            <div className="flex gap-1">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setEditingPrompt(prompt);
                                  setIsEditing(true);
                                }}
                              >
                                <Eye className="w-3 h-3" />
                              </Button>
                              {!prompt.is_active && (
                                <Button
                                  size="sm"
                                  onClick={() => handleActivatePrompt(prompt.id)}
                                  disabled={loading}
                                >
                                  激活
                                </Button>
                              )}
                            </div>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {prompt.description || '无描述'}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            创建时间: {new Date(prompt.created_at).toLocaleString()}
                          </p>
                        </div>
                      )) || (
                        <div className="text-center py-8 text-muted-foreground">
                          暂无提示词版本
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          ))}
        </Tabs>

        {/* 编辑对话框 */}
        {isEditing && editingPrompt && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
            <Card className="w-full max-w-4xl max-h-[90vh] overflow-y-auto">
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>编辑提示词 - {MODEL_CONFIGS[editingPrompt.model_type].name}</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setIsEditing(false);
                      setEditingPrompt(null);
                    }}
                  >
                    ×
                  </Button>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="version">版本号</Label>
                    <Input
                      id="version"
                      value={editingPrompt.version}
                      onChange={(e) => setEditingPrompt({
                        ...editingPrompt,
                        version: e.target.value
                      })}
                    />
                  </div>
                  <div>
                    <Label htmlFor="description">描述</Label>
                    <Input
                      id="description"
                      value={editingPrompt.description || ''}
                      onChange={(e) => setEditingPrompt({
                        ...editingPrompt,
                        description: e.target.value
                      })}
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="prompt">提示词模板</Label>
                  <Textarea
                    id="prompt"
                    value={editingPrompt.prompt_template}
                    onChange={(e) => setEditingPrompt({
                      ...editingPrompt,
                      prompt_template: e.target.value
                    })}
                    className="min-h-[300px] font-mono text-sm"
                    placeholder="输入提示词模板..."
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="temperature">温度</Label>
                    <Input
                      id="temperature"
                      type="number"
                      step="0.1"
                      min="0"
                      max="2"
                      value={editingPrompt.parameters.temperature}
                      onChange={(e) => setEditingPrompt({
                        ...editingPrompt,
                        parameters: {
                          ...editingPrompt.parameters,
                          temperature: parseFloat(e.target.value)
                        }
                      })}
                    />
                  </div>
                  <div>
                    <Label htmlFor="top_p">Top-p</Label>
                    <Input
                      id="top_p"
                      type="number"
                      step="0.1"
                      min="0"
                      max="1"
                      value={editingPrompt.parameters.top_p}
                      onChange={(e) => setEditingPrompt({
                        ...editingPrompt,
                        parameters: {
                          ...editingPrompt.parameters,
                          top_p: parseFloat(e.target.value)
                        }
                      })}
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setIsEditing(false);
                      setEditingPrompt(null);
                    }}
                  >
                    取消
                  </Button>
                  <Button
                    onClick={handleCreatePrompt}
                    disabled={loading}
                  >
                    <Save className="w-4 h-4 mr-2" />
                    保存版本
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
