import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { api } from '@/services/api';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell } from 'recharts';
import { Download, RefreshCw, TrendingUp, AlertTriangle, CheckCircle } from 'lucide-react';

interface BatchReport {
  batch_id: string;
  name: string;
  description: string;
  created_at: string;
  session_count: number;
  metrics_summary: {
    ma_mean: number;
    ma_std: number;
    ur_mean: number;
    ur_std: number;
    ar_mean: number;
    ar_std: number;
    or_mean: number;
    or_std: number;
    er_mean: number;
    er_std: number;
    cm_mean: number;
    cm_std: number;
    ami_mean: number;
    ami_std: number;
    ami_confidence_interval: {
      lower: number;
      upper: number;
      mean: number;
    };
  };
  badcase_count: number;
  badcase_rate: number;
  stability_score: number;
}

interface BatchComparison {
  batches: BatchReport[];
  comparison_metrics: {
    ami_trend: 'improving' | 'stable' | 'declining';
    stability_trend: 'improving' | 'stable' | 'declining';
    badcase_trend: 'improving' | 'stable' | 'declining';
  };
}

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4'];

export default function BatchReportsPage() {
  const { toast } = useToast();
  const [batches, setBatches] = useState<BatchReport[]>([]);
  const [comparison, setComparison] = useState<BatchComparison | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedBatch, setSelectedBatch] = useState<BatchReport | null>(null);

  useEffect(() => {
    loadBatchReports();
  }, []);

  const loadBatchReports = async () => {
    setLoading(true);
    try {
      const [batchData, comparisonData] = await Promise.all([
        api.getBatchReports(),
        api.getBatchComparison()
      ]);
      setBatches(batchData);
      setComparison(comparisonData);
    } catch (error) {
      toast({
        title: '错误',
        description: '加载批次报告失败',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const exportBatchReport = async (batchId: string) => {
    try {
      const report = await api.exportBatchReport(batchId);
      const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `batch_report_${batchId}.json`;
      a.click();
      URL.revokeObjectURL(url);

      toast({
        title: '导出成功',
        description: '批次报告已导出',
      });
    } catch (error) {
      toast({
        title: '错误',
        description: '导出失败',
        variant: 'destructive',
      });
    }
  };

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case 'improving':
        return <TrendingUp className="w-4 h-4 text-green-600" />;
      case 'declining':
        return <AlertTriangle className="w-4 h-4 text-red-600" />;
      default:
        return <CheckCircle className="w-4 h-4 text-blue-600" />;
    }
  };

  const getTrendColor = (trend: string) => {
    switch (trend) {
      case 'improving':
        return 'bg-green-100 text-green-800 border-green-300';
      case 'declining':
        return 'bg-red-100 text-red-800 border-red-300';
      default:
        return 'bg-blue-100 text-blue-800 border-blue-300';
    }
  };

  const BatchCard = ({ batch }: { batch: BatchReport }) => (
    <Card className="hover:shadow-md transition-shadow">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-lg">{batch.name}</CardTitle>
            <p className="text-sm text-muted-foreground mt-1">
              {batch.description}
            </p>
          </div>
          <Badge variant="outline">
            {batch.session_count} 会话
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="text-center p-3 bg-blue-50 rounded">
            <div className="text-2xl font-bold text-blue-600">
              {(batch.metrics_summary.ami_mean * 100).toFixed(1)}%
            </div>
            <div className="text-xs text-muted-foreground">AMI评分</div>
            <div className="text-xs text-muted-foreground">
              ±{(batch.metrics_summary.ami_std * 100).toFixed(1)}%
            </div>
          </div>
          <div className="text-center p-3 bg-red-50 rounded">
            <div className="text-2xl font-bold text-red-600">
              {batch.badcase_count}
            </div>
            <div className="text-xs text-muted-foreground">Badcase</div>
            <div className="text-xs text-muted-foreground">
              {(batch.badcase_rate * 100).toFixed(1)}%
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span>稳定性评分</span>
            <span className="font-medium">{batch.stability_score.toFixed(2)}</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className="bg-blue-600 h-2 rounded-full"
              style={{ width: `${batch.stability_score * 100}%` }}
            />
          </div>
        </div>

        <div className="flex justify-between items-center pt-2 border-t">
          <span className="text-xs text-muted-foreground">
            {new Date(batch.created_at).toLocaleDateString()}
          </span>
          <div className="flex gap-1">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setSelectedBatch(batch)}
            >
              详情
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => exportBatchReport(batch.batch_id)}
            >
              <Download className="w-3 h-3" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );

  const BatchDetail = ({ batch }: { batch: BatchReport }) => {
    const metricsData = [
      { name: 'MA', value: batch.metrics_summary.ma_mean, std: batch.metrics_summary.ma_std },
      { name: 'UR', value: batch.metrics_summary.ur_mean, std: batch.metrics_summary.ur_std },
      { name: 'AR', value: batch.metrics_summary.ar_mean, std: batch.metrics_summary.ar_std },
      { name: 'OR', value: batch.metrics_summary.or_mean, std: batch.metrics_summary.or_std },
      { name: 'ER', value: batch.metrics_summary.er_mean, std: batch.metrics_summary.er_std },
      { name: 'CM', value: batch.metrics_summary.cm_mean, std: batch.metrics_summary.cm_std },
    ];

    const amiData = [
      { name: 'AMI评分', value: batch.metrics_summary.ami_mean },
      { name: '置信区间', value: batch.metrics_summary.ami_confidence_interval.upper - batch.metrics_summary.ami_confidence_interval.lower },
    ];

    return (
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>批次概览 - {batch.name}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center p-4 bg-blue-50 rounded">
                <div className="text-3xl font-bold text-blue-600">
                  {batch.session_count}
                </div>
                <div className="text-sm text-muted-foreground">总会话数</div>
              </div>
              <div className="text-center p-4 bg-green-50 rounded">
                <div className="text-3xl font-bold text-green-600">
                  {(batch.metrics_summary.ami_mean * 100).toFixed(1)}%
                </div>
                <div className="text-sm text-muted-foreground">平均AMI</div>
              </div>
              <div className="text-center p-4 bg-red-50 rounded">
                <div className="text-3xl font-bold text-red-600">
                  {batch.badcase_count}
                </div>
                <div className="text-sm text-muted-foreground">Badcase数</div>
              </div>
              <div className="text-center p-4 bg-purple-50 rounded">
                <div className="text-3xl font-bold text-purple-600">
                  {batch.stability_score.toFixed(2)}
                </div>
                <div className="text-sm text-muted-foreground">稳定性</div>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="grid lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>指标分布</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={metricsData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip formatter={(value: number) => [(value * 100).toFixed(1) + '%', '平均值']} />
                  <Bar dataKey="value" fill="#3b82f6" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>AMI置信区间</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="text-center">
                  <div className="text-4xl font-bold text-blue-600">
                    {(batch.metrics_summary.ami_mean * 100).toFixed(1)}%
                  </div>
                  <div className="text-sm text-muted-foreground">平均AMI评分</div>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>95% 置信区间</span>
                    <span>
                      {(batch.metrics_summary.ami_confidence_interval.lower * 100).toFixed(1)}% - 
                      {(batch.metrics_summary.ami_confidence_interval.upper * 100).toFixed(1)}%
                    </span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-3">
                    <div
                      className="bg-blue-600 h-3 rounded-full relative"
                      style={{
                        width: `${(batch.metrics_summary.ami_confidence_interval.upper - batch.metrics_summary.ami_confidence_interval.lower) * 100}%`,
                        left: `${batch.metrics_summary.ami_confidence_interval.lower * 100}%`
                      }}
                    />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>详细指标</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {metricsData.map((metric, idx) => (
                <div key={metric.name} className="p-3 bg-gray-50 rounded">
                  <div className="flex justify-between items-center mb-2">
                    <span className="font-medium">{metric.name}</span>
                    <span className="text-sm text-muted-foreground">
                      ±{(metric.std * 100).toFixed(1)}%
                    </span>
                  </div>
                  <div className="text-2xl font-bold text-blue-600">
                    {(metric.value * 100).toFixed(1)}%
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  };

  return (
    <div className="p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
              批次报告
            </h1>
            <p className="text-muted-foreground mt-2">批次评测结果分析与对比</p>
          </div>
          <div className="flex gap-2">
            <Button onClick={loadBatchReports} variant="outline" disabled={loading}>
              <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
              刷新
            </Button>
          </div>
        </div>

        {/* 趋势分析 */}
        {comparison && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="w-5 h-5" />
                批次趋势分析
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="flex items-center gap-3 p-3 bg-gray-50 rounded">
                  {getTrendIcon(comparison.comparison_metrics.ami_trend)}
                  <div>
                    <div className="font-medium">AMI评分趋势</div>
                    <Badge className={getTrendColor(comparison.comparison_metrics.ami_trend)}>
                      {comparison.comparison_metrics.ami_trend === 'improving' ? '改善中' :
                       comparison.comparison_metrics.ami_trend === 'declining' ? '下降中' : '稳定'}
                    </Badge>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 bg-gray-50 rounded">
                  {getTrendIcon(comparison.comparison_metrics.stability_trend)}
                  <div>
                    <div className="font-medium">稳定性趋势</div>
                    <Badge className={getTrendColor(comparison.comparison_metrics.stability_trend)}>
                      {comparison.comparison_metrics.stability_trend === 'improving' ? '改善中' :
                       comparison.comparison_metrics.stability_trend === 'declining' ? '下降中' : '稳定'}
                    </Badge>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 bg-gray-50 rounded">
                  {getTrendIcon(comparison.comparison_metrics.badcase_trend)}
                  <div>
                    <div className="font-medium">Badcase趋势</div>
                    <Badge className={getTrendColor(comparison.comparison_metrics.badcase_trend)}>
                      {comparison.comparison_metrics.badcase_trend === 'improving' ? '改善中' :
                       comparison.comparison_metrics.badcase_trend === 'declining' ? '下降中' : '稳定'}
                    </Badge>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        <Tabs defaultValue="list" className="space-y-4">
          <TabsList>
            <TabsTrigger value="list">批次列表</TabsTrigger>
            <TabsTrigger value="detail" disabled={!selectedBatch}>详细分析</TabsTrigger>
          </TabsList>

          <TabsContent value="list">
            <div className="grid gap-4">
              {batches.length > 0 ? (
                batches.map((batch) => (
                  <BatchCard key={batch.batch_id} batch={batch} />
                ))
              ) : (
                <Card>
                  <CardContent className="text-center py-12">
                    <div className="text-muted-foreground">
                      {loading ? '加载中...' : '暂无批次报告'}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          </TabsContent>

          <TabsContent value="detail">
            {selectedBatch ? (
              <BatchDetail batch={selectedBatch} />
            ) : (
              <div className="text-center py-12 text-muted-foreground">
                请选择一个批次查看详情
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
