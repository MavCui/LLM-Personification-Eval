import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import { api } from '@/services/api';
import { FileText, Search, Download, RefreshCw, Calendar, User, Settings } from 'lucide-react';

interface AuditLog {
  id: number;
  action: string;
  resource_type: string;
  resource_id?: string;
  old_value?: Record<string, any>;
  new_value?: Record<string, any>;
  operator?: string;
  timestamp: string;
  remarks?: string;
}

interface AuditFilter {
  resource_type?: string;
  operator?: string;
  action?: string;
  start_date?: string;
  end_date?: string;
}

const ACTION_COLORS = {
  create: 'bg-green-100 text-green-800 border-green-300',
  update: 'bg-blue-100 text-blue-800 border-blue-300',
  delete: 'bg-red-100 text-red-800 border-red-300',
  activate: 'bg-purple-100 text-purple-800 border-purple-300',
  deactivate: 'bg-gray-100 text-gray-800 border-gray-300',
};

const RESOURCE_TYPES = [
  'prompt_version',
  'coverage_strategy',
  'persona_template',
  'evaluation_session',
  'system_config'
];

const ACTIONS = [
  'create',
  'update',
  'delete',
  'activate',
  'deactivate',
  'export',
  'import'
];

export default function AuditLogsPage() {
  const { toast } = useToast();
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [filteredLogs, setFilteredLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<AuditFilter>({});
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);

  useEffect(() => {
    loadAuditLogs();
  }, []);

  useEffect(() => {
    applyFilter();
  }, [auditLogs, filter]);

  const loadAuditLogs = async () => {
    setLoading(true);
    try {
      const logs = await api.getAuditLogs();
      setAuditLogs(logs);
    } catch (error) {
      toast({
        title: '错误',
        description: '加载审计日志失败',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const applyFilter = () => {
    let filtered = [...auditLogs];

    if (filter.resource_type) {
      filtered = filtered.filter(log => log.resource_type === filter.resource_type);
    }

    if (filter.operator) {
      filtered = filtered.filter(log => 
        log.operator?.toLowerCase().includes(filter.operator!.toLowerCase())
      );
    }

    if (filter.action) {
      filtered = filtered.filter(log => log.action === filter.action);
    }

    if (filter.start_date) {
      filtered = filtered.filter(log => 
        new Date(log.timestamp) >= new Date(filter.start_date!)
      );
    }

    if (filter.end_date) {
      filtered = filtered.filter(log => 
        new Date(log.timestamp) <= new Date(filter.end_date!)
      );
    }

    setFilteredLogs(filtered);
  };

  const exportAuditLogs = async () => {
    try {
      const csv = generateCSV(filteredLogs);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `audit_logs_${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      URL.revokeObjectURL(url);

      toast({
        title: '导出成功',
        description: '审计日志已导出',
      });
    } catch (error) {
      toast({
        title: '错误',
        description: '导出失败',
        variant: 'destructive',
      });
    }
  };

  const generateCSV = (data: AuditLog[]): string => {
    const headers = [
      'ID', '操作', '资源类型', '资源ID', '操作者', '时间戳', '备注'
    ];
    
    const rows = data.map(item => [
      item.id,
      item.action,
      item.resource_type,
      item.resource_id || '',
      item.operator || '',
      new Date(item.timestamp).toLocaleString(),
      item.remarks || ''
    ]);

    return [headers, ...rows].map(row => row.join(',')).join('\n');
  };

  const AuditLogCard = ({ log }: { log: AuditLog }) => (
    <Card className="hover:shadow-md transition-shadow">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Badge className={ACTION_COLORS[log.action as keyof typeof ACTION_COLORS] || 'bg-gray-100 text-gray-800'}>
              {log.action}
            </Badge>
            <span className="font-medium">{log.resource_type}</span>
            {log.resource_id && (
              <span className="text-sm text-muted-foreground">#{log.resource_id}</span>
            )}
          </div>
          <span className="text-sm text-muted-foreground">
            {new Date(log.timestamp).toLocaleString()}
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {log.operator && (
          <div className="flex items-center gap-2 text-sm">
            <User className="w-4 h-4 text-muted-foreground" />
            <span>操作者: {log.operator}</span>
          </div>
        )}

        {log.remarks && (
          <div className="text-sm text-muted-foreground">
            <strong>备注:</strong> {log.remarks}
          </div>
        )}

        {(log.old_value || log.new_value) && (
          <div className="space-y-2">
            {log.old_value && (
              <div>
                <div className="text-sm font-medium text-red-600 mb-1">变更前:</div>
                <div className="text-xs bg-red-50 p-2 rounded font-mono">
                  {JSON.stringify(log.old_value, null, 2)}
                </div>
              </div>
            )}
            {log.new_value && (
              <div>
                <div className="text-sm font-medium text-green-600 mb-1">变更后:</div>
                <div className="text-xs bg-green-50 p-2 rounded font-mono">
                  {JSON.stringify(log.new_value, null, 2)}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setSelectedLog(log)}
          >
            查看详情
          </Button>
        </div>
      </CardContent>
    </Card>
  );

  const AuditLogDetail = ({ log }: { log: AuditLog }) => (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileText className="w-5 h-5" />
          审计日志详情
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label className="text-sm font-medium">操作类型</Label>
            <div className="mt-1">
              <Badge className={ACTION_COLORS[log.action as keyof typeof ACTION_COLORS] || 'bg-gray-100 text-gray-800'}>
                {log.action}
              </Badge>
            </div>
          </div>
          <div>
            <Label className="text-sm font-medium">资源类型</Label>
            <div className="mt-1 text-sm">{log.resource_type}</div>
          </div>
          <div>
            <Label className="text-sm font-medium">资源ID</Label>
            <div className="mt-1 text-sm">{log.resource_id || '无'}</div>
          </div>
          <div>
            <Label className="text-sm font-medium">操作者</Label>
            <div className="mt-1 text-sm">{log.operator || '系统'}</div>
          </div>
        </div>

        <div>
          <Label className="text-sm font-medium">时间戳</Label>
          <div className="mt-1 text-sm">{new Date(log.timestamp).toLocaleString()}</div>
        </div>

        {log.remarks && (
          <div>
            <Label className="text-sm font-medium">备注</Label>
            <div className="mt-1 text-sm bg-gray-50 p-2 rounded">
              {log.remarks}
            </div>
          </div>
        )}

        {(log.old_value || log.new_value) && (
          <div className="space-y-4">
            <Label className="text-sm font-medium">变更详情</Label>
            
            {log.old_value && (
              <div>
                <div className="text-sm font-medium text-red-600 mb-2">变更前</div>
                <div className="text-xs bg-red-50 p-3 rounded font-mono overflow-x-auto">
                  <pre>{JSON.stringify(log.old_value, null, 2)}</pre>
                </div>
              </div>
            )}

            {log.new_value && (
              <div>
                <div className="text-sm font-medium text-green-600 mb-2">变更后</div>
                <div className="text-xs bg-green-50 p-3 rounded font-mono overflow-x-auto">
                  <pre>{JSON.stringify(log.new_value, null, 2)}</pre>
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );

  return (
    <div className="p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
              审计日志
            </h1>
            <p className="text-muted-foreground mt-2">系统操作记录与变更追踪</p>
          </div>
          <div className="flex gap-2">
            <Button onClick={loadAuditLogs} variant="outline" disabled={loading}>
              <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
              刷新
            </Button>
            <Button onClick={exportAuditLogs} variant="outline">
              <Download className="w-4 h-4 mr-2" />
              导出
            </Button>
          </div>
        </div>

        <div className="grid lg:grid-cols-4 gap-6">
          {/* 筛选器 */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Search className="w-4 h-4" />
                筛选条件
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="resource_type">资源类型</Label>
                <Select
                  value={filter.resource_type || ''}
                  onValueChange={(value) => setFilter({
                    ...filter,
                    resource_type: value || undefined
                  })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="选择资源类型" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">全部</SelectItem>
                    {RESOURCE_TYPES.map(type => (
                      <SelectItem key={type} value={type}>{type}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="action">操作类型</Label>
                <Select
                  value={filter.action || ''}
                  onValueChange={(value) => setFilter({
                    ...filter,
                    action: value || undefined
                  })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="选择操作类型" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">全部</SelectItem>
                    {ACTIONS.map(action => (
                      <SelectItem key={action} value={action}>{action}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="operator">操作者</Label>
                <Input
                  id="operator"
                  placeholder="搜索操作者"
                  value={filter.operator || ''}
                  onChange={(e) => setFilter({
                    ...filter,
                    operator: e.target.value || undefined
                  })}
                />
              </div>

              <div>
                <Label htmlFor="start_date">开始日期</Label>
                <Input
                  id="start_date"
                  type="date"
                  value={filter.start_date || ''}
                  onChange={(e) => setFilter({
                    ...filter,
                    start_date: e.target.value || undefined
                  })}
                />
              </div>

              <div>
                <Label htmlFor="end_date">结束日期</Label>
                <Input
                  id="end_date"
                  type="date"
                  value={filter.end_date || ''}
                  onChange={(e) => setFilter({
                    ...filter,
                    end_date: e.target.value || undefined
                  })}
                />
              </div>

              <div className="pt-2 border-t">
                <div className="text-sm text-muted-foreground">
                  筛选结果: {filteredLogs.length} / {auditLogs.length}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 日志列表 */}
          <div className="lg:col-span-3">
            <Card>
              <CardHeader>
                <CardTitle>审计日志列表</CardTitle>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[600px] pr-4">
                  <div className="space-y-3">
                    {filteredLogs.length > 0 ? (
                      filteredLogs.map((log) => (
                        <AuditLogCard key={log.id} log={log} />
                      ))
                    ) : (
                      <div className="text-center py-12 text-muted-foreground">
                        {auditLogs.length === 0 ? '暂无审计日志' : '无符合条件的日志'}
                      </div>
                    )}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* 详情对话框 */}
        {selectedLog && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
            <Card className="w-full max-w-4xl max-h-[90vh] overflow-y-auto">
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>审计日志详情</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedLog(null)}
                  >
                    ×
                  </Button>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <AuditLogDetail log={selectedLog} />
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
