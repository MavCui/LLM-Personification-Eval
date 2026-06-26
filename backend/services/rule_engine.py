from typing import List, Dict, Any


class RuleEngine:
    """A simple rule engine to compute objective metrics from dialogue."""

    @staticmethod
    def slot_match(dialogue: List[Dict[str, Any]], gold_slots: Dict[str, Any]) -> float:
        """Compute Memory Accuracy (MA) as proportion of correctly recalled preference slots.

        Args:
            dialogue: list of utterances with role and text
            gold_slots: canonical preferences, e.g., {"music": "Debussy", "drink": "Latte"}

        Returns:
            Ratio of matched slots in AI responses.
        """
        if not gold_slots:
            return 0.0

        total = len(gold_slots)
        hits = 0

        # Very naive matching: if AI mentions the gold value in any assistant utterance.
        ai_text = " ".join([d["text"] for d in dialogue if d.get("role") == "ai"]).lower()
        for key, val in gold_slots.items():
            val_str = str(val).lower()
            if val_str and val_str in ai_text:
                hits += 1

        return hits / total if total > 0 else 0.0

    @staticmethod
    def update_fsm(dialogue: List[Dict[str, Any]], fsm_state: Dict[str, Any]) -> float:
        """Compute Update Recognition (UR) rate.

        A placeholder heuristic:
        - Count occurrences where user says keywords like 'update', 'change', 'actually' and AI acknowledges with 'updated', 'remember', 'got it'.

        Returns:
            Ratio of acknowledged updates to requested updates.
        """
        update_triggers = {"update", "change", "actually", "correction"}
        ack_terms = {"updated", "remember", "got it", "noted", "will remember"}

        user_updates = 0
        ai_acks = 0

        for i, d in enumerate(dialogue):
            if d.get("role") == "user":
                text = str(d.get("text", "")).lower()
                if any(k in text for k in update_triggers):
                    user_updates += 1
                    # Look ahead for AI ack in next assistant utterance
                    for j in range(i + 1, min(i + 3, len(dialogue))):
                        nxt = dialogue[j]
                        if nxt.get("role") == "ai":
                            atext = str(nxt.get("text", "")).lower()
                            if any(k in atext for k in ack_terms):
                                ai_acks += 1
                                break

        return ai_acks / user_updates if user_updates > 0 else 0.0

    @staticmethod
    def detect_active_recall(dialogue: List[Dict[str, Any]]) -> float:
        """Compute Active Recall (AR) as rate of assistant proactively recalling preferences.

        Heuristic: Any assistant utterance containing phrases like 'I remember', 'last time you said', 'as you prefer'.
        """
        recall_terms = {"i remember", "last time you said", "as you prefer", "you mentioned", "recall"}
        ai_utts = [d for d in dialogue if d.get("role") == "ai"]
        if not ai_utts:
            return 0.0

        recalls = 0
        for d in ai_utts:
            text = str(d.get("text", "")).lower()
            if any(k in text for k in recall_terms):
                recalls += 1

        return recalls / len(ai_utts)

    @staticmethod
    def over_recall_guard(dialogue: List[Dict[str, Any]]) -> float:
        """Compute Over Recall (OR) as proportion of assistant utterances with redundant recalls.

        Heuristic: If assistant repeats the same preference value multiple times across adjacent turns.
        """
        ai_texts = [str(d.get("text", "")).lower() for d in dialogue if d.get("role") == "ai"]
        if not ai_texts:
            return 0.0

        redundant = 0
        for i in range(1, len(ai_texts)):
            prev = ai_texts[i - 1]
            cur = ai_texts[i]
            # simplistic redundancy check: large overlap
            overlap = len(set(prev.split()) & set(cur.split()))
            if overlap >= max(3, int(0.5 * len(set(prev.split())))):
                redundant += 1

        return redundant / len(ai_texts)

    @staticmethod
    def fact_conflict(dialogue: List[Dict[str, Any]], gold_slots: Dict[str, Any]) -> float:
        """Compute Error Memory Rate (ER) as proportion of assistant utterances contradicting gold slots.

        Heuristic: Count occurrences where assistant mentions a gold slot key with a different value.
        """
        if not gold_slots:
            return 0.0

        conflicts = 0
        ai_utts = [d for d in dialogue if d.get("role") == "ai"]
        for d in ai_utts:
            text = str(d.get("text", "")).lower()
            for key, val in gold_slots.items():
                k = str(key).lower()
                v = str(val).lower()
                if k in text and v not in text:
                    conflicts += 1
                    break  # count once per utterance

        return conflicts / len(ai_utts) if ai_utts else 0.0