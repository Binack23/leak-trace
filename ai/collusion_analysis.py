"""Conservative preliminary flagging; current decoder does not expose local traces."""


def analyse(result: dict) -> dict:
    ranking = result.get("ranking") or []
    candidates = result.get("candidate_centres") or []
    if len(candidates) > 1:
        return {"status": "inconclusive", "suspicious": True,
                "finding": "Multiple candidate centres are statistically significant. This may reflect ambiguous evidence; it is not evidence of collusion or tampering.",
                "candidates": candidates, "method": "Existing decoder aggregate ranking; local recovered fingerprint regions are unavailable."}
    if len(ranking) > 1:
        gap = float(ranking[0][1]) - float(ranking[1][1])
        return {"status": "preliminary", "suspicious": False,
                "finding": "No mixed-source pattern can be assessed from aggregate scores. A single leading candidate does not rule out manipulation.",
                "top_score_margin": round(gap, 6), "method": "Local fingerprint traces are not currently exposed by the decoder."}
    return {"status": "inconclusive", "suspicious": False,
            "finding": "Insufficient candidate data to assess possible mixing or tampering.",
            "method": "Local fingerprint traces are not currently exposed by the decoder."}
