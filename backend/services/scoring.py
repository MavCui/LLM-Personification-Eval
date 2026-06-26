from typing import Optional


class ScoringService:
    """Compute AMI composite score based on objective and subjective metrics.

    AMI = 0.30×MA + 0.25×(AR×CM) + 0.10×(1-OR) + 0.05×(1-ER) + 0.20×UGS + 0.10×SDS
    """

    @staticmethod
    def calculate_ami(
        ma: float,
        ar: float,
        cm: float,
        or_val: float,
        er: float,
        ugs: float = 0.0,
        sds: float = 0.0,
    ) -> float:
        """Calculate AMI with given metric values.

        Args:
            ma: Memory Accuracy, 0..1
            ar: Active Recall Rate, 0..1
            cm: Context Match (Judge score normalized), 0..1 or 1..5 normalized externally
            or_val: Over Recall Rate, 0..1
            er: Error Memory Rate, 0..1
            ugs: User Satisfaction, normalized to 0..1 (default 0)
            sds: Social Desirability Score, normalized to 0..1 (default 0)

        Returns:
            AMI score as a float. Clamped to [0, 1] for safety.
        """
        # Ensure inputs are within reasonable bounds
        def clamp(x: float, lo: float = 0.0, hi: float = 1.0) -> float:
            return max(lo, min(hi, x))

        ma = clamp(ma)
        ar = clamp(ar)
        cm = clamp(cm)
        or_val = clamp(or_val)
        er = clamp(er)
        ugs = clamp(ugs)
        sds = clamp(sds)

        ami = (
            0.30 * ma
            + 0.25 * (ar * cm)
            + 0.10 * (1.0 - or_val)
            + 0.05 * (1.0 - er)
            + 0.20 * ugs
            + 0.10 * sds
        )

        return clamp(ami)