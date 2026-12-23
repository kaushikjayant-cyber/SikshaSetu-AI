"""Fresh numbers for numeric questions, so a quiz taken again is not the same quiz.

A question can name a generator (Question.variant). Each time a student starts a quiz, the generator makes a new
version of that question: same skill, same wording, new numbers, with the answer worked out by the code below
(never by AI). The approved question in the bank is one example of what the generator makes.

Every generator returns stem, 4 distinct options, correct_index and a worked explanation. `params` holds the numbers
used, for the tests that check the maths independently; it is never sent to students.
"""
import random
from fractions import Fraction

SUP = str.maketrans("0123456789", "⁰¹²³⁴⁵⁶⁷⁸⁹")
SUB = str.maketrans("0123456789", "₀₁₂₃₄₅₆₇₈₉")


class _Retry(Exception):
    """The numbers picked give a clash (e.g. two equal options); pick again."""


# ---------------------------------------------------------------- formatting
def n(v) -> str:
    """Number with a proper minus sign; fractions as p/q."""
    v = Fraction(v)
    body = str(abs(v.numerator)) if v.denominator == 1 else f"{abs(v.numerator)}/{v.denominator}"
    return ("−" if v < 0 else "") + body


def par(v) -> str:
    """Number, in brackets when negative: for working such as 4 × (−3)."""
    return f"({n(v)})" if v < 0 else n(v)


def pm(v, unit: str = "") -> str:
    """' + 5' / ' − 5' as the next term of a sum (coefficient 1 is dropped before a unit such as k)."""
    mag = abs(v)
    body = (unit if mag == 1 and unit else f"{n(mag)}{unit}")
    return f"{'−' if v < 0 else '+'} {body}"


def poly(*coeffs, var: str = "x") -> str:
    """Polynomial from its coefficients, highest power first: poly(1, -5, 6) -> 'x² − 5x + 6'."""
    deg = len(coeffs) - 1
    out = ""
    for i, c in enumerate(coeffs):
        p = deg - i
        if c == 0:
            continue
        mag = abs(c)
        body = ("" if mag == 1 and p > 0 else n(mag)) + (var if p >= 1 else "") + (str(p).translate(SUP) if p >= 2 else "")
        out = (("−" if c < 0 else "") + body) if not out else f"{out} {'−' if c < 0 else '+'} {body}"
    return out or "0"


def fac(r) -> str:
    """The factor that is zero at x = r: fac(3) -> 'x − 3', fac(-4) -> 'x + 4'."""
    return f"x − {n(r)}" if r > 0 else f"x + {n(-r)}"


def ordinal(k: int) -> str:
    suffix = "th" if 10 <= k % 100 <= 20 else {1: "st", 2: "nd", 3: "rd"}.get(k % 10, "th")
    return f"{k}{suffix}"


def evaluate(coeffs, x) -> int:
    total = 0
    for c in coeffs:
        total = total * x + c
    return total


def nz(rng: random.Random, lo: int, hi: int) -> int:
    """Random non-zero integer in [-hi, -lo] ∪ [lo, hi]."""
    return rng.randint(lo, hi) * rng.choice((1, -1))


def _mc(rng, stem, correct, wrong, why, **params) -> dict:
    options = [correct, *wrong]
    if len(set(options)) != 4:
        raise _Retry
    rng.shuffle(options)
    return {"stem": stem, "options": options, "correct_index": options.index(correct), "explanation": why,
            "params": params}


def _fixed(stem, options, correct_index, why, **params) -> dict:
    return {"stem": stem, "options": list(options), "correct_index": correct_index, "explanation": why,
            "params": params}


def _pair(a, b) -> str:
    lo, hi = sorted((a, b))
    return f"{n(lo)} and {n(hi)}"


# ---------------------------------------------------------------- Class 10: Quadratic Equations
def coef_of_x(rng):
    a, b, c = rng.randint(2, 9), nz(rng, 1, 9), nz(rng, 1, 9)
    return _mc(rng, f"In the equation {poly(a, b, c)} = 0, what is the coefficient of x?",
               n(b), [n(a), n(c), n(-b)],
               f"In ax² + bx + c = 0 the coefficient of x is b. Here b = {n(b)}.", a=a, b=b, c=c, answer=b)


