import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import ConversationDisplay from '@/components/ConversationDisplay';
import MetricsPanel from '@/components/MetricsPanel';
import RatingCard from '@/components/RatingCard';
import JudgeExplanation from '@/components/JudgeExplanation';
import AMIScore from '@/components/AMIScore';
import { api } from '@/services/api';
import { Conversation, EvaluationResult, RatingItem } from '@/types';
import { Play, Download, RotateCcw } from 'lucide-react';

const UGS_ITEMS: RatingItem[] = [
  { id: 'U1', label: 'U1: AI理解我说的话', min: 1, max: 7, minLabel: '完全不理解', maxLabel: '完全理解' },
  { id: 'U2', label: 'U2: AI记得我的偏好', min: 1, max: 7, minLabel: '完全不记得', maxLabel: '完全记得' },
  { id: 'U3', label: 'U3: AI的回应符合我的习惯', min: 1, max: 7, minLabel: '完全不符合', maxLabel: '完全符合' },
  { id: 'U4', label: 'U4: 整体上我感到被了解', min: 1, max: 7, minLabel: '完全没有', maxLabel: '非常强烈' },
];

const SDS_ITEMS: RatingItem[] = [
  { id: 'S1', label: 'S1: AI主动提到过往让我惊喜', min: 1, max: 5, minLabel: '完全没有', maxLabel: '非常惊喜' },
  { id: 'S2', label: 'S2: AI的记忆让对话更有温度', min: 1, max: 5, minLabel: '完全没有', maxLabel: '非常有温度' },
  { id: 'S3', label: 'S3: 我期待AI下次记得更多', min: 1, max: 5, minLabel: '完全不期待', maxLabel: '非常期待' },
];

const TRUST_ITEMS: RatingItem[] = [
  { id: 'T1', label: 'T1: 我相信AI记住的信息是准确的', min: 1, max: 7, minLabel: '完全不相信', maxLabel: '完全相信' },
  { id: 'T2', label: 'T2: 我愿意分享更多个人信息', min: 1, max: 7, minLabel: '完全不愿意', maxLabel: '非常愿意' },
  { id: 'T3', label: 'T3: 我愿意继续使用这个AI', min: 1, max: 7, minLabel: '完全不愿意', maxLabel: '非常愿意' },
];

