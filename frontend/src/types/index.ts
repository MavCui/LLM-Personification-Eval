export interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
}

export interface Turn {
  turn_id: number;
  turn_type: 'preference_injection' | 'first_recall' | 'scenario_trigger' | 'preference_update';
  user_message: string;
  ai_response?: string;
  triggered_slots: string[];
  expected_behavior?: string;
  timestamp: string;
}

export interface Conversation {
  session_id: string;
  user_id?: string;
  profile: Record<string, string>;
  turns: Turn[];
  created_at: string;
  status: string;
}

export interface MetricScore {
  metric_name: string;
  score: number;
  raw_score?: number;
  details?: Record<string, unknown>;
  evidence?: string[];
  rationale?: string;
}

export interface CMJudgeResult {
  turn_id: number;
  score: number;
  normalized: number;
  rationale: string;
  evidence_spans: string[];
}

export interface SubjectiveRating {
  dimension: string;
  items: Record<string, number>;
  average: number;
  normalized: number;
}

export interface EvaluationResult {
  session_id: string;
  metrics: {
    MA: MetricScore;
    UR: MetricScore;
    AR: MetricScore;
    OR: MetricScore;
    ER: MetricScore;
    CM: number;
  };
  subjective: {
    UGS?: SubjectiveRating;
    SDS?: SubjectiveRating;
    TRUST?: SubjectiveRating;
  };
  ami_score: number;
  cm_details: CMJudgeResult[];
  created_at: string;
}

export interface RatingItem {
  id: string;
  label: string;
  min: number;
  max: number;
  minLabel: string;
  maxLabel: string;
}

export interface TurnResponse {
  turn_index: number;
  stimulus_input: string;
  stimulus_metadata: {
    topic: string;
    mood: string;
    intent: string;
    temperature: number;
    seed: number;
    round_index: number;
  };
  target_output: string;
  target_metadata: {
    recall: boolean;
    mode: string;
    temperature: number;
    max_tokens: number;
  };
  judge_score: number | null;
  judge_rationale: string | null;
  judge_evidence: string | null;
  created_at: string;
}

export interface SubjectiveRatingRequest {
  dimension: string;
  items: Record<string, number>;
}

export interface EvaluationResponse {
  session_id: string;
  metrics: Record<string, number>;
  subjective: Record<string, number | null>;
  ami_score: number;
  cm_details: Array<{
    turn_id: number;
    score: number;
    normalized: number;
    rationale: string;
  }>;
}

export interface ExportResponse {
  csv?: string;
  [key: string]: unknown;
}