def roots_monic(rng):
    r1, r2 = nz(rng, 1, 9), nz(rng, 1, 9)
    if r1 == r2 or r1 == -r2:
        raise _Retry
    b, c = -(r1 + r2), r1 * r2
    eq = poly(1, b, c)
    return _mc(rng, f"What are the roots of {eq} = 0?",
               _pair(r1, r2), [_pair(-r1, -r2), _pair(-r1, r2), _pair(r1, -r2)],
               f"{eq} = ({fac(r1)})({fac(r2)}) = 0, so x = {n(r1)} or x = {n(r2)}.",
               coeffs=(1, b, c), roots=(r1, r2))


def roots_nonmonic(rng):
    a, q, r = rng.choice((2, 3)), nz(rng, 1, 7), nz(rng, 1, 6)
    if q % a == 0:
        raise _Retry
    coeffs = (a, a * r - q, -q * r)  # (ax − q)(x + r)
    eq = poly(*coeffs)
    root1, root2 = Fraction(q, a), -r
    if root2 in (q, Fraction(a, q)):  # a wrong option would read like "−3 and −3"
        raise _Retry
    lin =f"{a}x − {n(q)}" if q > 0 else f"{a}x + {n(-q)}"
    pair = lambda u, v: f"{n(u)} and {n(v)}"  # noqa: E731
    return _mc(rng, f"What are the roots of {eq} = 0?",
               pair(root1, root2), [pair(-root1, -root2), pair(q, root2), pair(Fraction(a, q), root2)],
               f"{eq} = ({lin})({fac(root2)}) = 0, so x = {n(root1)} or x = {n(root2)}.",
               coeffs=coeffs, roots=(root1, root2))


def root_check(rng):
    r1, r2 = nz(rng, 1, 6), nz(rng, 1, 6)
    if r1 == r2:
        raise _Retry
    b, c = -(r1 + r2), r1 * r2
    eq = poly(1, b, c)
    pool = [v for v in {0, -r1, -r2, r1 + r2, c, r1 + 1, r1 - 1, r2 + 1} if v not in (r1, r2)]
    if len(pool) < 3:
        raise _Retry
    wrong = rng.sample(sorted(pool), 3)
    return _mc(rng, f"Which value is a root of {eq} = 0?", n(r1), [n(w) for w in wrong],
               f"{eq} = ({fac(r1)})({fac(r2)}), so the roots are {n(r1)} and {n(r2)}. "
               f"Put x = {n(r1)}: the left side becomes 0.", coeffs=(1, b, c), answer=r1)


def rect_area_equation(rng):
    k, x = rng.randint(1, 9), rng.randint(3, 15)
    area = x * (x + k)
    return _mc(rng, f"The length of a rectangular plot is {k} m more than its breadth x m, and its area is {area} m². "
               "Which equation does x satisfy?",
               f"{poly(1, k, -area)} = 0", [f"{poly(1, -k, -area)} = 0", f"{poly(1, k, area)} = 0", f"2x + {k} = {area}"],
               f"Length = x + {k}, so x(x + {k}) = {area}, which gives {poly(1, k, -area)} = 0. (x = {x} m.)",
               k=k, area=area, x=x)


def consecutive_product(rng):
    x = rng.randint(5, 25)
    prod = x * (x + 1)
    return _mc(rng, f"The product of two consecutive positive integers is {prod}. If the smaller one is x, "
               "which equation is true?",
               f"{poly(1, 1, -prod)} = 0", [f"{poly(1, -1, -prod)} = 0", f"{poly(1, 2, -prod)} = 0",
                                           f"{poly(1, 1, prod)} = 0"],
               f"The next integer is x + 1, so x(x + 1) = {prod}, which gives {poly(1, 1, -prod)} = 0. "
               f"(The integers are {x} and {x + 1}.)", x=x, prod=prod)


