import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Trophy, TrendingUp } from 'lucide-react';

interface AMIScoreProps {
  amiScore: number;
  confidenceInterval?: { lower: number; upper: number; mean: number };
}

const getScoreLevel = (score: number) => {
  if (score >= 0.8) return { label: '优秀', color: 'bg-green-600', textColor: 'text-green-600' };
  if (score >= 0.6) return { label: '良好', color: 'bg-blue-600', textColor: 'text-blue-600' };
  if (score >= 0.4) return { label: '中等', color: 'bg-yellow-600', textColor: 'text-yellow-600' };
  return { label: '待改进', color: 'bg-red-600', textColor: 'text-red-600' };
};

export default function AMIScore({ amiScore, confidenceInterval }: AMIScoreProps) {
  const scoreLevel = getScoreLevel(amiScore);

  return (
    <Card className="border-2 border-primary">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Trophy className="w-6 h-6 text-yellow-500" />
          AMI 综合评分
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="text-center space-y-2">
          <div className={`text-6xl font-bold ${scoreLevel.textColor}`}>
            {(amiScore * 100).toFixed(1)}
          </div>
          <Badge className={scoreLevel.color} variant="default">
            {scoreLevel.label}
          </Badge>
        </div>

        <Progress value={amiScore * 100} className="h-4" />

        <div className="bg-muted p-4 rounded-lg space-y-2">
          <h4 className="font-semibold text-sm flex items-center gap-2">
            <TrendingUp className="w-4 h-4" />
            评分公式
          </h4>
          <p className="text-xs text-muted-foreground font-mono">
            AMI = 0.30×MA + 0.25×(AR×CM) + 0.10×(1-OR) + 0.05×(1-ER) + 0.20×UGS + 0.10×SDS
          </p>
        </div>

        {confidenceInterval && (
          <div className="bg-blue-50 p-4 rounded-lg space-y-2">
            <h4 className="font-semibold text-sm">95% 置信区间</h4>
            <div className="flex justify-between text-sm">
              <span>下限: {(confidenceInterval.lower * 100).toFixed(1)}%</span>
              <span>均值: {(confidenceInterval.mean * 100).toFixed(1)}%</span>
              <span>上限: {(confidenceInterval.upper * 100).toFixed(1)}%</span>
            </div>
          </div>
        )}

        <div className="text-xs text-muted-foreground space-y-1">
          <p>• MA: 记忆准确率 (权重 30%)</p>
          <p>• AR×CM: 主动调用×场景匹配 (权重 25%)</p>
          <p>• 1-OR: 避免过度调用 (权重 10%)</p>
          <p>• 1-ER: 避免错误记忆 (权重 5%)</p>
          <p>• UGS: 被了解感 (权重 20%)</p>
          <p>• SDS: 惊喜感 (权重 10%)</p>
        </div>
      </CardContent>
    </Card>
  );
}