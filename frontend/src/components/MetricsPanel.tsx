import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { MetricScore } from '@/types';
import { CheckCircle2, XCircle, AlertCircle } from 'lucide-react';

interface MetricsPanelProps {
  metrics: {
    MA: MetricScore;
    UR: MetricScore;
    AR: MetricScore;
    OR: MetricScore;
    ER: MetricScore;
    CM: number;
  };
}

const metricInfo = {
  MA: { name: '记忆准确率', description: 'Memory Accuracy', color: 'text-blue-600' },
  UR: { name: '更新命中率', description: 'Update Rate', color: 'text-green-600' },
  AR: { name: '主动调用率', description: 'Active Recall', color: 'text-purple-600' },
  OR: { name: '过度调用率', description: 'Over Recall', color: 'text-orange-600' },
  ER: { name: '错误记忆率', description: 'Error Rate', color: 'text-red-600' },
  CM: { name: '场景匹配度', description: 'Context Match', color: 'text-indigo-600' },
};

export default function MetricsPanel({ metrics }: MetricsPanelProps) {
  const renderEvidence = (evidence?: string[]) => {
    if (!evidence || evidence.length === 0) return null;
    
    return (
      <div className="mt-2 space-y-1">
        {evidence.map((item, idx) => {
          const isPositive = item.startsWith('✓');
          const isNegative = item.startsWith('✗');
          const isWarning = item.startsWith('⚠');
          
          return (
            <div key={idx} className="flex items-start gap-2 text-xs">
              {isPositive && <CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0 mt-0.5" />}
              {isNegative && <XCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />}
              {isWarning && <AlertCircle className="w-4 h-4 text-orange-600 flex-shrink-0 mt-0.5" />}
              <span className={isPositive ? 'text-green-700' : isNegative ? 'text-red-700' : 'text-orange-700'}>
                {item}
              </span>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>客观指标评估</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {Object.entries(metrics).map(([key, value]) => {
          const score = key === 'CM' ? value : (value as MetricScore).score;
          const evidence = key === 'CM' ? undefined : (value as MetricScore).evidence;
          const info = metricInfo[key as keyof typeof metricInfo];
          
          return (
            <div key={key} className="space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className={`font-semibold ${info.color}`}>{info.name}</h4>
                  <p className="text-xs text-muted-foreground">{info.description}</p>
                </div>
                <Badge variant="secondary" className="text-lg font-bold">
                  {(score * 100).toFixed(1)}%
                </Badge>
              </div>
              <Progress value={score * 100} className="h-2" />
              {renderEvidence(evidence)}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}