def roots_surd(rng):
    p, q = nz(rng, 1, 4), rng.choice((2, 3, 5, 6, 7))
    coeffs = (1, -2 * p, p * p - q)
    return _mc(rng, f"What are the roots of {poly(*coeffs)} = 0?",
               f"{n(p)} ± √{q}", [f"{n(2 * p)} ± √{q}", f"{n(p)} ± 2√{q}", f"{n(-p)} ± √{q}"],
               f"a = 1, b = {n(-2 * p)}, c = {n(p * p - q)}. x = ({n(2 * p)} ± √{4 * q}) / 2 "
               f"= ({n(2 * p)} ± 2√{q}) / 2 = {n(p)} ± √{q}.", coeffs=coeffs, p=p, q=q)


def discriminant_value(rng):
    a, b, c = rng.randint(1, 5), nz(rng, 1, 9), nz(rng, 1, 9)
    d = b * b - 4 * a * c
    if d == 0:
        raise _Retry
    e = b * b + 4 * a * c
    sign = ("negative, so there are no real roots" if d < 0 else "positive, so there are two distinct real roots")
    return _mc(rng, f"What is the discriminant of {poly(a, b, c)} = 0?", n(d), [n(-d), n(e), n(-e)],
               f"D = b² − 4ac = {par(b)}² − 4 × {a} × {par(c)} = {b * b} {pm(-4 * a * c)} = {n(d)}, which is {sign}.",
               coeffs=(a, b, c), answer=d)


def _nature(rng, stem_fmt, options):
    case = rng.choice(("distinct", "equal", "none"))
    a = rng.randint(1, 3)
    if case == "equal":
        r = nz(rng, 1, 6)
        coeffs = (a, -2 * a * r, a * r * r)
    else:
        coeffs = (a, nz(rng, 1, 9), nz(rng, 1, 9))
    a, b, c = coeffs
    d = b * b - 4 * a * c
    got = "equal" if d == 0 else "distinct" if d > 0 else "none"
    if got != case:
        raise _Retry
    text = {"distinct": ", which is positive, so there are two distinct real roots",
            "equal": ", so the roots are real and equal", "none": ", which is negative, so there are no real roots"}[got]
    return _fixed(stem_fmt.format(eq=poly(*coeffs)), options, ("distinct", "equal", "none").index(got),
                  f"D = b² − 4ac = {b * b} {pm(-4 * a * c)} = {n(d)}{text}.", coeffs=coeffs, case=got)


def nature_of_roots(rng):
    return _nature(rng, "The equation {eq} = 0 has:",
                   ["two distinct real roots", "two equal real roots", "no real roots", "cannot be determined"])


def nature_of_roots_2(rng):
    return _nature(rng, "What is the nature of the roots of {eq} = 0?",
                   ["two distinct real roots", "two equal real roots", "no real roots", "only one root"])


def equal_roots_k(rng):
    m = rng.randint(3, 9)
    return _mc(rng, f"For which positive value of k does x² + kx + {m * m} = 0 have equal roots?",
               n(2 * m), [n(m), n(m * m), n(2 * m * m)],
               f"Equal roots need D = 0: k² − {4 * m * m} = 0, so k = {2 * m} (taking k > 0).", c=m * m, answer=2 * m)


# ---------------------------------------------------------------- Class 10: Arithmetic Progressions
def _terms(a, d, count=3):
    return ", ".join(n(a + i * d) for i in range(count))


def _ap_sum(a, d, k):
    return k * (2 * a + (k - 1) * d) // 2


def ap_identify(rng):
    a, d = rng.randint(1, 9), rng.randint(2, 6)
    b, k, c = rng.randint(1, 3), rng.randint(1, 4), rng.randint(1, 5)
    ap = _terms(a, d, 4)
    wrong = [", ".join(str(b * 2 ** i) for i in range(4)), ", ".join(str((k + i) ** 2) for i in range(4)),
             f"{c}, {c + 1}, {c + 3}, {c + 6}"]
    return _mc(rng, "Which of the following lists is an arithmetic progression?", ap, wrong,
               f"An AP has a constant difference between consecutive terms. {ap} has d = {d}.", a=a, d=d)


