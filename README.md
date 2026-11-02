# OMEGA AI module

This folder contains the Python AI-analysis module intended for backend integration.

## Files
- `omega_ai.py`: validates assessment data, calls Gemini, builds the report, creates the weekly plan, and compares with a previous assessment.
- `requirements.txt`: Python dependency.

## Expected input shape

The backend should pass a Python dictionary (or convert its request JSON to a dictionary) with this structure:

```json
{
  "user_id": "test_user_001",
  "assessment_overview": "Sample OMEGA assessment",
  "skills": {
    "Memory": 85,
    "Problem Solving": 55,
    "Visual Skills": 75,
    "Attention": 60,
    "Reasoning": 80,
    "Reaction Speed": 50
  },
  "reaction_metrics": {
    "reaction_time_ms": 850,
    "missed_targets": 3,
    "incorrect_clicks": 2
  },
  "previous_assessment": null
}
```

All six skill scores are required and must be numbers from 0 to 100.
`reaction_metrics` and `previous_assessment` are optional. If a previous assessment is supplied, it must also contain all six scores.

## Setup

Install dependencies:

```bash
pip install -r requirements.txt
```

Set the Gemini key as an environment variable named `GEMINI_API_KEY`.
Do not hardcode the key or commit it to GitHub.

Optional: set `OMEGA_GEMINI_MODEL` to a Gemini model name available to your account.
The default in this starter module is `gemini-3.5-flash-lite`, matching the model name used in the current notebook. Confirm model availability with your Gemini account.

## Use from backend Python code

```python
from omega_ai import generate_omega_report

report = generate_omega_report(assessment_data)
```

The function returns a dictionary. The backend can serialize it as JSON and send it to the app.

## Important integration note

This module is not an HTTP API/server by itself. If your backend is written in Go, the backend team will need to decide how to run/call this Python module (for example, as a small Python service or a separate process). Agree on the input/output JSON contract before integration.

The included `if __name__ == "__main__"` block is only sample test data; replace it with real backend input during integration.

## API Endpoints

### Health Check
GET /health

### Generate AI Report
POST /analyze

### Run API

Install dependencies:

pip install -r requirements.txt

Set GEMINI_API_KEY as an environment variable.

Run the server:

uvicorn api:app --host 0.0.0.0 --port 8000

API Documentation:

http://localhost:8000/docs