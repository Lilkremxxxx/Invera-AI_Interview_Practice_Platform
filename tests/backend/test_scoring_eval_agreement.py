import os
import sys

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "eval", "scoring"))

from agreement import (  # noqa: E402
    bootstrap_ci,
    exact_agreement,
    mean_absolute_error,
    quadratic_weighted_kappa,
    spearman,
    within_one,
)

ALL_STATS = (within_one, exact_agreement, mean_absolute_error, spearman, quadratic_weighted_kappa)


def test_perfect_agreement():
    scores = [1, 2, 3, 4, 5]

    assert within_one(scores, scores) == 1.0
    assert exact_agreement(scores, scores) == 1.0
    assert mean_absolute_error(scores, scores) == 0.0
    assert spearman(scores, scores) == pytest.approx(1.0)
    assert quadratic_weighted_kappa(scores, scores) == pytest.approx(1.0)


def test_constant_offset_keeps_the_rank_but_lowers_kappa():
    human = [1, 2, 3, 4]
    ai = [2, 3, 4, 5]

    assert within_one(ai, human) == 1.0
    assert exact_agreement(ai, human) == 0.0
    assert mean_absolute_error(ai, human) == 1.0
    assert spearman(ai, human) == pytest.approx(1.0)
    # Observed disagreement 1; expected 1.25 + 1.25 + 1 = 3.5; kappa = 1 - 1/3.5.
    assert quadratic_weighted_kappa(ai, human) == pytest.approx(5 / 7)


def test_kappa_matches_the_confusion_matrix_definition():
    ai = [1, 2, 3, 3]
    human = [1, 3, 3, 1]
    # Observed (0+1+0+4)/4 = 1.25; expected over all 16 pairs = (0+4+4+0 + 1+1+1+1 + 2*(4+0+0+4))/16 = 1.75.
    assert quadratic_weighted_kappa(ai, human) == pytest.approx(1 - 1.25 / 1.75)


def test_reversed_order_is_a_negative_correlation():
    assert spearman([1, 2, 3], [3, 2, 1]) == pytest.approx(-1.0)
    assert quadratic_weighted_kappa([1, 2, 3], [3, 2, 1]) == pytest.approx(-1.0)


def test_spearman_gives_tied_scores_their_average_rank():
    # Ranks (1, 2.5, 2.5, 4) against (1, 2, 3, 4): covariance sum 4.5, variance sums 4.5 and 5.
    assert spearman([1, 2, 2, 3], [1, 2, 3, 4]) == pytest.approx(4.5 / (4.5 * 5) ** 0.5)


def test_within_one_is_not_fooled_by_float_rounding():
    # 8.3 - 7.3 is 1.0000000000000009 in binary floating point.
    assert within_one([8.3], [7.3]) == 1.0
    assert within_one([8.4], [7.3]) == 0.0


def test_single_row_has_no_correlation_and_no_interval():
    assert within_one([4], [3]) == 1.0
    assert mean_absolute_error([4], [3]) == 1.0
    assert spearman([4], [3]) is None
    assert quadratic_weighted_kappa([4], [3]) is None
    assert bootstrap_ci(within_one, [4], [3]) is None


def test_correlation_is_undefined_when_a_rater_never_varies():
    assert spearman([3, 3, 3], [1, 2, 3]) is None
    assert quadratic_weighted_kappa([3, 3, 3], [3, 3, 3]) is None


@pytest.mark.parametrize("stat", ALL_STATS)
def test_empty_input_is_undefined_not_zero(stat):
    assert stat([], []) is None
    assert bootstrap_ci(stat, [], []) is None


@pytest.mark.parametrize("stat", ALL_STATS)
def test_different_lengths_are_rejected(stat):
    with pytest.raises(ValueError):
        stat([1, 2], [1])


def test_bootstrap_interval_is_reproducible_and_contains_the_estimate():
    ai = [1, 2, 3, 4, 5, 3, 2, 4, 5, 1]
    human = [1, 4, 3, 4, 3, 3, 2, 1, 5, 2]

    low, high = bootstrap_ci(within_one, ai, human)

    assert low < within_one(ai, human) < high
    assert 0.0 <= low and high <= 1.0
    assert (low, high) == bootstrap_ci(within_one, ai, human)
