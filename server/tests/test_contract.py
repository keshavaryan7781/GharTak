"""The committed contract must match the code, so the frontend never builds against stale shapes."""
import json

import pytest

from app import schemas
from app.config import CONTRACT_DIR
from app.safety import plan_issues
from scripts.export_contract import SCHEMA_MODELS, visit_view_schema

FIXTURES = CONTRACT_DIR / "fixtures" / "consistency_cases.json"


@pytest.mark.parametrize("name", SCHEMA_MODELS)
def test_schema_files_are_up_to_date(name):
    saved = json.loads((CONTRACT_DIR / "schemas" / f"{name}.json").read_text(encoding="utf-8"))
    assert saved == getattr(schemas, name).model_json_schema(by_alias=True), "run: python -m scripts.export_contract"


def test_visit_view_schema_is_up_to_date():
    saved = json.loads((CONTRACT_DIR / "schemas" / "VisitView.json").read_text(encoding="utf-8"))
    assert saved == json.loads(json.dumps(visit_view_schema())), "run: python -m scripts.export_contract"


@pytest.mark.parametrize("case", json.loads(FIXTURES.read_text(encoding="utf-8"))["cases"], ids=lambda c: c["name"])
def test_consistency_fixture(case):
    issues = plan_issues(schemas.DoctorPlan.model_validate(case["doctorPlan"]),
                         schemas.PatientPlan.model_validate(case["patientPlan"]))
    assert (not issues) == case["expectOk"], issues
