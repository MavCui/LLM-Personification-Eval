import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { api } from '@/services/api';
import { Settings, Save, RotateCcw, Plus, Trash2, Eye } from 'lucide-react';

interface CoverageStrategy {
  id: number;
  strategy_id: string;
  name: string;
  description?: string;
  topics: string[];
  moods: string[];
  intents: string[];
  min_rounds: number;
  max_rounds: number;
  recall_trigger_count: number;
  update_trigger_count: number;
  version: string;
  is_active: boolean;
  created_at: string;
}

interface PersonaTemplate {
  id: number;
  persona_id: string;
  name: string;
  description?: string;
  age?: number;
  personality_traits: string[];
  preferences: Record<string, string>;
  background?: string;
  version: string;
  is_active: boolean;
  created_at: string;
}

export default function ConfigCenterPage() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState('coverage');
  const [coverageStrategies, setCoverageStrategies] = useState<CoverageStrategy[]>([]);
  const [personaTemplates, setPersonaTemplates] = useState<PersonaTemplate[]>([]);
  const [editingStrategy, setEditingStrategy] = useState<CoverageStrategy | null>(null);
  const [editingPersona, setEditingPersona] = useState<PersonaTemplate | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [strategies, personas] = await Promise.all([
        api.getCoverageStrategies(),
        api.getPersonaTemplates()
      ]);
      setCoverageStrategies(strategies);
      setPersonaTemplates(personas);
    } catch (error) {
      toast({
        title: '错误',
        description: '加载配置数据失败',
        variant: 'destructive',
      });
    }
  };

  const handleSaveStrategy = async () => {
    if (!editingStrategy) return;

    setLoading(true);
    try {
      if (editingStrategy.id === 0) {
        // 创建新策略
        await api.createCoverageStrategy({
          strategy_id: editingStrategy.strategy_id,
          name: editingStrategy.name,
          topics: editingStrategy.topics,
          moods: editingStrategy.moods,
          intents: editingStrategy.intents,
          min_rounds: editingStrategy.min_rounds,
          max_rounds: editingStrategy.max_rounds,
          recall_trigger_count: editingStrategy.recall_trigger_count,
          update_trigger_count: editingStrategy.update_trigger_count,
          version: editingStrategy.version,
          description: editingStrategy.description
        });
      } else {
        // 更新现有策略
        await api.updateCoverageStrategy(editingStrategy.id, editingStrategy);
      }

      await loadData();
      setIsEditing(false);
      setEditingStrategy(null);

      toast({
        title: '成功',
        description: '覆盖度策略保存成功',
      });
    } catch (error) {
      toast({
        title: '错误',
        description: '保存覆盖度策略失败',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSavePersona = async () => {
    if (!editingPersona) return;

    setLoading(true);
    try {
      if (editingPersona.id === 0) {
        // 创建新Persona
        await api.createPersonaTemplate({
          persona_id: editingPersona.persona_id,
          name: editingPersona.name,
          personality_traits: editingPersona.personality_traits,
          preferences: editingPersona.preferences,
          age: editingPersona.age,
          background: editingPersona.background,
          version: editingPersona.version,
          description: editingPersona.description
        });
      } else {
        // 更新现有Persona
        await api.updatePersonaTemplate(editingPersona.id, editingPersona);
      }

      await loadData();
      setIsEditing(false);
      setEditingPersona(null);

      toast({
        title: '成功',
        description: 'Persona模板保存成功',
      });
    } catch (error) {
      toast({
        title: '错误',
        description: '保存Persona模板失败',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const startEditingStrategy = () => {
    setEditingStrategy({
      id: 0,
      strategy_id: `strategy_${Date.now()}`,
      name: '',
      description: '',
      topics: ['日常', '学习', '娱乐'],
      moods: ['开心', '平静', '焦虑'],
      intents: ['闲聊', '求助', '回忆', '更新'],
      min_rounds: 10,
      max_rounds: 20,
      recall_trigger_count: 2,
      update_trigger_count: 1,
      version: 'v1.0',
      is_active: false,
      created_at: ''
    });
    setIsEditing(true);
  };

  const startEditingPersona = () => {
    setEditingPersona({
      id: 0,
      persona_id: `persona_${Date.now()}`,
      name: '',
      description: '',
      age: 25,
      personality_traits: ['活泼', '好奇'],
      preferences: {
        music: '流行音乐',
        drink: '咖啡',
        food: '中餐'
      },
      background: '',
      version: 'v1.0',
      is_active: false,
      created_at: ''
    });
    setIsEditing(true);
  };

  return (
    <div className="p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
              配置中心
            </h1>
            <p className="text-muted-foreground mt-2">管理覆盖度策略、Persona模板和系统参数</p>
          </div>
          <div className="flex gap-2">
            <Button onClick={() => loadData()} variant="outline">
              <RotateCcw className="w-4 h-4 mr-2" />
              刷新
            </Button>
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="coverage">覆盖度策略</TabsTrigger>
            <TabsTrigger value="persona">Persona模板</TabsTrigger>
          </TabsList>

          {/* 覆盖度策略 */}
          <TabsContent value="coverage">
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h2 className="text-2xl font-semibold">覆盖度策略管理</h2>
                <Button onClick={startEditingStrategy}>
                  <Plus className="w-4 h-4 mr-2" />
                  新建策略
                </Button>
              </div>

              <div className="grid gap-4">
                {coverageStrategies.map((strategy) => (
                  <Card key={strategy.id}>
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <div>
                          <CardTitle className="flex items-center gap-2">
                            {strategy.name}
                            {strategy.is_active && (
                              <Badge variant="default">激活中</Badge>
                            )}
                          </CardTitle>
                          <p className="text-sm text-muted-foreground mt-1">
                            {strategy.description || '无描述'}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setEditingStrategy(strategy);
                              setIsEditing(true);
                            }}
                          >
                            <Eye className="w-3 h-3" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setEditingStrategy(strategy);
                              setIsEditing(true);
                            }}
                          >
                            编辑
                          </Button>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                        <div>
                          <Label className="text-xs text-muted-foreground">话题</Label>
                          <p>{strategy.topics.join(', ')}</p>
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground">情绪</Label>
                          <p>{strategy.moods.join(', ')}</p>
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground">轮次范围</Label>
                          <p>{strategy.min_rounds}-{strategy.max_rounds}</p>
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground">触发点</Label>
                          <p>回忆:{strategy.recall_trigger_count} 更新:{strategy.update_trigger_count}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          </TabsContent>

          {/* Persona模板 */}
          <TabsContent value="persona">
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h2 className="text-2xl font-semibold">Persona模板管理</h2>
                <Button onClick={startEditingPersona}>
                  <Plus className="w-4 h-4 mr-2" />
                  新建模板
                </Button>
              </div>

              <div className="grid gap-4">
                {personaTemplates.map((persona) => (
                  <Card key={persona.id}>
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <div>
                          <CardTitle className="flex items-center gap-2">
                            {persona.name}
                            {persona.is_active && (
                              <Badge variant="default">激活中</Badge>
                            )}
                          </CardTitle>
                          <p className="text-sm text-muted-foreground mt-1">
                            {persona.description || '无描述'}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setEditingPersona(persona);
                              setIsEditing(true);
                            }}
                          >
                            <Eye className="w-3 h-3" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setEditingPersona(persona);
                              setIsEditing(true);
                            }}
                          >
                            编辑
                          </Button>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                        <div>
                          <Label className="text-xs text-muted-foreground">年龄</Label>
                          <p>{persona.age || '未设置'}</p>
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground">性格</Label>
                          <p>{persona.personality_traits.join(', ')}</p>
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground">偏好</Label>
                          <p>{Object.entries(persona.preferences).map(([k, v]) => `${k}:${v}`).join(', ')}</p>
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground">版本</Label>
                          <p>{persona.version}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          </TabsContent>
        </Tabs>

        {/* 编辑对话框 */}
        {isEditing && (editingStrategy || editingPersona) && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
            <Card className="w-full max-w-4xl max-h-[90vh] overflow-y-auto">
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>
                    {editingStrategy ? '编辑覆盖度策略' : '编辑Persona模板'}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setIsEditing(false);
                      setEditingStrategy(null);
                      setEditingPersona(null);
                    }}
                  >
                    ×
                  </Button>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {editingStrategy ? (
                  <>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="strategy_name">策略名称</Label>
                        <Input
                          id="strategy_name"
                          value={editingStrategy.name}
                          onChange={(e) => setEditingStrategy({
                            ...editingStrategy,
                            name: e.target.value
                          })}
                        />
                      </div>
                      <div>
                        <Label htmlFor="strategy_id">策略ID</Label>
                        <Input
                          id="strategy_id"
                          value={editingStrategy.strategy_id}
                          onChange={(e) => setEditingStrategy({
                            ...editingStrategy,
                            strategy_id: e.target.value
                          })}
                        />
                      </div>
                    </div>

                    <div>
                      <Label htmlFor="strategy_description">描述</Label>
                      <Textarea
                        id="strategy_description"
                        value={editingStrategy.description || ''}
                        onChange={(e) => setEditingStrategy({
                          ...editingStrategy,
                          description: e.target.value
                        })}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="topics">话题 (逗号分隔)</Label>
                        <Input
                          id="topics"
                          value={editingStrategy.topics.join(', ')}
                          onChange={(e) => setEditingStrategy({
                            ...editingStrategy,
                            topics: e.target.value.split(',').map(s => s.trim()).filter(Boolean)
                          })}
                        />
                      </div>
                      <div>
                        <Label htmlFor="moods">情绪 (逗号分隔)</Label>
                        <Input
                          id="moods"
                          value={editingStrategy.moods.join(', ')}
                          onChange={(e) => setEditingStrategy({
                            ...editingStrategy,
                            moods: e.target.value.split(',').map(s => s.trim()).filter(Boolean)
                          })}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-4">
                      <div>
                        <Label htmlFor="min_rounds">最小轮次</Label>
                        <Input
                          id="min_rounds"
                          type="number"
                          value={editingStrategy.min_rounds}
                          onChange={(e) => setEditingStrategy({
                            ...editingStrategy,
                            min_rounds: parseInt(e.target.value)
                          })}
                        />
                      </div>
                      <div>
                        <Label htmlFor="max_rounds">最大轮次</Label>
                        <Input
                          id="max_rounds"
                          type="number"
                          value={editingStrategy.max_rounds}
                          onChange={(e) => setEditingStrategy({
                            ...editingStrategy,
                            max_rounds: parseInt(e.target.value)
                          })}
                        />
                      </div>
                      <div>
                        <Label htmlFor="recall_triggers">回忆触发点</Label>
                        <Input
                          id="recall_triggers"
                          type="number"
                          value={editingStrategy.recall_trigger_count}
                          onChange={(e) => setEditingStrategy({
                            ...editingStrategy,
                            recall_trigger_count: parseInt(e.target.value)
                          })}
                        />
                      </div>
                      <div>
                        <Label htmlFor="update_triggers">更新触发点</Label>
                        <Input
                          id="update_triggers"
                          type="number"
                          value={editingStrategy.update_trigger_count}
                          onChange={(e) => setEditingStrategy({
                            ...editingStrategy,
                            update_trigger_count: parseInt(e.target.value)
                          })}
                        />
                      </div>
                    </div>
                  </>
                ) : editingPersona ? (
                  <>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="persona_name">模板名称</Label>
                        <Input
                          id="persona_name"
                          value={editingPersona.name}
                          onChange={(e) => setEditingPersona({
                            ...editingPersona,
                            name: e.target.value
                          })}
                        />
                      </div>
                      <div>
                        <Label htmlFor="persona_id">模板ID</Label>
                        <Input
                          id="persona_id"
                          value={editingPersona.persona_id}
                          onChange={(e) => setEditingPersona({
                            ...editingPersona,
                            persona_id: e.target.value
                          })}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="age">年龄</Label>
                        <Input
                          id="age"
                          type="number"
                          value={editingPersona.age || ''}
                          onChange={(e) => setEditingPersona({
                            ...editingPersona,
                            age: parseInt(e.target.value) || undefined
                          })}
                        />
                      </div>
                      <div>
                        <Label htmlFor="personality">性格 (逗号分隔)</Label>
                        <Input
                          id="personality"
                          value={editingPersona.personality_traits.join(', ')}
                          onChange={(e) => setEditingPersona({
                            ...editingPersona,
                            personality_traits: e.target.value.split(',').map(s => s.trim()).filter(Boolean)
                          })}
                        />
                      </div>
                    </div>

                    <div>
                      <Label htmlFor="preferences">偏好 (JSON格式)</Label>
                      <Textarea
                        id="preferences"
                        value={JSON.stringify(editingPersona.preferences, null, 2)}
                        onChange={(e) => {
                          try {
                            const prefs = JSON.parse(e.target.value);
                            setEditingPersona({
                              ...editingPersona,
                              preferences: prefs
                            });
                          } catch (error) {
                            // 忽略JSON解析错误
                          }
                        }}
                        className="font-mono text-sm"
                      />
                    </div>

                    <div>
                      <Label htmlFor="background">背景描述</Label>
                      <Textarea
                        id="background"
                        value={editingPersona.background || ''}
                        onChange={(e) => setEditingPersona({
                          ...editingPersona,
                          background: e.target.value
                        })}
                      />
                    </div>
                  </>
                ) : null}

                <div className="flex justify-end gap-2">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setIsEditing(false);
                      setEditingStrategy(null);
                      setEditingPersona(null);
                    }}
                  >
                    取消
                  </Button>
                  <Button
                    onClick={editingStrategy ? handleSaveStrategy : handleSavePersona}
                    disabled={loading}
                  >
                    <Save className="w-4 h-4 mr-2" />
                    保存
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
