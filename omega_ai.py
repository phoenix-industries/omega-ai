import os
import json
from typing import Any, Dict, Optional

from google import genai
from google.genai import types


# Set GEMINI_API_KEY as an environment variable before running this module.
# You can override the model with OMEGA_GEMINI_MODEL if needed.
MODEL_NAME = os.getenv("OMEGA_GEMINI_MODEL", "gemini-3.5-flash-lite")

SKILLS = [
    "Memory",
    "Problem Solving",
    "Visual Skills",
    "Attention",
    "Reasoning",
    "Reaction Speed",
]

TRAINING_DAYS = ["Monday", "Wednesday", "Friday"]

SYSTEM_INSTRUCTIONS = """
You are OMEGA, an assistant that analyzes cognitive assessment results.

The assessment contains scores for six skills:
Memory, Problem Solving, Visual Skills, Attention, Reasoning, and Reaction Speed.

Return ONLY valid JSON with this exact structure:
{
  "overall_summary": "A short, balanced summary in English.",
  "skill_analysis": [
    {
      "skill": "Memory",
      "interpretation": "One or two short sentences explaining the score."
    }
  ],
  "tips": [
    "A short, practical everyday tip."
  ],
  "disclaimer": "This assessment is for educational purposes only and is not a medical diagnosis."
}

Rules:
- Analyze only the scores and metrics supplied in the input.
- Do not invent scores, measurements, diagnoses, causes, or abilities.
- Include all six skills exactly once in skill_analysis.
- Keep the language clear, supportive, concise, and non-diagnostic.
- Give no more than two practical everyday tips.
- Do not create a weekly training plan or compare with a previous assessment.
- Return JSON only, with no Markdown fences or extra text.
"""


def _validate_one_assessment(data: Dict[str, Any], label: str = "assessment") -> None:
    if not isinstance(data, dict):
        raise ValueError(f"{label} must be a JSON object.")

    scores = data.get("skills")
    if not isinstance(scores, dict):
        raise ValueError(f'{label} must contain a "skills" object.')

    for skill in SKILLS:
        if skill not in scores:
            raise ValueError(f'Missing score for "{skill}" in {label}.')
        score = scores[skill]
        if isinstance(score, bool) or not isinstance(score, (int, float)):
            raise ValueError(f'The score for "{skill}" must be a number.')
        if not 0 <= score <= 100:
            raise ValueError(f'The score for "{skill}" must be between 0 and 100.')

    reaction_metrics = data.get("reaction_metrics", {})
    if reaction_metrics is not None:
        if not isinstance(reaction_metrics, dict):
            raise ValueError('"reaction_metrics" must be an object.')
        for metric in ("reaction_time_ms", "missed_targets", "incorrect_clicks"):
            if metric in reaction_metrics:
                value = reaction_metrics[metric]
                if isinstance(value, bool) or not isinstance(value, (int, float)):
                    raise ValueError(f'"{metric}" must be a number.')
                if value < 0:
                    raise ValueError(f'"{metric}" cannot be negative.')


def _extract_json(text: str) -> Dict[str, Any]:
    """Parse JSON, tolerating accidental Markdown code fences."""
    cleaned = text.strip()
    if cleaned.startswith("```"):
        cleaned = cleaned.removeprefix("```json").removeprefix("```")
        cleaned = cleaned.removesuffix("```").strip()
    result = json.loads(cleaned)
    if not isinstance(result, dict):
        raise ValueError("Gemini response must be a JSON object.")
    return result


def generate_ai_analysis(assessment: Dict[str, Any]) -> Dict[str, Any]:
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise RuntimeError(
            "GEMINI_API_KEY is not set. Add it as an environment variable; "
            "do not put the key directly in the code."
        )

    client = genai.Client(api_key=api_key)
    prompt = {
        "user_id": assessment.get("user_id"),
        "assessment_overview": assessment.get("assessment_overview"),
        "skills": assessment["skills"],
        "reaction_metrics": assessment.get("reaction_metrics", {}),
    }

    response = client.models.generate_content(
        model=MODEL_NAME,
        contents=json.dumps(prompt, ensure_ascii=False),
        config=types.GenerateContentConfig(
            system_instruction=SYSTEM_INSTRUCTIONS,
            response_mime_type="application/json",
            temperature=0.3,
        ),
    )
    if not response.text:
        raise RuntimeError("Gemini returned an empty response.")
    return _extract_json(response.text)


