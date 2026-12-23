"""LLM + embedding layer.

With GEMINI_API_KEY / GEMINI_API_KEYS set, uses the Gemini REST API, failing over between keys and then
between chat models (GEMINI_CHAT_MODEL may list several, comma-separated). Without a key, embeddings fall back to a
local hashed bag-of-words model so retrieval still works offline (and in tests); text
generation is simply unavailable (callers handle LLMUnavailable).
"""
import hashlib
import math
import re
import threading
import time

import httpx

from app.core.config import settings

DIM = 768
API = "https://generativelanguage.googleapis.com/v1beta"

STOPWORDS = set(
    "a an the of to in on at is are was were be been being and or for with by from as that this these those it its "
    "what which who whom how why when where do does did can could should would will shall may might must not no "
    "i you he she we they me my your our their about into than then so if but also any each find give tell explain "
    "mean means meaning define please".split()
)


class LLMUnavailable(Exception):
    """Raised when a feature needs Gemini but it is not configured or every key is failing."""


# ---------------------------------------------------------------- key pool with failover
RATE_LIMIT_COOLDOWN = 60      # seconds a key rests after 429 / 5xx / network error
INVALID_KEY_COOLDOWN = 3600   # seconds a rejected (401/403/invalid) key rests
MAX_COOLDOWN = 600            # cap when the API sends Retry-After

_lock = threading.Lock()
# Quotas are per model (and per Google project), so a key resting for one model may still work for another.
# Cooldowns are therefore tracked per (scope, key); the scope is the model name.
_cooldown_until: dict[tuple[str, str], float] = {}   # (scope, key) -> monotonic time it may be tried again
_cooldown_reason: dict[tuple[str, str], str] = {}


def _keys() -> list[str]:
    return settings.gemini_key_list


def _ordered_keys(scope: str = "") -> list[str]:
    """Keys that are ready first (in configured order), then the ones still resting (soonest first)."""
    now = time.monotonic()
    with _lock:
        ready = [k for k in _keys() if _cooldown_until.get((scope, k), 0) <= now]
        resting = sorted((k for k in _keys() if k not in ready), key=lambda k: _cooldown_until[(scope, k)])
    return ready + resting


def _rest(key: str, seconds: float, reason: str, scope: str = "") -> None:
    with _lock:
        _cooldown_until[(scope, key)] = time.monotonic() + seconds
        _cooldown_reason[(scope, key)] = reason


def _recover(key: str, scope: str = "") -> None:
    with _lock:
        _cooldown_until.pop((scope, key), None)
        _cooldown_reason.pop((scope, key), None)


def reset_keys() -> None:
    with _lock:
        _cooldown_until.clear()
        _cooldown_reason.clear()


def key_status() -> list[dict]:
    """Safe-to-show state of each key. Never includes the key itself.

    A key is "resting" when it is resting for every chat model; "limited" when only some models are resting."""
    now = time.monotonic()
    models = settings.gemini_chat_model_list
    out = []
    with _lock:
        for i, k in enumerate(_keys(), 1):
            waits = {m: _cooldown_until.get((m, k), 0) - now for m in models}
            resting = {m: w for m, w in waits.items() if w > 0}
            state = "ready" if not resting else ("resting" if len(resting) == len(models) else "limited")
            reason = "; ".join(f"{m}: {_cooldown_reason.get((m, k), '')}" for m in resting)
            out.append({"key": f"Key {i}", "state": state, "reason": reason,
                        "retry_in_seconds": max(0, round(min(resting.values()))) if state == "resting" else 0})
    return out


# One client for the whole process, so the connection to Google is reused (no new TLS handshake per call).
_http = httpx.Client(timeout=httpx.Timeout(45, connect=5))


def _client() -> httpx.Client:
    return _http


def _retry_after(resp: httpx.Response) -> float:
    try:
        return min(float(resp.headers.get("retry-after", "")), MAX_COOLDOWN)
    except ValueError:
        pass
    # Gemini puts the wait in the body; a used-up daily quota can mean hours, so rest up to an hour.
    m = re.search(r'"retryDelay":\s*"(\d+(?:\.\d+)?)s"', resp.text)
    if m:
        return min(float(m.group(1)), INVALID_KEY_COOLDOWN)
    return RATE_LIMIT_COOLDOWN


def _is_bad_key(resp: httpx.Response) -> bool:
    if resp.status_code in (401, 403):
        return True
    return resp.status_code == 400 and ("API_KEY_INVALID" in resp.text or "API key not valid" in resp.text
                                         or "API key expired" in resp.text)


