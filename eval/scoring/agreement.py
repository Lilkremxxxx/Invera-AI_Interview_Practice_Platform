"""Agreement statistics between two raters. A statistic that is undefined for the input is None, never 0."""

from __future__ import annotations

import random
import statistics
from collections.abc import Callable, Sequence

Scores = Sequence[float]

# One-decimal scores are not exact in binary: 8.3 - 7.3 comes out slightly above 1.
TOLERANCE = 1e-9


def _gaps(a: Scores, b: Scores) -> list[float]:
    return [abs(x - y) for x, y in zip(a, b, strict=True)]


def _share_within(a: Scores, b: Scores, limit: float) -> float | None:
    gaps = _gaps(a, b)
    return sum(gap <= limit + TOLERANCE for gap in gaps) / len(gaps) if gaps else None


def within_one(a: Scores, b: Scores) -> float | None:
    return _share_within(a, b, 1)


def exact_agreement(a: Scores, b: Scores) -> float | None:
    return _share_within(a, b, 0)


def mean_absolute_error(a: Scores, b: Scores) -> float | None:
    gaps = _gaps(a, b)
    return statistics.fmean(gaps) if gaps else None


def _average_ranks(values: Scores) -> list[float]:
    ordered = sorted(values)
    return [ordered.index(value) + (ordered.count(value) + 1) / 2 for value in values]


def spearman(a: Scores, b: Scores) -> float | None:
    if len(a) != len(b):
        raise ValueError("Both raters must have scored the same answers.")
    try:
        return statistics.correlation(_average_ranks(a), _average_ranks(b))
    except statistics.StatisticsError:  # fewer than two answers, or a rater who never varies
        return None


def quadratic_weighted_kappa(a: Scores, b: Scores) -> float | None:
    """1 - observed / chance-expected squared disagreement.

    Equal to the confusion-matrix form on integer scores, and needs no rounding when an AI score or a
    two-grader mean falls between two levels.
    """
    gaps = _gaps(a, b)
    if len(gaps) < 2:
        return None
    expected = statistics.pvariance(a) + statistics.pvariance(b) + (statistics.fmean(a) - statistics.fmean(b)) ** 2
    return 1 - statistics.fmean(gap**2 for gap in gaps) / expected if expected else None


def bootstrap_ci(
    stat: Callable[[Scores, Scores], float | None],
    a: Scores,
    b: Scores,
    resamples: int = 2000,
    seed: int = 20270101,
) -> tuple[float, float] | None:
    """95% percentile interval from resampling answers with replacement."""
    if len(a) < 2:
        return None
    rng = random.Random(seed)
    values = []
    for _ in range(resamples):
        picks = rng.choices(range(len(a)), k=len(a))
        value = stat([a[i] for i in picks], [b[i] for i in picks])
        if value is not None:
            values.append(value)
    if len(values) < 2:
        return None
    cuts = statistics.quantiles(values, n=40, method="inclusive")
    return cuts[0], cuts[-1]
