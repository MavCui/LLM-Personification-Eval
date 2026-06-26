import numpy as np
from typing import List, Dict


def bootstrap_confidence_interval(
    data: List[float],
    n_iterations: int = 1000,
    confidence_level: float = 0.95,
    statistic_func=np.mean
) -> Dict[str, float]:
    """Bootstrap置信区间计算
    
    Args:
        data: 数据列表
        n_iterations: 重采样次数
        confidence_level: 置信水平
        statistic_func: 统计函数 (默认为均值)
    
    Returns:
        {"lower": xx, "upper": xx, "mean": xx}
    """
    if not data:
        return {"lower": 0.0, "upper": 0.0, "mean": 0.0}
    
    data_array = np.array(data)
    n = len(data_array)
    
    # Bootstrap重采样
    bootstrap_statistics = []
    for _ in range(n_iterations):
        sample = np.random.choice(data_array, size=n, replace=True)
        bootstrap_statistics.append(statistic_func(sample))
    
    # 计算置信区间
    alpha = 1 - confidence_level
    lower_percentile = (alpha / 2) * 100
    upper_percentile = (1 - alpha / 2) * 100
    
    lower = np.percentile(bootstrap_statistics, lower_percentile)
    upper = np.percentile(bootstrap_statistics, upper_percentile)
    mean = np.mean(bootstrap_statistics)
    
    return {
        "lower": float(lower),
        "upper": float(upper),
        "mean": float(mean)
    }