def _post(path: str, body: dict, scope: str = "", timeout: float | None = None) -> httpx.Response:
    """POST to Gemini, trying each ready key in turn. Returns the first good response.

    * 429 / 5xx / timeouts / network errors -> that key rests briefly, try the next key.
    * invalid / rejected key (400-invalid, 401, 403)  -> that key rests for an hour, try the next key.
    * 404 (this model is not available to this key's project) -> that key rests for an hour for this model.
    * any other 4xx (a bad request) would fail on every key, so it is raised immediately.
    * resting keys are skipped while any key is ready; if all are resting, only the one that recovers
      soonest gets a last try (so a model that is down costs one call, not one call per key).
    * all keys failing -> LLMUnavailable (callers fall back to offline mode).
    """
    if not _keys():
        raise LLMUnavailable("AI features need a GEMINI_API_KEY on the server.")
    now = time.monotonic()
    keys = _ordered_keys(scope)
    with _lock:
        ready = [k for k in keys if _cooldown_until.get((scope, k), 0) <= now]
    keys = ready or keys[:1]
    failures: list[str] = []
    client = _client()
    extra = {"timeout": httpx.Timeout(timeout, connect=5)} if timeout else {}
    for key in keys:
        try:
            r = client.post(f"{API}/{path}", headers={"x-goog-api-key": key, "Content-Type": "application/json"},
                            json=body, **extra)
        except httpx.HTTPError:
            _rest(key, RATE_LIMIT_COOLDOWN, "network error", scope)
            failures.append("network error")
            continue
        if r.status_code < 400:
            _recover(key, scope)
            return r
        if r.status_code == 429:
            _rest(key, _retry_after(r), "rate limited", scope)
            failures.append("rate limited")
        elif r.status_code >= 500:
            _rest(key, RATE_LIMIT_COOLDOWN, f"server error {r.status_code}", scope)
            failures.append(f"server error {r.status_code}")
        elif _is_bad_key(r):
            _rest(key, INVALID_KEY_COOLDOWN, "key rejected", scope)
            failures.append("key rejected")
        elif r.status_code == 404:
            _rest(key, INVALID_KEY_COOLDOWN, "model not available", scope)
            failures.append("model not available")
        else:
            r.raise_for_status()   # a genuine bad request: switching keys will not help
    raise LLMUnavailable(f"The AI service is busy right now ({len(keys)} key(s) tried: {', '.join(failures)}).")


def gemini_enabled() -> bool:
    return bool(_keys())


def embed_tag() -> str:
    """Identifies the embedding space. Chunks are only compared within the same space."""
    return f"gemini:{settings.gemini_embed_model}" if gemini_enabled() else "local-hash-v1"


def _tokens(text: str) -> list[str]:
    words = [w for w in re.findall(r"[a-z0-9]+", text.lower()) if w not in STOPWORDS]
    return words + [f"{a}_{b}" for a, b in zip(words, words[1:])]  # add bigrams


def _local_embed(text: str) -> list[float]:
    vec = [0.0] * DIM
    for tok in _tokens(text):
        h = int(hashlib.md5(tok.encode()).hexdigest(), 16)
        vec[h % DIM] += 1.0
    norm = math.sqrt(sum(v * v for v in vec)) or 1.0
    return [v / norm for v in vec]


def _normalise(v: list[float]) -> list[float]:
    n = math.sqrt(sum(x * x for x in v)) or 1.0
    return [x / n for x in v]


def embed(texts: list[str], document: bool = True) -> list[list[float]]:
    if not gemini_enabled():
        return [_local_embed(t) for t in texts]
    out = []
    for t in texts:
        r = _post(f"models/{settings.gemini_embed_model}:embedContent", scope=settings.gemini_embed_model, timeout=10, body={
            "content": {"parts": [{"text": t}]},
            "taskType": "RETRIEVAL_DOCUMENT" if document else "RETRIEVAL_QUERY",
            "outputDimensionality": DIM,
        })
        out.append(_normalise(r.json()["embedding"]["values"]))
    return out


def cosine(a: list[float], b: list[float]) -> float:
    return sum(x * y for x, y in zip(a, b))  # vectors are unit length


def generate(system: str, prompt: str, json_mode: bool = False, timeout: float | None = None) -> str:
    """timeout: seconds to wait for one model+key before moving on (default 45)."""
    if not gemini_enabled():
        raise LLMUnavailable("AI features need a GEMINI_API_KEY on the server.")
    body = {
        "systemInstruction": {"parts": [{"text": system}]},
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.3},
    }
    if json_mode:
        body["generationConfig"]["responseMimeType"] = "application/json"
    # Try each configured chat model in turn (each with every ready key): free-tier quotas are per model.
    last: LLMUnavailable | None = None
    for model in settings.gemini_chat_model_list:
        try:
            r = _post(f"models/{model}:generateContent", body, scope=model, timeout=timeout)
        except LLMUnavailable as e:
            last = e
            continue
        try:
            return r.json()["candidates"][0]["content"]["parts"][0]["text"]
        except (KeyError, IndexError):
            last = LLMUnavailable("The AI service returned an empty response.")
    raise last or LLMUnavailable("No Gemini chat model is configured.")
