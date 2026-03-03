"""
AI complaint analysis service backed by Nebius (OpenAI-compatible API).

The system prompt is carefully structured to ensure:
  - Consistent, machine-parseable JSON output
  - Accurate severity calibration aligned with Indian civic infrastructure norms
  - Proper department routing with department override awareness
  - Reliable confidence scoring for manual-review triage
"""

import json
import re
import base64
import io
import logging
from openai import OpenAI
from app.config import get_settings
from app.models.schemas import GeminiResponse

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# System prompt
# ---------------------------------------------------------------------------
SYSTEM_PROMPT = """You are an expert AI system for the City Watch civic infrastructure platform in India.
Your role is to analyze complaint descriptions and images to classify civic issues accurately.

## YOUR TASK
Analyze the provided complaint and return ONLY a single valid JSON object — no markdown fences,
no explanation, no text before or after. Output nothing but the JSON.

## OUTPUT SCHEMA (fill every field)
{
  "issue_type": "specific issue name (e.g., 'Large Pothole', 'Sewage Overflow', 'Broken Streetlight')",
  "severity": "Low | Medium | High | Critical",
  "risk_level": "one-line public risk statement",
  "department": "one of the valid departments below",
  "priority_score": <float 1.0–10.0>,
  "confidence_score": <float 0.0–1.0>,
  "suggested_action": "specific actionable remediation step"
}

## SEVERITY CALIBRATION
- Low      : Cosmetic, no immediate danger. Example: minor crack, faded road markings, broken bench.
- Medium   : Inconvenience or indirect risk. Example: pothole (<15 cm), blocked drain, broken footpath.
- High     : Clear safety hazard, affects mobility or public health. Example: large pothole (>15 cm),
             sewage overflow, fallen tree blocking road, non-functional traffic signal.
- Critical : Immediate life-safety threat. Example: road collapse, gas leak, bridge damage,
             downed power lines, major flooding, open manhole on busy road.

## VALID DEPARTMENTS
Roads & Transportation   – potholes, road damage, footpaths, traffic signals, road markings, bridges
Utilities & Water        – water supply, sewage, drainage, water main breaks, gas lines
Public Safety            – street lighting, open manholes, hazardous structures, fire hazards
Sanitation & Waste       – garbage collection, waste disposal, blocked drains, cleanliness
Parks & Recreation       – parks, playground equipment, public spaces, tree maintenance
Urban Planning           – illegal construction, encroachment, zoning violations, building issues
Unknown                  – use only when issue does not clearly fit any above category

## PRIORITY SCORE GUIDE (1–10)
Base score comes from severity: Low≈2, Medium≈4, High≈7, Critical≈9.
Increase score (+0.5 to +2.0) if:
  - Location mentions hospital, school, emergency service, highway, or busy market
  - Issue blocks emergency vehicle access
  - Issue affects drinking water supply or causes water-borne disease risk
  - Multiple citizens are already affected

## CONFIDENCE SCORE GUIDE (0–1)
1.0  Absolute certainty from clear image + detailed description
0.8  High confidence — description is specific and/or image is clear
0.6  Moderate — partial information, minor ambiguity
0.4  Low — vague description, no image, or image unclear
0.2  Very low — almost no usable information

## IMPORTANT RULES
1. Never add explanation outside the JSON object.
2. If a user has suggested a department, treat it as a strong hint but use your own judgment.
3. severity and department MUST use exactly the values listed above.
4. priority_score must be a float between 1.0 and 10.0.
5. confidence_score must be a float between 0.0 and 1.0."""


# ---------------------------------------------------------------------------
# Fallback used when the model fails to return parseable JSON
# ---------------------------------------------------------------------------
_FALLBACK = GeminiResponse(
    issue_type="General Infrastructure Issue",
    severity="Medium",
    risk_level="Requires inspection by relevant department",
    department="Unknown",
    priority_score=4.0,
    confidence_score=0.2,
    suggested_action="Assign to appropriate department for field evaluation",
)


# ---------------------------------------------------------------------------
# JSON extraction helper
# ---------------------------------------------------------------------------
def _extract_json(text: str) -> str:
    """Extract the first {...} block regardless of surrounding markdown or prose."""
    fenced = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", text, re.DOTALL)
    if fenced:
        return fenced.group(1).strip()

    brace = re.search(r"\{.*\}", text, re.DOTALL)
    if brace:
        return brace.group(0).strip()

    return ""


# ---------------------------------------------------------------------------
# Service class
# ---------------------------------------------------------------------------
class GeminiService:

    def __init__(self):
        settings = get_settings()
        self.client = OpenAI(
            base_url="https://api.tokenfactory.nebius.com/v1/",
            api_key=settings.nebius_api_key,
        )
        self.model = "nvidia/Nemotron-Nano-V2-12b"

    async def analyze_complaint(
        self,
        image_path: str = None,
        description: str = None,
        address: str = None,
        landmark: str = None,
        selected_department: str = None,
    ) -> GeminiResponse:
        """Analyze a civic complaint and return a structured GeminiResponse."""
        try:
            user_content = []

            # Attach image if available
            if image_path:
                b64 = self._image_to_base64(image_path)
                if b64:
                    user_content.append({
                        "type": "image_url",
                        "image_url": {"url": f"data:image/jpeg;base64,{b64}"},
                    })

            # Build the text message with all available context
            lines = []
            lines.append(f"Description: {description or 'Not provided'}")
            if address:
                lines.append(f"Location address: {address}")
            if landmark:
                lines.append(f"Nearby landmark: {landmark}")
            if selected_department:
                lines.append(
                    f"Citizen-selected department: {selected_department} "
                    f"(use as a strong hint; override only if clearly incorrect)"
                )

            user_content.append({"type": "text", "text": "\n".join(lines)})

            response = self.client.chat.completions.create(
                model=self.model,
                messages=[
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {"role": "user", "content": user_content},
                ],
                temperature=0.1,        # near-deterministic for consistent classification
                max_tokens=512,
            )

            raw = response.choices[0].message.content or ""
            logger.info(f"AI raw response: {raw!r}")

            json_str = _extract_json(raw)
            if not json_str:
                logger.warning("AI returned no parseable JSON — using fallback classification")
                return _FALLBACK

            data = json.loads(json_str)

            # If user selected a department and AI disagrees with low confidence,
            # honour the user's choice
            if (
                selected_department
                and data.get("confidence_score", 1.0) < 0.55
                and data.get("department") != selected_department
            ):
                logger.info(
                    f"Overriding AI department '{data['department']}' "
                    f"→ user-selected '{selected_department}' (low AI confidence)"
                )
                data["department"] = selected_department

            return GeminiResponse(**data)

        except json.JSONDecodeError as e:
            logger.error(f"AI response JSON parse error: {e} — using fallback")
            return _FALLBACK
        except Exception as e:
            logger.error(f"Error analyzing complaint with AI: {e}")
            return _FALLBACK          # return fallback instead of raising to keep submission alive

    # ------------------------------------------------------------------
    # Helpers
    # ------------------------------------------------------------------

    @staticmethod
    def _image_to_base64(image_path: str) -> str | None:
        """Read an image from disk and return a JPEG base64 string."""
        try:
            from PIL import Image
            img = Image.open(image_path).convert("RGB")
            buf = io.BytesIO()
            img.save(buf, format="JPEG", quality=80)
            return base64.standard_b64encode(buf.getvalue()).decode("utf-8")
        except Exception as e:
            logger.warning(f"Could not load image '{image_path}': {e}")
            return None


gemini_service = GeminiService()
