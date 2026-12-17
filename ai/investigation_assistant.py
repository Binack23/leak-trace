from __future__ import annotations

import json
import os
import urllib.error
import urllib.request


def answer(question: str, investigation: dict) -> dict:
    """Explain supplied facts. Optional OpenAI-compatible endpoint; safe local fallback."""
    key = os.getenv("OPENAI_API_KEY")
    if key:
        model = os.getenv("LEAKTRACE_LLM_MODEL", "gpt-4o-mini")
        payload = {"model": model, "temperature": 0.1,
                   "messages": [{"role": "system", "content": "You are a forensic investigation aide. Use only supplied investigation JSON; never invent facts or scores. Describe centres only as candidate sources, never accuse anyone, and state uncertainty."},
                                {"role": "user", "content": "Investigation JSON:\n" + json.dumps(investigation, ensure_ascii=False) + "\nQuestion: " + question}]}
        req = urllib.request.Request(os.getenv("OPENAI_BASE_URL", "https://api.openai.com/v1") + "/chat/completions",
                                     data=json.dumps(payload).encode(), headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=20) as res:
                body = json.loads(res.read())
            msg = body["choices"][0]["message"]["content"]
            if isinstance(msg, str) and msg.strip():
                return {"answer": msg.strip(), "provider": "configured LLM"}
        except (OSError, ValueError, KeyError, IndexError, urllib.error.URLError):
            pass
    result = investigation.get("result", investigation)
    ranking = result.get("ranking") or []
    if result.get("accept") and result.get("best_centre"):
        summary = f"The strongest statistical candidate is {result['best_centre']}"
        if result.get("confidence") is not None:
            summary += f" (reported confidence {100 * float(result['confidence']):.2f}%)"
        summary += ". This is an investigative lead and requires independent verification; it does not establish who leaked the paper."
    else:
        summary = "The decoder did not accept a candidate source for this image. Do not infer a centre from this result."
    if ranking:
        summary += " Ranked correlation scores: " + "; ".join(f"{c}: {float(s):.4f}" for c, s in ranking[:3]) + "."
    quality = investigation.get("image_quality")
    if quality:
        summary += " Image quality: " + str(quality.get("overall_quality")) + "/100. Detected issues: " + (", ".join(quality.get("issues") or []) or "none reported") + "."
    return {"answer": summary + " For stronger conclusions, preserve the original image and verify acquisition details and source records manually.",
            "provider": "local fallback", "llm_unavailable": True}
