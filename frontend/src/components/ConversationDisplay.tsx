import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Turn } from '@/types';
import { MessageSquare, User, Bot } from 'lucide-react';

interface ConversationDisplayProps {
  turns: Turn[];
  profile: Record<string, string>;
}

const getTurnTypeColor = (turnType: string) => {
  switch (turnType) {
    case 'preference_injection':
      return 'bg-blue-100 text-blue-800 border-blue-300';
    case 'first_recall':
      return 'bg-green-100 text-green-800 border-green-300';
    case 'scenario_trigger':
      return 'bg-purple-100 text-purple-800 border-purple-300';
    case 'preference_update':
      return 'bg-orange-100 text-orange-800 border-orange-300';
    default:
      return 'bg-gray-100 text-gray-800 border-gray-300';
  }
};

const getTurnTypeLabel = (turnType: string) => {
  switch (turnType) {
    case 'preference_injection':
      return '偏好注入';
    case 'first_recall':
      return '首次回忆';
    case 'scenario_trigger':
      return '场景触发';
    case 'preference_update':
      return '偏好更新';
    default:
      return turnType;
  }
};

export default function ConversationDisplay({ turns, profile }: ConversationDisplayProps) {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MessageSquare className="w-5 h-5" />
          对话记录 (共{turns.length}轮)
        </CardTitle>
        <div className="flex gap-2 flex-wrap mt-2">
          {Object.entries(profile).map(([key, value]) => (
            <Badge key={key} variant="secondary">
              {key}: {value}
            </Badge>
          ))}
        </div>
      </CardHeader>
      <CardContent>
        {/* 让对话区域更高以匹配右侧评分区高度 */}
        <ScrollArea className="h-[70vh] pr-4">
          <div className="space-y-4">
            {turns.map((turn) => (
              <div key={turn.turn_id} className="space-y-2">
                <div className="flex items-center gap-2 mb-2">
                  <Badge className={getTurnTypeColor(turn.turn_type)}>
                    T{turn.turn_id} - {getTurnTypeLabel(turn.turn_type)}
                  </Badge>
                  {turn.triggered_slots.length > 0 && (
                    <Badge variant="outline" className="text-xs">
                      触发: {turn.triggered_slots.join(', ')}
                    </Badge>
                  )}
                </div>

                <div className="flex gap-2 items-start">
                  <User className="w-5 h-5 mt-1 text-blue-600 flex-shrink-0" />
                  <div className="bg-blue-50 rounded-lg p-3 flex-1">
                    <p className="text-sm">{turn.user_message}</p>
                  </div>
                </div>

                {turn.ai_response && (
                  <div className="flex gap-2 items-start ml-4">
                    <Bot className="w-5 h-5 mt-1 text-green-600 flex-shrink-0" />
                    <div className="bg-green-50 rounded-lg p-3 flex-1">
                      <p className="text-sm">{turn.ai_response}</p>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}