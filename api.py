
from typing import Any, Dict, Optional

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

from omega_ai import generate_omega_report

app = FastAPI(
    title="OMEGA AI API",
    description="API for OMEGA cognitive assessment reports",
    version="1.0.0"
)


class AssessmentRequest(BaseModel):
    user_id: Optional[str] = None
    assessment_overview: Optional[str] = None

    skills: Dict[str, float] = Field(
        ...,
        description="Scores for the six OMEGA cognitive skills"
    )

    reaction_metrics: Optional[Dict[str, Any]] = None
    previous_assessment: Optional[Dict[str, Any]] = None


@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "service": "OMEGA AI API"
    }


@app.post("/analyze")
def analyze_assessment(assessment: AssessmentRequest):

    try:
        report = generate_omega_report(
            assessment.model_dump()
        )

        return report

    except ValueError as error:
        raise HTTPException(
            status_code=422,
            detail=str(error)
        )

    except RuntimeError as error:
        raise HTTPException(
            status_code=503,
            detail=str(error)
        )

    except Exception as error:
        print(f"OMEGA AI Error: {error}")

        raise HTTPException(
            status_code=500,
            detail="Could not generate OMEGA report"
        )

