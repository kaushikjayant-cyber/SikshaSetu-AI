"""Number variants: every generated question must be well formed and its marked answer must be right.

The answers are re-checked here from the numbers each generator picked (params), not with the generator's own code.
"""
import random
from fractions import Fraction

import pytest

from app.services import variants as v

RUNS = 300


def _answer(q):
    return q["options"][q["correct_index"]]


@pytest.mark.parametrize("key", sorted(v.GENERATORS))
def test_generated_questions_are_well_formed(key):
    rng = random.Random(key)
    stems = set()
    for _ in range(RUNS):
        q = v.generate(key, rng)
        assert len(q["options"]) == 4 and len(set(q["options"])) == 4, q
        assert 0 <= q["correct_index"] < 4 and q["stem"] and q["explanation"]
        assert "None" not in q["stem"] + q["explanation"] + "".join(q["options"])
        stems.add(q["stem"] + "|" + "|".join(sorted(q["options"])))
    assert len(stems) >= 5  # really varies (for "which list is an AP" only the lists change)


def _roots_ok(coeffs, roots):
    return all(sum(Fraction(c) * Fraction(r) ** (len(coeffs) - 1 - i) for i, c in enumerate(coeffs)) == 0
               for r in roots)


def _each(key, n=RUNS):
    rng = random.Random(f"check-{key}")
    return [v.generate(key, rng) for _ in range(n)]


@pytest.mark.parametrize("key", ["roots_monic", "roots_nonmonic"])
def test_roots_really_are_roots(key):
    for q in _each(key):
        p = q["params"]
        assert _roots_ok(p["coeffs"], p["roots"]), q
        assert v.poly(*p["coeffs"]) in q["stem"]
        assert all(v.n(r) in _answer(q) for r in p["roots"])


def test_root_check():
    for q in _each("root_check"):
        assert _roots_ok(q["params"]["coeffs"], [q["params"]["answer"]])
        assert _answer(q) == v.n(q["params"]["answer"])


def test_surd_roots():
    for q in _each("roots_surd"):
        a, b, c = q["params"]["coeffs"]
        p, s = q["params"]["p"], q["params"]["q"]
        # roots p ± √s  <=>  sum 2p and product p² − s
        assert -b == 2 * p and c == p * p - s and _answer(q) == f"{v.n(p)} ± √{s}"


def test_discriminant_and_nature():
    for q in _each("discriminant_value"):
        a, b, c = q["params"]["coeffs"]
        assert _answer(q) == v.n(b * b - 4 * a * c) and v.poly(a, b, c) in q["stem"]
    for key in ("nature_of_roots", "nature_of_roots_2"):
        for q in _each(key):
            a, b, c = q["params"]["coeffs"]
            d = b * b - 4 * a * c
            want = "two distinct real roots" if d > 0 else "two equal real roots" if d == 0 else "no real roots"
            assert _answer(q) == want and v.poly(a, b, c) in q["stem"]


def test_equal_roots_k():
    for q in _each("equal_roots_k"):
        k = int(_answer(q))
        assert k > 0 and k * k == 4 * q["params"]["c"]


def _coeffs(equation):
    """'x² + 3x − 40 = 0' -> (1, 3, -40), read back from the text the student sees."""
    lhs = equation.split(" = ")[0].replace("−", "-").replace(" ", "")
    a = b = c = 0
    for term in lhs.replace("-", "+-").split("+"):
        if not term:
            continue
        if "x²" in term:
            a = int(term.replace("x²", "") or 1) if term not in ("-x²",) else -1
        elif "x" in term:
            b = int(term.replace("x", "") if term not in ("x", "-x") else term.replace("x", "1"))
        else:
            c = int(term)
    return a, b, c


def test_word_problems_give_the_right_equation():
    for q in _each("rect_area_equation"):
        p = q["params"]
        a, b, c = _coeffs(_answer(q))
        assert (a, b, c) == (1, p["k"], -p["area"]) and p["x"] * (p["x"] + p["k"]) == p["area"]
        assert a * p["x"] ** 2 + b * p["x"] + c == 0          # the breadth really solves the marked equation
    for q in _each("consecutive_product"):
        x = q["params"]["x"]
        a, b, c = _coeffs(_answer(q))
        assert (a, b, c) == (1, 1, -x * (x + 1)) and str(x * (x + 1)) in q["stem"]
        for i, opt in enumerate(q["options"]):
            if i != q["correct_index"]:
                a, b, c = _coeffs(opt)
                assert a * x * x + b * x + c != 0                  # no wrong option is also satisfied by x


