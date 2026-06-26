import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { RatingItem } from '@/types';

interface RatingCardProps {
  dimension: string;
  title: string;
  description: string;
  items: RatingItem[];
  values: Record<string, number>;
  onChange: (itemId: string, value: number) => void;
}

export default function RatingCard({ dimension, title, description, items, values, onChange }: RatingCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {items.map((item) => (
          <div key={item.id} className="space-y-3">
            <Label className="text-sm font-medium">{item.label}</Label>
            <RadioGroup
              value={values[item.id]?.toString() || ''}
              onValueChange={(value) => onChange(item.id, parseInt(value))}
              className="flex gap-2"
            >
              {Array.from({ length: item.max - item.min + 1 }, (_, i) => i + item.min).map((value) => (
                <div key={value} className="flex flex-col items-center gap-1">
                  <RadioGroupItem value={value.toString()} id={`${item.id}-${value}`} />
                  <Label htmlFor={`${item.id}-${value}`} className="text-xs cursor-pointer">
                    {value}
                  </Label>
                </div>
              ))}
            </RadioGroup>
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>{item.minLabel}</span>
              <span>{item.maxLabel}</span>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}