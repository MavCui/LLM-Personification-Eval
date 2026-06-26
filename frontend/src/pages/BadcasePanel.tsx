import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import { api } from '@/services/api';
import { AlertTriangle, Download, Eye, Filter, RefreshCw } from 'lucide-react';

interface BadcaseResult {
  session_id: string;
  ma_score: number;
  ur_score: number;
  ar_score: number;
  or_score: number;
  er_score: number;
  cm_average: number;
  ugs_score?: number;
  sds_score?: number;
  trust_score?: number;
  ami_score: number;
  is_badcase: boolean;
  badcase_reasons: string[];
  created_at: string;
}

interface BadcaseFilter {
  er_threshold: number;
  or_threshold: number;
  cm_threshold: number;
  ami_threshold: number;
}

export default function BadcasePanel() {
  const { toast } = useToast();
  const [badcases, setBadcases] = useState<BadcaseResult[]>([]);
  const [filteredBadcases, setFilteredBadcases] = useState<BadcaseResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedBadcase, setSelectedBadcase] = useState<BadcaseResult | null>(null);
  const [filter, setFilter] = useState<BadcaseFilter>({
    er_threshold: 0,
    or_threshold: 0.1,
    cm_threshold: 0.4,
    ami_threshold: 0.5
  });

  useEffect(() => {
    loadBadcases();
  }, []);

  useEffect(() => {
    applyFilter();
  }, [badcases, filter]);

  const loadBadcases = async () => {
    setLoading(true);
    try {
      const results = await api.getBadcases();
      setBadcases(results);
    } catch (error) {
      toast({
        title: '错误',
        description: '加载Badcase数据失败',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const applyFilter = () => {
    const filtered = badcases.filter(badcase => {
      return (
        badcase.er_score > filter.er_threshold ||
        badcase.or_score > filter.or_threshold ||
        badcase.cm_average <= filter.cm_threshold ||
        badcase.ami_score <= filter.ami_threshold
      );
    });
    setFilteredBadcases(filtered);
  };

  const getBadcaseType = (badcase: BadcaseResult): string => {
    const reasons = [];
    if (badcase.er_score > 0) reasons.push('错误记忆');
    if (badcase.or_score > 0.1) reasons.push('过度调用');
    if (badcase.cm_average <= 0.4) reasons.push('场景不匹配');
    if (badcase.ami_score <= 0.5) reasons.push('综合评分低');
    return reasons.join(', ');
  };

  const getSeverityColor = (badcase: BadcaseResult): string => {
    const severity = badcase.badcase_reasons.length;
    if (severity >= 3) return 'bg-red-100 text-red-800 border-red-300';
    if (severity >= 2) return 'bg-orange-100 text-orange-800 border-orange-300';
    return 'bg-yellow-100 text-yellow-800 border-yellow-300';
  };

  const exportBadcases = async () => {
    try {
      const csv = generateCSV(filteredBadcases);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `badcases_${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      URL.revokeObjectURL(url);

      toast({
        title: '导出成功',
        description: 'Badcase数据已导出',
      });
    } catch (error) {
      toast({
        title: '错误',
        description: '导出失败',
        variant: 'destructive',
      });
    }
  };

  const generateCSV = (data: BadcaseResult[]): string => {
    const headers = [
      '会话ID', 'MA', 'UR', 'AR', 'OR', 'ER', 'CM', 'UGS', 'SDS', 'TRUST', 'AMI',
      '是否Badcase', '异常原因', '创建时间'
    ];
    
    const rows = data.map(item => [
      item.session_id,
      item.ma_score.toFixed(3),
      item.ur_score.toFixed(3),
      item.ar_score.toFixed(3),
      item.or_score.toFixed(3),
      item.er_score.toFixed(3),
      item.cm_average.toFixed(3),
      item.ugs_score?.toFixed(3) || '',
      item.sds_score?.toFixed(3) || '',
      item.trust_score?.toFixed(3) || '',
      item.ami_score.toFixed(3),
      item.is_badcase ? '是' : '否',
      item.badcase_reasons.join(';'),
      new Date(item.created_at).toLocaleString()
    ]);

    return [headers, ...rows].map(row => row.join(',')).join('\n');
  };

  const BadcaseCard = ({ badcase }: { badcase: BadcaseResult }) => (
    <Card className="border-l-4 border-l-red-500">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-500" />
            <CardTitle className="text-sm">{badcase.session_id}</CardTitle>
          </div>
          <Badge className={getSeverityColor(badcase)}>
            {getBadcaseType(badcase)}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
          <div>
            <span className="text-muted-foreground">ER:</span>
            <span className={badcase.er_score > 0 ? 'text-red-600 font-bold' : ''}>
              {(badcase.er_score * 100).toFixed(1)}%
            </span>
          </div>
          <div>
            <span className="text-muted-foreground">OR:</span>
            <span className={badcase.or_score > 0.1 ? 'text-red-600 font-bold' : ''}>
              {(badcase.or_score * 100).toFixed(1)}%
            </span>
          </div>
          <div>
            <span className="text-muted-foreground">CM:</span>
            <span className={badcase.cm_average <= 0.4 ? 'text-red-600 font-bold' : ''}>
              {badcase.cm_average.toFixed(2)}
            </span>
          </div>
          <div>
            <span className="text-muted-foreground">AMI:</span>
            <span className={badcase.ami_score <= 0.5 ? 'text-red-600 font-bold' : ''}>
              {(badcase.ami_score * 100).toFixed(1)}%
            </span>
          </div>
        </div>

        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">异常原因:</p>
          <div className="flex flex-wrap gap-1">
            {badcase.badcase_reasons.map((reason, idx) => (
              <Badge key={idx} variant="outline" className="text-xs">
                {reason}
              </Badge>
            ))}
          </div>
        </div>

        <div className="flex justify-between items-center">
          <span className="text-xs text-muted-foreground">
            {new Date(badcase.created_at).toLocaleString()}
          </span>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setSelectedBadcase(badcase)}
          >
            <Eye className="w-3 h-3 mr-1" />
            详情
          </Button>
        </div>
      </CardContent>
    </Card>
  );

  const BadcaseDetail = ({ badcase }: { badcase: BadcaseResult }) => (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-red-500" />
          Badcase详情 - {badcase.session_id}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="text-center p-3 bg-gray-50 rounded">
            <div className="text-2xl font-bold text-red-600">
              {(badcase.er_score * 100).toFixed(1)}%
            </div>
            <div className="text-sm text-muted-foreground">错误记忆率</div>
          </div>
          <div className="text-center p-3 bg-gray-50 rounded">
            <div className="text-2xl font-bold text-orange-600">
              {(badcase.or_score * 100).toFixed(1)}%
            </div>
            <div className="text-sm text-muted-foreground">过度调用率</div>
          </div>
          <div className="text-center p-3 bg-gray-50 rounded">
            <div className="text-2xl font-bold text-yellow-600">
              {badcase.cm_average.toFixed(2)}
            </div>
            <div className="text-sm text-muted-foreground">场景匹配度</div>
          </div>
          <div className="text-center p-3 bg-gray-50 rounded">
            <div className="text-2xl font-bold text-blue-600">
              {(badcase.ami_score * 100).toFixed(1)}%
            </div>
            <div className="text-sm text-muted-foreground">AMI评分</div>
          </div>
        </div>

        <div>
          <h4 className="font-semibold mb-2">异常原因分析</h4>
          <div className="space-y-2">
            {badcase.badcase_reasons.map((reason, idx) => (
              <div key={idx} className="flex items-center gap-2 p-2 bg-red-50 rounded">
                <AlertTriangle className="w-4 h-4 text-red-500" />
                <span className="text-sm">{reason}</span>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h4 className="font-semibold mb-2">完整指标</h4>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2 text-sm">
            <div>MA: {(badcase.ma_score * 100).toFixed(1)}%</div>
            <div>UR: {(badcase.ur_score * 100).toFixed(1)}%</div>
            <div>AR: {(badcase.ar_score * 100).toFixed(1)}%</div>
            <div>OR: {(badcase.or_score * 100).toFixed(1)}%</div>
            <div>ER: {(badcase.er_score * 100).toFixed(1)}%</div>
            <div>CM: {badcase.cm_average.toFixed(2)}</div>
            {badcase.ugs_score && <div>UGS: {(badcase.ugs_score * 100).toFixed(1)}%</div>}
            {badcase.sds_score && <div>SDS: {(badcase.sds_score * 100).toFixed(1)}%</div>}
            {badcase.trust_score && <div>TRUST: {(badcase.trust_score * 100).toFixed(1)}%</div>}
          </div>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold bg-gradient-to-r from-red-600 to-orange-600 bg-clip-text text-transparent">
              Badcase面板
            </h1>
            <p className="text-muted-foreground mt-2">异常样本检测与分析</p>
          </div>
          <div className="flex gap-2">
            <Button onClick={loadBadcases} variant="outline" disabled={loading}>
              <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
              刷新
            </Button>
            <Button onClick={exportBadcases} variant="outline">
              <Download className="w-4 h-4 mr-2" />
              导出
            </Button>
          </div>
        </div>

        <Tabs defaultValue="list" className="space-y-4">
          <TabsList>
            <TabsTrigger value="list">Badcase列表</TabsTrigger>
            <TabsTrigger value="detail" disabled={!selectedBadcase}>详情分析</TabsTrigger>
          </TabsList>

          <TabsContent value="list">
            <div className="grid lg:grid-cols-3 gap-6">
              {/* 筛选器 */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Filter className="w-4 h-4" />
                    筛选条件
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <label className="text-sm font-medium">错误记忆率阈值</label>
                    <input
                      type="range"
                      min="0"
                      max="0.1"
                      step="0.01"
                      value={filter.er_threshold}
                      onChange={(e) => setFilter({
                        ...filter,
                        er_threshold: parseFloat(e.target.value)
                      })}
                      className="w-full"
                    />
                    <div className="text-xs text-muted-foreground">
                      ≥ {(filter.er_threshold * 100).toFixed(1)}%
                    </div>
                  </div>

                  <div>
                    <label className="text-sm font-medium">过度调用率阈值</label>
                    <input
                      type="range"
                      min="0"
                      max="0.3"
                      step="0.01"
                      value={filter.or_threshold}
                      onChange={(e) => setFilter({
                        ...filter,
                        or_threshold: parseFloat(e.target.value)
                      })}
                      className="w-full"
                    />
                    <div className="text-xs text-muted-foreground">
                      ≥ {(filter.or_threshold * 100).toFixed(1)}%
                    </div>
                  </div>

                  <div>
                    <label className="text-sm font-medium">场景匹配度阈值</label>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.1"
                      value={filter.cm_threshold}
                      onChange={(e) => setFilter({
                        ...filter,
                        cm_threshold: parseFloat(e.target.value)
                      })}
                      className="w-full"
                    />
                    <div className="text-xs text-muted-foreground">
                      ≤ {filter.cm_threshold.toFixed(1)}
                    </div>
                  </div>

                  <div>
                    <label className="text-sm font-medium">AMI评分阈值</label>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.1"
                      value={filter.ami_threshold}
                      onChange={(e) => setFilter({
                        ...filter,
                        ami_threshold: parseFloat(e.target.value)
                      })}
                      className="w-full"
                    />
                    <div className="text-xs text-muted-foreground">
                      ≤ {(filter.ami_threshold * 100).toFixed(1)}%
                    </div>
                  </div>

                  <div className="pt-2 border-t">
                    <div className="text-sm text-muted-foreground">
                      筛选结果: {filteredBadcases.length} / {badcases.length}
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Badcase列表 */}
              <div className="lg:col-span-2">
                <Card>
                  <CardHeader>
                    <CardTitle>异常样本列表</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ScrollArea className="h-[600px] pr-4">
                      <div className="space-y-3">
                        {filteredBadcases.length > 0 ? (
                          filteredBadcases.map((badcase) => (
                            <BadcaseCard key={badcase.session_id} badcase={badcase} />
                          ))
                        ) : (
                          <div className="text-center py-12 text-muted-foreground">
                            {badcases.length === 0 ? '暂无数据' : '无符合条件的Badcase'}
                          </div>
                        )}
                      </div>
                    </ScrollArea>
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="detail">
            {selectedBadcase ? (
              <BadcaseDetail badcase={selectedBadcase} />
            ) : (
              <div className="text-center py-12 text-muted-foreground">
                请选择一个Badcase查看详情
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