def _ap_term(a, d, k):
    return a + (k - 1) * d


def _ap_sum_brute(a, d, k):
    return sum(_ap_term(a, d, i) for i in range(1, k + 1))


@pytest.mark.parametrize("key", ["ap_nth_term", "ap_nth_ad", "ap_seats", "ap_ladder", "ap_savings_nth"])
def test_ap_nth_term(key):
    for q in _each(key):
        p = q["params"]
        assert _answer(q).replace("₹", "").replace(" cm", "") == v.n(_ap_term(p["a"], p["d"], p["k"]))


@pytest.mark.parametrize("key", ["ap_sum_seq", "ap_sum_ad", "ap_savings_sum"])
def test_ap_sums(key):
    for q in _each(key):
        p = q["params"]
        assert _answer(q).replace("₹", "") == v.n(_ap_sum_brute(p["a"], p["d"], p["k"]))


def test_other_ap_questions():
    for q in _each("sum_naturals"):
        assert int(_answer(q)) == sum(range(1, q["params"]["k"] + 1))
    for q in _each("ap_which_term"):
        p = q["params"]
        assert _ap_term(p["a"], p["d"], p["answer"]) == p["value"] and _answer(q) == v.ordinal(p["answer"])
    for q in _each("ap_common_diff"):
        terms = [int(t.replace("−", "-")) for t in q["stem"].split("AP ")[1].split(", ...")[0].split(", ")]
        diffs = {terms[i + 1] - terms[i] for i in range(len(terms) - 1)}
        assert diffs == {q["params"]["answer"]} and _answer(q) == v.n(q["params"]["answer"])
    for key in ("ap_identify", "ap_not_identify"):
        for q in _each(key):
            def is_ap(s):
                t = [int(x.replace("−", "-")) for x in s.split(", ")]
                return len({t[i + 1] - t[i] for i in range(len(t) - 1)}) == 1
            flags = [is_ap(o) for o in q["options"]]
            want = [i == q["correct_index"] for i in range(4)]
            assert flags == (want if key == "ap_identify" else [not w for w in want]), q


def test_polynomial_questions():
    for q in _each("factor_check"):
        p = q["params"]
        assert v.evaluate(p["coeffs"], p["answer"]) == 0 and _answer(q) == v.fac(p["answer"])
        assert all(v.evaluate(p["coeffs"], w) != 0 for w in p["not_factors"])   # wrong options really are not factors
    for q in _each("factorise_quadratic"):
        r, s = q["params"]["roots"]
        assert _roots_ok(q["params"]["coeffs"], (r, s))
        assert v.fac(r) in _answer(q) and v.fac(s) in _answer(q)
    for q in _each("evaluate_poly"):
        p = q["params"]
        assert _answer(q) == v.n(v.evaluate(p["coeffs"], p["x"]))
        assert sum(c * p["x"] ** (len(p["coeffs"]) - 1 - i) for i, c in enumerate(p["coeffs"])) == p["answer"]
    for q in _each("zero_linear") + _each("zero_linear_frac"):
        a, b = q["params"]["coeffs"]
        assert a * q["params"]["answer"] + b == 0 and _answer(q) == v.n(q["params"]["answer"])
    for q in _each("factor_k"):
        r, c, k = q["params"]["r"], q["params"]["c"], q["params"]["answer"]
        assert r * r - r * k + c == 0            # x = −r is a root of x² + kx + c
    for q in _each("diff_squares_product"):
        assert int(_answer(q)) == q["params"]["x"] * q["params"]["y"]
    for q in _each("poly_degree"):
        assert int(_answer(q)) == len(q["params"]["coeffs"]) - 1


def test_formatting():
    assert v.poly(1, -5, 6) == "x² − 5x + 6"
    assert v.poly(2, 0, -1) == "2x² − 1"
    assert v.poly(-1, 1, 0) == "−x² + x"
    assert v.poly(1, 0, 0, 1) == "x³ + 1"
    assert v.n(Fraction(-3, 2)) == "−3/2" and v.fac(-4) == "x + 4" and v.fac(3) == "x − 3"
    assert [v.ordinal(k) for k in (1, 2, 3, 4, 11, 12, 13, 21, 22, 23)] == \
        ["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "23rd"]