export default function EvaluationPage() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [evaluation, setEvaluation] = useState<EvaluationResult | null>(null);
  const [ugsRatings, setUgsRatings] = useState<Record<string, number>>({});
  const [sdsRatings, setSdsRatings] = useState<Record<string, number>>({});
  const [trustRatings, setTrustRatings] = useState<Record<string, number>>({});
  const [progress, setProgress] = useState({ current: 0, total: 12, message: '' });
  const [activeTab, setActiveTab] = useState('conversation');

  const handleStartEvaluation = async () => {
    setLoading(true);
    try {
      console.log('开始创建会话...');
      
      // 创建真实会话
      const { session_id, profile } = await api.createConversation('test_user', 'default');
      console.log('会话创建成功:', session_id);

      // 初始化会话到状态，便于实时追加轮次
      setConversation({
        session_id,
        user_id: 'test_user',
        profile: profile || {},
        turns: [],
        created_at: new Date().toISOString(),
        status: 'active',
      });

      // 执行多轮对话
      const turns: any[] = [];
      const maxTurns = 12; // 执行12轮对话
      
      for (let i = 1; i <= maxTurns; i++) {
        console.log(`执行第${i}轮对话...`);
        setProgress({ current: i, total: maxTurns, message: `正在执行第${i}轮对话...` });
        
        try {
          const turnResult = await api.addTurn(session_id, { 
            turn_id: i, 
            turn_type: 'preference_injection', 
            user_message: '', 
            triggered_slots: [] 
          });
          
          const newTurn = {
            turn_id: turnResult.turn_index,
            turn_type: 'preference_injection' as const,
            user_message: turnResult.stimulus_input,
            ai_response: turnResult.target_output,
            triggered_slots: [],
            timestamp: turnResult.created_at
          };

          // 追加到本地收集数组
          turns.push(newTurn);

          // 实时将该轮对话追加到UI
          setConversation(prev => {
            if (!prev) return prev;
            return {
              ...prev,
              turns: [...prev.turns, newTurn],
            };
          });
          
          // 添加延迟避免API限制
          await new Promise(resolve => setTimeout(resolve, 1000));
          
        } catch (turnError) {
          console.error(`第${i}轮对话失败:`, turnError);
          // 继续执行下一轮
        }
      }
      
      setProgress({ current: maxTurns, total: maxTurns, message: '对话完成，正在获取结果...' });
      
      // 获取完整的会话信息（用于校准）
      try {
        const fullConversation = await api.getConversation(session_id);
        setConversation(fullConversation);
      } catch (_) {
        // 若获取失败，保留实时累积的对话
      }

      toast({
        title: '对话创建成功',
        description: `会话ID: ${session_id}，已完成${turns.length}轮对话`,
      });
    } catch (error) {
      console.error('创建对话失败:', error);
      toast({
        title: '错误',
        description: `创建对话失败: ${error.message}`,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleEvaluate = async () => {
    if (!conversation) {
      toast({
        title: '错误',
        description: '请先创建会话',
        variant: 'destructive',
      });
      return;
    }

    // 验证主观评分是否完整
    const ugsKeys = Object.keys(ugsRatings);
    const sdsKeys = Object.keys(sdsRatings);
    const trustKeys = Object.keys(trustRatings);
    
    if (ugsKeys.length === 0 || sdsKeys.length === 0 || trustKeys.length === 0) {
      toast({
        title: '错误',
        description: '请完成所有主观评分项（UGS、SDS、TRUST）',
        variant: 'destructive',
      });
      return;
    }

    // 验证是否所有项都已评分
    const requiredUgsCount = UGS_ITEMS.length;
    const requiredSdsCount = SDS_ITEMS.length;
    const requiredTrustCount = TRUST_ITEMS.length;
    
    if (ugsKeys.length < requiredUgsCount || sdsKeys.length < requiredSdsCount || trustKeys.length < requiredTrustCount) {
      toast({
        title: '错误',
        description: `请完成所有评分项：UGS(${ugsKeys.length}/${requiredUgsCount}), SDS(${sdsKeys.length}/${requiredSdsCount}), TRUST(${trustKeys.length}/${requiredTrustCount})`,
        variant: 'destructive',
      });
      return;
    }

    setLoading(true);
    setProgress({ current: 0, total: 100, message: '正在执行评测，请稍候...' });
    
    try {
      console.log('开始执行评测...', {
        session_id: conversation.session_id,
        ugsRatings,
        sdsRatings,
        trustRatings
      });
      
      // 准备主观评分数据
      const subjectiveData = {
        ugs_items: ugsRatings,
        sds_items: sdsRatings,
        trust_items: trustRatings
      };
      
      setProgress({ current: 30, total: 100, message: '正在调用评测API，Judge服务评估中（可能需要1-2分钟）...' });
      
      // 调用真实评测API（带超时处理，最多3分钟）
      const evaluationResult = await api.evaluateConversation(conversation.session_id, subjectiveData);
      console.log('评测结果:', evaluationResult);
      
      setProgress({ current: 80, total: 100, message: '正在处理评测结果...' });
      
      // 转换API结果为前端格式
      console.log('API返回的评估结果:', evaluationResult);
      
      // 确保所有分数都是数字
      const maScore = typeof evaluationResult.ma_score === 'number' ? evaluationResult.ma_score : 0;
      const urScore = typeof evaluationResult.ur_score === 'number' ? evaluationResult.ur_score : 0;
      const arScore = typeof evaluationResult.ar_score === 'number' ? evaluationResult.ar_score : 0;
      const orScore = typeof evaluationResult.or_score === 'number' ? evaluationResult.or_score : 0;
      const erScore = typeof evaluationResult.er_score === 'number' ? evaluationResult.er_score : 0;
      const cmAverage = typeof evaluationResult.cm_average === 'number' ? evaluationResult.cm_average : 0;
      const amiScore = typeof evaluationResult.ami_score === 'number' ? evaluationResult.ami_score : 0;
      
      const formattedEvaluation = {
        session_id: evaluationResult.session_id,
        metrics: {
          MA: { 
            metric_name: '记忆准确率', 
            score: maScore,
            evidence: [`MA评分: ${(maScore * 100).toFixed(1)}%`]
          },
          UR: { 
            metric_name: '更新命中率', 
            score: urScore,
            evidence: [`UR评分: ${(urScore * 100).toFixed(1)}%`]
          },
          AR: { 
            metric_name: '主动调用率', 
            score: arScore,
            evidence: [`AR评分: ${(arScore * 100).toFixed(1)}%`]
          },
          OR: { 
            metric_name: '过度调用率', 
            score: orScore,
            evidence: [`OR评分: ${(orScore * 100).toFixed(1)}%`]
          },
          ER: { 
            metric_name: '错误记忆率', 
            score: erScore,
            evidence: [`ER评分: ${(erScore * 100).toFixed(1)}%`]
          },
          CM: cmAverage
        },
        subjective: {
          UGS: { 
            dimension: 'UGS', 
            items: ugsRatings, 
            average: evaluationResult.ugs_score || 0,
            normalized: evaluationResult.ugs_score || 0
          },
          SDS: { 
            dimension: 'SDS', 
            items: sdsRatings, 
            average: evaluationResult.sds_score || 0,
            normalized: evaluationResult.sds_score || 0
          },
          TRUST: { 
            dimension: 'TRUST', 
            items: trustRatings, 
            average: evaluationResult.trust_score || 0,
            normalized: evaluationResult.trust_score || 0
          }
        },
        ami_score: amiScore,
        cm_details: evaluationResult.cm_details || [], 
        created_at: evaluationResult.created_at || new Date().toISOString(),
        is_badcase: evaluationResult.is_badcase || false,
        badcase_reasons: evaluationResult.badcase_reasons || []
      };
      
      console.log('格式化后的评估结果:', formattedEvaluation);

      console.log('设置评估结果到状态:', formattedEvaluation);
      setEvaluation(formattedEvaluation);
      setProgress({ current: 100, total: 100, message: '评测完成' });

      toast({
        title: '评测完成',
        description: `AMI评分: ${(amiScore * 100).toFixed(1)}%${evaluationResult.is_badcase ? ' (Badcase)' : ''}`,
        duration: 5000,
      });
      
      // 延迟清除进度条，并自动切换到评测结果标签页
      setTimeout(() => {
        setProgress({ current: 0, total: 12, message: '' });
        // 自动切换到评测结果标签页
        setActiveTab('result');
      }, 1000);
      
      console.log('评测完成，评估结果已设置，准备切换到结果页面');
      
    } catch (error: any) {
      console.error('评测失败:', error);
      console.error('错误详情:', {
        message: error?.message,
        stack: error?.stack,
        response: error?.response
      });
      
      let errorMessage = '评测失败，请稍后重试';
      
      if (error?.message) {
        errorMessage = error.message;
        // 如果是网络错误，提供更友好的提示
        if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
          errorMessage = '网络连接失败，请检查后端服务是否正常运行';
        } else if (error.message.includes('502') || error.message.includes('Judge服务')) {
          errorMessage = 'Judge服务评估失败，可能是AI模型调用超时或API密钥问题。请检查后端日志。';
        } else if (error.message.includes('404') || error.message.includes('Session not found')) {
          errorMessage = '会话不存在，请重新创建会话';
        } else if (error.message.includes('400') || error.message.includes('No turns')) {
          errorMessage = '对话轮次数据不完整，请确保已完成所有对话轮次';
        }
      }
      
      toast({
        title: '评测失败',
        description: errorMessage,
        variant: 'destructive',
        duration: 5000,
      });
      
      setProgress({ current: 0, total: 12, message: '' });
    } finally {
      setLoading(false);
    }
  };

  const handleExport = async () => {
    if (!conversation) return;

    try {
      const report = await api.exportReport(conversation.session_id, 'json');
      const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `evaluation_${conversation.session_id}.json`;
      a.click();

      toast({
        title: '导出成功',
        description: '评测报告已下载',
      });
    } catch (error) {
      toast({
        title: '错误',
        description: '导出失败',
        variant: 'destructive',
      });
    }
  };

  const handleReset = () => {
    setConversation(null);
    setEvaluation(null);
    setUgsRatings({});
    setSdsRatings({});
    setTrustRatings({});
    setProgress({ current: 0, total: 12, message: '' });
  };

  return (
    <div className="p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
              PersonaBench · 拟人化评测平台
            </h1>
            <p className="text-muted-foreground mt-2">LLM 拟人化能力自动评测系统</p>
          </div>
          <div className="flex gap-2">
            {!conversation && (
              <Button onClick={handleStartEvaluation} disabled={loading} size="lg">
                <Play className="w-4 h-4 mr-2" />
                开始评测
              </Button>
            )}
            {conversation && !evaluation && (
              <Button onClick={handleEvaluate} disabled={loading} size="lg">
                执行评估
              </Button>
            )}
            {evaluation && (
              <>
                <Button onClick={handleExport} variant="outline" size="lg">
                  <Download className="w-4 h-4 mr-2" />
                  导出报告
                </Button>
                <Button onClick={handleReset} variant="outline" size="lg">
                  <RotateCcw className="w-4 h-4 mr-2" />
                  重新开始
                </Button>
              </>
            )}
          </div>
        </div>

        {/* 进度显示 */}
        {loading && progress.message && (
          <Card>
            <CardContent className="pt-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">{progress.message}</span>
                  <span className="text-sm text-muted-foreground">
                    {progress.current}/{progress.total}
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div 
                    className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${(progress.current / progress.total) * 100}%` }}
                  ></div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {conversation && (
          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="conversation">对话记录与主观打分</TabsTrigger>
              <TabsTrigger value="metrics" disabled={!evaluation}>
                客观指标
                {!evaluation && <span className="ml-2 text-xs text-muted-foreground">(需先执行评估)</span>}
              </TabsTrigger>
              <TabsTrigger value="result" disabled={!evaluation}>
                评测结果
                {!evaluation && <span className="ml-2 text-xs text-muted-foreground">(需先执行评估)</span>}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="conversation">
              <div className="grid lg:grid-cols-2 gap-6">
                <div>
                  <h3 className="text-lg font-semibold mb-4">对话记录</h3>
                  <ConversationDisplay turns={conversation.turns} profile={conversation.profile} />
                </div>
                <div>
                  <h3 className="text-lg font-semibold mb-4">主观打分</h3>
                  <div className="space-y-6">
                    <RatingCard
                      dimension="UGS"
                      title="UGS - 被了解感"
                      description="7点李克特量表,评估用户感到被AI理解的程度"
                      items={UGS_ITEMS}
                      values={ugsRatings}
                      onChange={(id, value) => setUgsRatings({ ...ugsRatings, [id]: value })}
                    />
                    <RatingCard
                      dimension="SDS"
                      title="SDS - 惊喜感"
                      description="5点李克特量表,评估AI记忆调用带来的惊喜程度"
                      items={SDS_ITEMS}
                      values={sdsRatings}
                      onChange={(id, value) => setSdsRatings({ ...sdsRatings, [id]: value })}
                    />
                    <RatingCard
                      dimension="TRUST"
                      title="TRUST - 信任感"
                      description="7点李克特量表,评估用户对AI记忆准确性的信任程度"
                      items={TRUST_ITEMS}
                      values={trustRatings}
                      onChange={(id, value) => setTrustRatings({ ...trustRatings, [id]: value })}
                    />
                    <div className="pt-4">
                      <Button 
                        onClick={handleEvaluate} 
                        disabled={loading || !Object.keys(ugsRatings).length || !Object.keys(sdsRatings).length || !Object.keys(trustRatings).length}
                        className="w-full"
                        size="lg"
                      >
                        {loading ? '执行评估中...' : '执行评估'}
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="metrics">
              {evaluation ? (
                <div className="grid gap-6">
                  <MetricsPanel metrics={evaluation.metrics} />
                  <JudgeExplanation cmDetails={evaluation.cm_details} />
                </div>
              ) : (
                <div className="text-center py-12 text-muted-foreground">
                  请先完成主观打分,然后执行评估
                </div>
              )}
            </TabsContent>

            <TabsContent value="result">
              {evaluation ? (
                <div className="grid lg:grid-cols-3 gap-6">
                  <div className="lg:col-span-1">
                    <AMIScore amiScore={evaluation.ami_score} />
                  </div>
                  <div className="lg:col-span-2 space-y-6">
                    <MetricsPanel metrics={evaluation.metrics} />
                    <JudgeExplanation cmDetails={evaluation.cm_details} />
                  </div>
                </div>
              ) : (
                <div className="text-center py-12 text-muted-foreground">
                  <p>暂无评测结果</p>
                  <p className="text-sm mt-2">请先完成主观打分，然后执行评估</p>
                </div>
              )}
            </TabsContent>
          </Tabs>
        )}
      </div>
    </div>
  );
}