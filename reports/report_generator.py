from __future__ import annotations

from datetime import datetime, timezone
from io import BytesIO
import base64

from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import Image, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle


def generate(data: dict, image_bytes: bytes | None = None) -> bytes:
    out = BytesIO()
    doc = SimpleDocTemplate(out, pagesize=letter, rightMargin=48, leftMargin=48, topMargin=42, bottomMargin=42)
    styles = getSampleStyleSheet(); story = [Paragraph("LeakTrace | Forensic Investigation Record", styles["Title"]),
        Paragraph("INVESTIGATIVE LEAD — NOT PROOF. A candidate match does not establish who leaked a paper.", styles["Italic"]), Spacer(1, 12)]
    story.append(Paragraph(f"Investigation ID: {data.get('investigation_id', 'Not supplied')}<br/>Uploaded: {data.get('uploaded_at', 'Not supplied')}<br/>Report generated: {datetime.now(timezone.utc).isoformat()}", styles["BodyText"]))
    if image_bytes:
        try:
            img = Image(BytesIO(image_bytes), width=4.1*inch, height=3.2*inch, kind="proportional")
            story.extend([Spacer(1, 10), Paragraph("Original uploaded image", styles["Heading2"]), img])
        except Exception:
            story.append(Paragraph("Original image could not be embedded; see preserved evidence file.", styles["BodyText"]))
    overlay = data.get("overlay")
    if isinstance(overlay, str) and "," in overlay:
        try:
            overlay_bytes = base64.b64decode(overlay.split(",", 1)[1], validate=True)
            story.extend([Spacer(1, 8), Paragraph("Recovered fingerprint visualization", styles["Heading2"]),
                          Image(BytesIO(overlay_bytes), width=4.1*inch, height=3.2*inch, kind="proportional")])
        except Exception:
            pass
    quality = data.get("image_quality", {})
    story.extend([Spacer(1, 10), Paragraph("Image quality assessment", styles["Heading2"]),
                  Paragraph(f"Quality: {quality.get('overall_quality', 'Not available')}/100; measurements: {quality.get('measurements', {})}; issues: {quality.get('issues', [])}", styles["BodyText"]),
                  Paragraph("Preprocessing", styles["Heading2"]), Paragraph(", ".join(data.get("preprocessing_operations", [])) or "No operations recorded", styles["BodyText"])])
    result = data.get("result", {})
    story.extend([Paragraph("Fingerprint validation", styles["Heading2"]), Paragraph(f"Accepted: {result.get('accept', 'Not available')}; reason: {result.get('reason', 'Not supplied')}", styles["BodyText"])])
    rows = [["Rank", "Candidate centre", "Correlation score"]]
    rows += [[str(i+1), str(item[0]), f"{float(item[1]):.6f}"] for i, item in enumerate((result.get("ranking") or [])[:10])]
    table = Table(rows, repeatRows=1, colWidths=[.55*inch, 3.2*inch, 1.5*inch])
    table.setStyle(TableStyle([("BACKGROUND", (0,0), (-1,0), colors.HexColor("#e8eef7")), ("GRID", (0,0), (-1,-1), .4, colors.lightgrey), ("PADDING", (0,0), (-1,-1), 6)]))
    story.extend([Spacer(1, 8), table, Paragraph("Scores and confidence", styles["Heading2"]), Paragraph(f"Confidence: {result.get('confidence', 'Not supplied')}; family-wise p: {result.get('p_best', 'Not supplied')}; best z: {result.get('z_best', 'Not supplied')}; runner-up margin: {result.get('margin_z', 'Not supplied')}", styles["BodyText"]),
                  Paragraph("AI explanation", styles["Heading2"]), Paragraph(data.get("explanation", "No AI explanation recorded."), styles["BodyText"]),
                  Paragraph("Limitations and manual verification", styles["Heading2"]), Paragraph("Image quality and capture conditions can affect measurements. A match is a candidate source only. Preserve the original evidence, verify chain of custody and case records, and obtain independent forensic review before drawing conclusions.", styles["BodyText"])])
    doc.build(story)
    return out.getvalue()