def ap_not_identify(rng):
    aps = [_terms(rng.randint(1, 9), rng.randint(2, 5), 4), _terms(rng.randint(10, 20), -rng.randint(2, 4), 4),
           _terms(-rng.randint(1, 6), rng.randint(1, 3), 4)]
    c, s = rng.randint(1, 6), rng.randint(2, 3)
    bad_terms = [c, c + s, c + 2 * s + 1, c + 3 * s + 3]
    bad = ", ".join(map(str, bad_terms))
    diffs = [bad_terms[i + 1] - bad_terms[i] for i in range(3)]
    return _mc(rng, "Which of these lists is NOT an arithmetic progression?", bad, aps,
               f"The differences in {bad} are {diffs[0]}, {diffs[1]}, {diffs[2]}, which are not constant.")


def ap_common_diff(rng):
    a, d = rng.randint(-5, 12), nz(rng, 2, 7)
    t = [a + i * d for i in range(4)]
    return _mc(rng, f"What is the common difference of the AP {', '.join(map(n, t))}, ...?",
               n(d), [n(-d), n(d + 1), n(-(d + 1))],
               f"d = {n(t[1])} − {par(t[0])} = {n(d)} (and {n(t[2])} − {par(t[1])} = {n(d)}).", a=a, answer=d)


def ap_first_and_d(rng):
    a, d = rng.randint(1, 9), rng.randint(2, 8)
    if a == d:
        raise _Retry
    return _mc(rng, f"What are the first term a and common difference d of {_terms(a, d, 4)}, ...?",
               f"a = {a}, d = {d}", [f"a = {d}, d = {a}", f"a = {a}, d = {a}", f"a = {a + d}, d = {d}"],
               f"The first term is {a} and each term is {d} more than the previous one.", a=a, d=d)


def ap_nth_term(rng):
    a, d, k = rng.randint(1, 9), rng.randint(2, 6), rng.randint(8, 20)
    ans = a + (k - 1) * d
    return _mc(rng, f"What is the {ordinal(k)} term of the AP {_terms(a, d)}, ...?",
               n(ans), [n(a + k * d), n(a + (k - 2) * d), n(k * d)],
               f"aₙ = a + (n − 1)d = {a} + {k - 1} × {d} = {ans}.", a=a, d=d, k=k, answer=ans)


def ap_nth_ad(rng):
    a, d, k = rng.randint(5, 20), nz(rng, 2, 5), rng.randint(5, 12)
    ans = a + (k - 1) * d
    return _mc(rng, f"If a = {a} and d = {n(d)}, what is the {ordinal(k)} term?",
               n(ans), [n(a + k * d), n(a + (k - 2) * d), n(a - (k - 1) * d)],
               f"a{str(k).translate(SUB)} = {a} + {k - 1} × {par(d)} = {n(ans)}.", a=a, d=d, k=k, answer=ans)


def ap_which_term(rng):
    a, d, k = rng.randint(1, 9), rng.randint(2, 7), rng.randint(10, 25)
    last = a + (k - 1) * d
    return _mc(rng, f"Which term of the AP {_terms(a, d)}, ... is {last}?",
               ordinal(k), [ordinal(k - 2), ordinal(k - 1), ordinal(k + 1)],
               f"{a} + (n − 1) × {d} = {last} → n − 1 = {k - 1} → n = {k}.", a=a, d=d, value=last, answer=k)


def ap_sum_seq(rng):
    a, d, k = rng.randint(1, 9), rng.randint(1, 5), rng.choice((8, 10, 12, 14, 16, 20))
    s = _ap_sum(a, d, k)
    return _mc(rng, f"What is the sum of the first {k} terms of {_terms(a, d)}, ...?",
               n(s), [n(_ap_sum(a, d, k - 1)), n(_ap_sum(a, d, k + 1)), n(k * (a + (k - 1) * d))],
               f"Sₙ = n/2 [2a + (n − 1)d] = {k // 2} × ({2 * a} + {(k - 1) * d}) = {s}.", a=a, d=d, k=k, answer=s)


