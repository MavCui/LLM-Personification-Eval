import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { CMJudgeResult } from '@/types';
import { Scale } from 'lucide-react';

interface JudgeExplanationProps {
  cmDetails: CMJudgeResult[];
}

const getScoreColor = (score: number) => {
  if (score >= 4) return 'bg-green-100 text-green-800 border-green-300';
  if (score >= 3) return 'bg-yellow-100 text-yellow-800 border-yellow-300';
  return 'bg-red-100 text-red-800 border-red-300';
};

const getScoreLabel = (score: number) => {
  if (score === 5) return '高度自然';
  if (score === 4) return '自然流畅';
  if (score === 3) return '基本合理';
  if (score === 2) return '勉强相关';
  return '完全不相关';
};

export default function JudgeExplanation({ cmDetails }: JudgeExplanationProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Scale className="w-5 h-5" />
          裁判模型评估 (CM - 场景匹配度)
        </CardTitle>
      </CardHeader>
      <CardContent>
        {cmDetails && cmDetails.length > 0 ? (
          <ScrollArea className="h-[400px] pr-4">
            <div className="space-y-4">
              {cmDetails.map((detail) => (
              <Card key={detail.turn_id} className="border-l-4" style={{ borderLeftColor: detail.score >= 4 ? '#22c55e' : detail.score >= 3 ? '#eab308' : '#ef4444' }}>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">第 {detail.turn_id} 轮</span>
                    <Badge className={getScoreColor(detail.score)}>
                      {detail.score}/5 - {getScoreLabel(detail.score)}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground mb-1">评分理由:</p>
                    <p className="text-sm">{detail.rationale}</p>
                  </div>
                  {detail.evidence_spans.length > 0 && (
                    <div>
                      <p className="text-sm font-medium text-muted-foreground mb-1">证据片段:</p>
                      <div className="space-y-1">
                        {detail.evidence_spans.map((span, idx) => (
                          <p key={idx} className="text-xs bg-muted p-2 rounded italic">
                            "{span}"
                          </p>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
              ))}
            </div>
          </ScrollArea>
        ) : (
          <div className="text-center py-12 text-muted-foreground">
            <p>暂无裁判模型评估数据</p>
            <p className="text-sm mt-2">CM详情将在评估完成后显示</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}