def generate_training_plan(scores: Dict[str, float]) -> list:
    """Assign the three lowest-scoring skills to the three weekly app sessions."""
    weakest_skills = sorted(SKILLS, key=lambda skill: (scores[skill], SKILLS.index(skill)))[:3]
    return [
        {"day": day, "skill": skill, "session": "OMEGA app training session"}
        for day, skill in zip(TRAINING_DAYS, weakest_skills)
    ]


def compare_assessments(
    current: Dict[str, Any],
    previous: Optional[Dict[str, Any]],
) -> Optional[Dict[str, Any]]:
    if previous is None:
        return None

    _validate_one_assessment(previous, "previous_assessment")
    current_scores = current["skills"]
    previous_scores = previous["skills"]

    skill_changes = {}
    for skill in SKILLS:
        difference = round(current_scores[skill] - previous_scores[skill], 2)
        if difference > 0:
            status = "Improved"
        elif difference < 0:
            status = "Decreased"
        else:
            status = "No change"
        skill_changes[skill] = {
            "previous_score": previous_scores[skill],
            "current_score": current_scores[skill],
            "difference": difference,
            "status": status,
        }

    return {"skill_changes": skill_changes}


def generate_omega_report(assessment: Dict[str, Any]) -> Dict[str, Any]:
    """
    Main function for the backend integration.

    Input: assessment dictionary containing a `skills` object.
    Output: report dictionary ready to be serialized as JSON.
    """
    _validate_one_assessment(assessment)

    ai_result = generate_ai_analysis(assessment)
    ai_skills = ai_result.get("skill_analysis")

    if not isinstance(ai_skills, list):
        raise ValueError('AI response is missing the "skill_analysis" list.')

    interpretations = {}
    for item in ai_skills:
        if isinstance(item, dict) and item.get("skill") in SKILLS:
            interpretations[item["skill"]] = item.get("interpretation", "")

    skill_analysis = []
    for skill in SKILLS:
        if skill not in interpretations or not interpretations[skill]:
            raise ValueError(f'AI response is missing an interpretation for "{skill}".')
        skill_analysis.append({
            "skill": skill,
            "score": assessment["skills"][skill],
            "interpretation": interpretations[skill],
        })

    tips = ai_result.get("tips", [])
    if not isinstance(tips, list):
        tips = []
    tips = [str(tip) for tip in tips[:2]]

    previous = assessment.get("previous_assessment")
    if previous is not None:
        _validate_one_assessment(previous, "previous_assessment")

    return {
        "user_id": assessment.get("user_id"),
        "overall_summary": str(ai_result.get("overall_summary", "")),
        "skill_analysis": skill_analysis,
        "tips": tips,
        "weekly_plan": generate_training_plan(assessment["skills"]),
        "progress_comparison": compare_assessments(assessment, previous),
        "disclaimer": str(
            ai_result.get(
                "disclaimer",
                "This assessment is for educational purposes only and is not a medical diagnosis.",
            )
        ),
    }


if __name__ == "__main__":
    # Local test data only. Replace this with the JSON received from your backend.
    test_assessment = {
        "user_id": "test_user_001",
        "assessment_overview": "Sample OMEGA assessment",
        "skills": {
            "Memory": 85,
            "Problem Solving": 55,
            "Visual Skills": 75,
            "Attention": 60,
            "Reasoning": 80,
            "Reaction Speed": 50,
        },
        "reaction_metrics": {
            "reaction_time_ms": 850,
            "missed_targets": 3,
            "incorrect_clicks": 2,
        },
        "previous_assessment": None,
    }

    report = generate_omega_report(test_assessment)
    print(json.dumps(report, indent=2, ensure_ascii=False))