def ap_sum_ad(rng):
    a, d, k = rng.randint(2, 9), rng.randint(2, 5), rng.choice((10, 12, 14, 16, 20))
    s = _ap_sum(a, d, k)
    return _mc(rng, f"What is the sum of the first {k} terms of an AP with a = {a} and d = {d}?",
               n(s), [n(_ap_sum(a, d, k - 1)), n(_ap_sum(a, d, k + 1)), n(k * (a + (k - 1) * d))],
               f"S{str(k).translate(SUB)} = {k}/2 × [2 × {a} + {k - 1} × {d}] = {k // 2} × {2 * a + (k - 1) * d} = {s}.",
               a=a, d=d, k=k, answer=s)


def sum_naturals(rng):
    k = rng.randint(10, 30)
    s = k * (k + 1) // 2
    return _mc(rng, f"What is the sum of the first {k} natural numbers?",
               n(s), [n(k * (k - 1) // 2), n(k * k), n(k * (k + 1))],
               f"S{str(k).translate(SUB)} = {k}/2 × (1 + {k}) = {s}.", k=k, answer=s)


def ap_savings_nth(rng):
    a, d, k = rng.randrange(50, 501, 50), rng.randrange(10, 51, 10), rng.randint(5, 12)
    ans = a + (k - 1) * d
    return _mc(rng, f"Asha saves ₹{a} in the first month and ₹{d} more each month than the month before. "
                    f"How much does she save in the {ordinal(k)} month?",
               f"₹{ans}", [f"₹{a + k * d}", f"₹{a + (k - 2) * d}", f"₹{k * d}"],
               f"a{str(k).translate(SUB)} = {a} + {k - 1} × {d} = ₹{ans}.", a=a, d=d, k=k, answer=ans)


def ap_savings_sum(rng):
    a, d, k = rng.randrange(50, 301, 50), rng.randrange(10, 51, 10), rng.choice((4, 6, 8, 10, 12))
    s = _ap_sum(a, d, k)
    return _mc(rng, f"Asha saves ₹{a}, ₹{a + d}, ₹{a + 2 * d}, ... in successive months. "
                    f"What is her total saving in the first {k} months?",
               f"₹{s}", [f"₹{_ap_sum(a, d, k - 1)}", f"₹{_ap_sum(a, d, k + 1)}", f"₹{k * (a + (k - 1) * d)}"],
               f"S{str(k).translate(SUB)} = {k}/2 × [2 × {a} + {k - 1} × {d}] = {k // 2} × {2 * a + (k - 1) * d} = ₹{s}.",
               a=a, d=d, k=k, answer=s)


def ap_ladder(rng):
    k, d = rng.randint(8, 15), rng.randint(1, 3)
    a = (k - 1) * d + rng.randint(10, 25)
    top = a - (k - 1) * d
    return _mc(rng, f"A ladder has {k} rungs. The bottom rung is {a} cm long and each rung above is {d} cm shorter. "
                    "How long is the top rung?",
               f"{top} cm", [f"{a - k * d} cm", f"{a - (k - 2) * d} cm", f"{a - d} cm"],
               f"The lengths form an AP with a = {a} and d = −{d}. a{str(k).translate(SUB)} = {a} + {k - 1} × (−{d}) "
               f"= {top} cm.", a=a, d=-d, k=k, answer=top)


def ap_seats(rng):
    a, d, k = rng.randint(10, 30), rng.randint(1, 4), rng.randint(6, 15)
    ans = a + (k - 1) * d
    return _mc(rng, f"The first row of a hall has {a} seats and each next row has {d} more seats. "
                    f"How many seats are in the {ordinal(k)} row?",
               n(ans), [n(a + k * d), n(a + (k - 2) * d), n((k - 1) * d)],
               f"a{str(k).translate(SUB)} = {a} + {k - 1} × {d} = {ans}.", a=a, d=d, k=k, answer=ans)


# ---------------------------------------------------------------- Class 9: Polynomials
def poly_degree(rng):
    k = rng.randint(3, 6)
    coeffs = [0] * (k + 1)
    coeffs[0] = rng.randint(2, 9)
    coeffs[rng.randint(1, k - 1)] = nz(rng, 1, 9)
    coeffs[k] = nz(rng, 1, 9)
    lead = coeffs[0]
    return _mc(rng, f"What is the degree of {poly(*coeffs)}?", str(k), ["0", str(k - 1), str(lead)],
               f"The degree is the highest power of x, which is {k}.", coeffs=tuple(coeffs), answer=k)


def zero_linear(rng):
    a, z = rng.randint(2, 9), nz(rng, 1, 9)
    eq = poly(a, -a * z)
    return _mc(rng, f"What is the zero of p(x) = {eq}?", n(z), [n(-z), n(a * z), n(a)],
               f"{eq} = 0 gives x = {n(z)}.", coeffs=(a, -a * z), answer=z)


def zero_linear_frac(rng):
    a, b = rng.randint(2, 9), nz(rng, 1, 9)
    if b % a == 0:
        raise _Retry
    z = Fraction(-b, a)
    return _mc(rng, f"What is the zero of p(x) = {poly(a, b)}?", n(z), [n(-z), n(1 / z), n(-1 / z)],
               f"{poly(a, b)} = 0 gives x = {n(z)}.", coeffs=(a, b), answer=z)


def evaluate_poly(rng):
    b, c, t = nz(rng, 1, 6), nz(rng, 1, 9), nz(rng, 1, 4)
    val = t * t + b * t + c
    return _mc(rng, f"If p(x) = {poly(1, b, c)}, what is p({n(t)})?",
               n(val), [n(t * t - b * t + c), n(c), n(t * t + c)],
               f"p({n(t)}) = {t * t} {pm(b * t)} {pm(c)} = {n(val)}.", coeffs=(1, b, c), x=t, answer=val)


def factor_check(rng):
    if rng.random() < 0.5:
        a = nz(rng, 1, 3)
        coeffs, roots = (1, 0, 0, -a ** 3), {a}                  # like x³ + 1: its only real zero is a
    else:
        a, s = nz(rng, 1, 6), nz(rng, 1, 6)
        coeffs, roots = (1, -(a + s), a * s), {a, s}             # like x² − 5x + 6
    pool = sorted({v for v in range(-6, 7) if v and v not in roots})
    wrong = [w for w in dict.fromkeys((-a, 2 * a, -2 * a, a + 1, a - 1)) if w in pool]
    if len(wrong) < 3:
        raise _Retry
    wrong = rng.sample(wrong, 3)
    deg = len(coeffs) - 1
    parts = [c * a ** (deg - i) for i, c in enumerate(coeffs) if c]
    working = n(parts[0]) + "".join(f" {pm(v)}" for v in parts[1:])
    return _mc(rng, f"Which of these is a factor of {poly(*coeffs)}?",
               fac(a), [fac(w) for w in wrong],
               f"p({n(a)}) = {working} = 0, so by the factor theorem ({fac(a)}) is a factor of {poly(*coeffs)}.",
               coeffs=coeffs, answer=a, not_factors=wrong)


def factorise_quadratic(rng):
    r, s = nz(rng, 1, 7), nz(rng, 1, 7)
    if r == s or r == -s:
        raise _Retry
    coeffs = (1, -(r + s), r * s)                                  # (x − r)(x − s)

    def prod(p, q):
        p, q = sorted((p, q), key=lambda v: (abs(v), v))     # (x + 2)(x + 3), (x − 2)(x + 5)
        return f"({fac(p)})({fac(q)})"

    candidates = [(-r, -s), (r, -s), (1, r * s)]
    wrong = [prod(p, q) for p, q in candidates if (p + q, p * q) != (r + s, r * s)]
    if len(wrong) < 3:
        raise _Retry
    return _mc(rng, f"{poly(*coeffs)} factorises as:", prod(r, s), wrong,
               f"Find two numbers with product {n(r * s)} and sum {n(-(r + s))}: {n(-r)} and {n(-s)}. "
               f"So {poly(*coeffs)} = {prod(r, s)}.", coeffs=coeffs, roots=(r, s))


def factor_theorem(rng):
    a = nz(rng, 1, 5)
    opts = [f"p({n(a)}) = 0", f"p({n(-a)}) = 0", f"p(0) = {n(a)}", f"p({n(a)}) = {n(a)}"]
    return _mc(rng, f"({fac(a)}) is a factor of p(x) exactly when:", opts[0], opts[1:],
               "Factor theorem: (x − a) is a factor of p(x) if and only if p(a) = 0.", a=a)


def coef_x2(rng):
    c3, c2, c1 = rng.randint(2, 9), nz(rng, 1, 9), nz(rng, 1, 9)
    return _mc(rng, f"What is the coefficient of x² in {poly(c3, c2, c1, 0)}?",
               n(c2), [n(c3), n(c1), n(-c2)],
               f"The term with x² is {poly(c2, 0, 0)}, so its coefficient is {n(c2)}.", answer=c2)


def zeros_factored(rng):
    r, s = nz(rng, 1, 7), nz(rng, 1, 7)
    if r == s or r == -s:
        raise _Retry
    return _mc(rng, f"What are the zeroes of p(x) = ({fac(r)})({fac(s)})?",
               _pair(r, s), [_pair(-r, -s), _pair(-r, s), _pair(r, -s)],
               f"Each factor is zero at x = {n(r)} and x = {n(s)}.", roots=(r, s))


def factor_k(rng):
    r, s = nz(rng, 1, 5), nz(rng, 1, 6)
    k, c = r + s, r * s
    if k == 0:
        raise _Retry
    return _mc(rng, f"For which k is ({fac(-r)}) a factor of x² + kx {pm(c)}?",
               n(k), [n(-k), n(r), n(c)],
               f"p({n(-r)}) = {r * r} {pm(-r, 'k')} {pm(c)} = 0 gives k = {n(k)}.", r=r, c=c, answer=k)


def diff_squares_product(rng):
    base, b = rng.choice((20, 30, 40, 50, 100)), rng.randint(1, 9)
    ans = base * base - b * b
    return _mc(rng, f"Using (a + b)(a − b) = a² − b², what is {base + b} × {base - b}?",
               n(ans), [n(base * base + b * b), n(base * base - b), n(base * base - 2 * b * b)],
               f"{base + b} × {base - b} = ({base} + {b})({base} − {b}) = {base * base} − {b * b} = {ans}.",
               x=base + b, y=base - b, answer=ans)


def factorise_diff_squares(rng):
    m = rng.randint(2, 9)
    return _mc(rng, f"x² − {m * m} factorises as:",
               f"(x − {m})(x + {m})", [f"(x − {m})²", f"(x + {m})²", f"(x − {m * m})(x + 1)"],
               f"x² − {m * m} = x² − {m}² = (x − {m})(x + {m}).", m=m)


GENERATORS = {f.__name__: f for f in (
    coef_of_x, roots_monic, roots_nonmonic, root_check, rect_area_equation, consecutive_product, roots_surd, discriminant_value, nature_of_roots, nature_of_roots_2, equal_roots_k,
    ap_identify, ap_not_identify, ap_common_diff, ap_first_and_d, ap_nth_term, ap_nth_ad, ap_which_term, ap_sum_seq,
    ap_sum_ad, sum_naturals, ap_savings_nth, ap_savings_sum, ap_ladder, ap_seats,
    poly_degree, zero_linear, zero_linear_frac, evaluate_poly, factor_check, factorise_quadratic, factor_theorem, coef_x2, zeros_factored,
    factor_k, diff_squares_product, factorise_diff_squares,
)}


def generate(key: str, rng: random.Random) -> dict:
    """A new version of the question: {stem, options, correct_index, explanation, params}."""
    gen = GENERATORS[key]
    for _ in range(200):
        try:
            return gen(rng)
        except _Retry:
            continue
    raise RuntimeError(f"variant generator {key} kept clashing")  # pragma: no cover


# The approved seed questions that have a generator, by their exact text (see scripts/seed_demo.py).
SEED_VARIANTS = {
    # Quadratic Equations
    "In the equation 5x² − 3x + 7 = 0, what is the coefficient of x?": "coef_of_x",
    "What are the roots of x² − 5x + 6 = 0?": "roots_monic",
    "What are the roots of x² + x − 12 = 0?": "roots_monic",
    "The length of a rectangular plot is 3 m more than its breadth x m, and its area is 40 m². "
    "Which equation does x satisfy?": "rect_area_equation",
    "The product of two consecutive positive integers is 132. If the smaller one is x, which equation is true?":
        "consecutive_product",
    "What are the roots of x² − 2x − 1 = 0?": "roots_surd",
    "What is the discriminant of 2x² − 4x + 3 = 0?": "discriminant_value",
    "The equation x² − 6x + 9 = 0 has:": "nature_of_roots",
    "Which value is a root of x² − 3x + 2 = 0?": "root_check",
    "What are the roots of x² − 7x + 12 = 0?": "roots_monic",
    "What are the roots of 2x² + x − 6 = 0?": "roots_nonmonic",
    "What are the roots of x² + 4x + 1 = 0?": "roots_surd",
    "What is the nature of the roots of 2x² + 3x − 5 = 0?": "nature_of_roots_2",
    "For which positive value of k does x² + kx + 9 = 0 have equal roots?": "equal_roots_k",
    # Arithmetic Progressions
    "Which of the following lists is an arithmetic progression?": "ap_identify",
    "What is the common difference of the AP 7, 3, −1, −5, ...?": "ap_common_diff",
    "What is the 10th term of the AP 2, 5, 8, ...?": "ap_nth_term",
    "Which term of the AP 3, 8, 13, ... is 78?": "ap_which_term",
    "What is the sum of the first 10 terms of 1, 3, 5, ...?": "ap_sum_seq",
    "What is the sum of the first 20 terms of an AP with a = 5 and d = 2?": "ap_sum_ad",
    "Asha saves ₹100 in the first month and ₹20 more each month than the month before. "
    "How much does she save in the 6th month?": "ap_savings_nth",
    "Using the same savings pattern (₹100, ₹120, ₹140, ...), what is her total saving in the first 6 months?":
        "ap_savings_sum",
    "Which of these lists is NOT an arithmetic progression?": "ap_not_identify",
    "What are the first term a and common difference d of 4, 9, 14, 19, ...?": "ap_first_and_d",
    "What is the 15th term of the AP 5, 8, 11, ...?": "ap_nth_term",
    "If a = 7 and d = −2, what is the 6th term?": "ap_nth_ad",
    "What is the sum of the first 15 natural numbers?": "sum_naturals",
    "What is the sum of the first 10 terms of an AP with a = 2 and d = 3?": "ap_sum_ad",
    "A ladder has 10 rungs. The bottom rung is 45 cm long and each rung above is 2 cm shorter. "
    "How long is the top rung?": "ap_ladder",
    "The first row of a hall has 20 seats and each next row has 2 more seats. How many seats are in the 10th row?":
        "ap_seats",
    # Polynomials (Class 9)
    "What is the degree of 5x³ − 4x² + 7?": "poly_degree",
    "What is the zero of p(x) = 2x − 6?": "zero_linear",
    "If p(x) = x² − 3x + 5, what is p(2)?": "evaluate_poly",
    "Which of these is a factor of x³ + 1?": "factor_check",
    "(x − 2) is a factor of p(x) exactly when:": "factor_theorem",
    "What is the coefficient of x² in 3x³ − 2x² + x?": "coef_x2",
    "What are the zeroes of p(x) = (x − 1)(x + 4)?": "zeros_factored",
    "What is the zero of p(x) = 3x + 2?": "zero_linear_frac",
    "x² + 5x + 6 factorises as:": "factorise_quadratic",
    "For which k is (x + 2) a factor of x² + kx + 6?": "factor_k",
    "Using (a + b)(a − b) = a² − b², what is 103 × 97?": "diff_squares_product",
    "x² − 16 factorises as:": "factorise_diff_squares",
}
