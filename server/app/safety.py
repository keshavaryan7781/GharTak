"""Rules that code enforces on AI output. Nothing here calls an AI; everything is deterministic and tested."""
import re
import unicodedata
from datetime import datetime, timezone

from app.schemas import (DoctorPlan, PatientMedicine, PatientPlan, PatientPlanDraft, PatientTest,
                         PatientWarningSign, TeachbackDraft, TeachbackItem, TeachbackResult)


# ---------- P4: tidy a freshly structured plan
def tidy_plan(plan: DoctorPlan) -> DoctorPlan:
    """Give items predictable ids (m1, t1, w1...) and make sure every missing number is listed as unclear."""
    for i, m in enumerate(plan.medicines, 1):
        m.medicine_id = f"m{i}"
    for i, t in enumerate(plan.tests, 1):
        t.test_id = f"t{i}"
    for i, w in enumerate(plan.warning_signs, 1):
        w.sign_id = f"w{i}"
    for m in plan.medicines:
        missing = [label for label, empty in [
            ("dose", m.dose_amount is None), ("how many times a day", m.times_per_day is None),
            ("time of day", not m.timing), ("before/after food", m.food_relation == "not_specified"),
            ("for how many days", m.duration_days is None),
        ] if empty]
        if missing and not any(m.name.lower() in u.lower() for u in plan.unclear_items):
            plan.unclear_items.append(f"{m.name} ({m.medicine_id}): {', '.join(missing)} not stated")
    return plan


# ---------- P6: numbers locked
def draft_issues(plan: DoctorPlan, draft: PatientPlanDraft) -> list[str]:
    """Problems with the AI's text-only draft: every item exactly once, no extra items, no extra advice."""
    issues = []
    for kind, want, got in [
        ("medicine", [m.medicine_id for m in plan.medicines], [x.id for x in draft.medicines]),
        ("test", [t.test_id for t in plan.tests], [x.id for x in draft.tests]),
        ("warning sign", [w.sign_id for w in plan.warning_signs], [x.id for x in draft.warning_signs]),
    ]:
        if missing := [i for i in want if i not in got]:
            issues.append(f"{kind} missing: {', '.join(missing)}")
        if extra := [i for i in got if i not in want]:
            issues.append(f"{kind} not in the plan: {', '.join(extra)}")
        if len(set(got)) != len(got):
            issues.append(f"{kind} repeated")
    if len(draft.next_steps_patient_lang) != len(plan.next_steps):
        issues.append(f"next steps: plan has {len(plan.next_steps)}, translation has {len(draft.next_steps_patient_lang)}")
    if len(draft.lifestyle_patient_lang) != len(plan.lifestyle):  # an extra line here would be advice the doctor never gave
        issues.append(f"advice: plan has {len(plan.lifestyle)}, translation has {len(draft.lifestyle_patient_lang)}")
    sentences = {x.id: x.text_patient_lang for x in draft.medicines}
    for m in plan.medicines:  # the sentence the patient hears must state the doctor's dose
        if m.dose_amount is not None and m.medicine_id in sentences and m.dose_amount not in numbers_in(sentences[m.medicine_id]):
            issues.append(f"{m.medicine_id}: the sentence does not say the dose {m.dose_amount:g}")
    return issues


def numbers_in(text: str) -> set[float]:
    """Numbers written as digits in any script (৭৫ and ७५ count as 75)."""
    ascii_digits = "".join(str(unicodedata.digit(c)) if c.isdigit() else c for c in text)
    return {float(n) for n in re.findall(r"\d+(?:\.\d+)?", ascii_digits)}


def merge_patient_plan(plan: DoctorPlan, draft: PatientPlanDraft) -> PatientPlan:
    """Doctor's structured fields + the AI's sentences. The numbers come from `plan`, never from the AI."""
    med = {x.id: x.text_patient_lang for x in draft.medicines}
    test = {x.id: x.text_patient_lang for x in draft.tests}
    sign = {x.id: x.text_patient_lang for x in draft.warning_signs}
    return PatientPlan(
        medicines=[PatientMedicine(**m.model_dump(), text_patient_lang=med[m.medicine_id]) for m in plan.medicines],
        tests=[PatientTest(**t.model_dump(), text_patient_lang=test[t.test_id]) for t in plan.tests],
        warning_signs=[PatientWarningSign(**w.model_dump(), text_patient_lang=sign[w.sign_id]) for w in plan.warning_signs],
        next_steps_patient_lang=draft.next_steps_patient_lang,
        lifestyle_patient_lang=draft.lifestyle_patient_lang,
        follow_up=plan.follow_up,
        follow_up_patient_lang=draft.follow_up_patient_lang,
        back_translation_doctor_lang=draft.back_translation_doctor_lang,
    )


LOCKED_MEDICINE_FIELDS = ["medicine_id", "name", "dose_amount", "dose_unit", "times_per_day", "food_relation", "duration_days"]


def plan_issues(plan: DoctorPlan, patient: PatientPlan) -> list[str]:
    """The authoritative numbers check: the patient plan must match the doctor plan field by field.
    The client runs the same check (planConsistency.js) on contract/fixtures/consistency_cases.json."""
    issues = []
    for kind, a, b in [("medicines", plan.medicines, patient.medicines), ("tests", plan.tests, patient.tests),
                       ("warning signs", plan.warning_signs, patient.warning_signs)]:
        if len(a) != len(b):
            issues.append(f"{kind}: plan has {len(a)}, patient plan has {len(b)}")
    for d, p in zip(plan.medicines, patient.medicines):
        for f in LOCKED_MEDICINE_FIELDS:
            if getattr(d, f) != getattr(p, f):
                issues.append(f"{d.medicine_id} {f}: plan {getattr(d, f)!r}, patient plan {getattr(p, f)!r}")
        if set(d.timing) != set(p.timing):
            issues.append(f"{d.medicine_id} timing: plan {sorted(d.timing)}, patient plan {sorted(p.timing)}")
    for d, p in zip(plan.tests, patient.tests):
        if d.test_id != p.test_id:
            issues.append(f"test {d.test_id}: patient plan has {p.test_id}")
    for d, p in zip(plan.warning_signs, patient.warning_signs):
        if d.sign_id != p.sign_id:
            issues.append(f"warning sign {d.sign_id}: patient plan has {p.sign_id}")
    if plan.follow_up.when != patient.follow_up.when:
        issues.append(f"follow-up: plan {plan.follow_up.when!r}, patient plan {patient.follow_up.when!r}")
    return issues


# ---------- P7: quick check coverage
def complete_quick_check(plan: DoctorPlan, patient: PatientPlan | None, draft: TeachbackDraft, transcript: str) -> TeachbackResult:
    """Every plan item gets a verdict; severity follows the rules, not the model's mood; 'done' is computed here."""
    explain = {}  # the approved patient-language sentence for each item, reused as a re-explanation
    if patient:
        explain |= {m.medicine_id: m.text_patient_lang for m in patient.medicines}
        explain |= {t.test_id: t.text_patient_lang for t in patient.tests}
        explain |= {w.sign_id: w.text_patient_lang for w in patient.warning_signs}
        explain["followUp"] = patient.follow_up_patient_lang
    always_high = {m.medicine_id for m in plan.medicines} | {w.sign_id for w in plan.warning_signs}
    wanted = [m.medicine_id for m in plan.medicines] + [t.test_id for t in plan.tests] + [w.sign_id for w in plan.warning_signs]
    if plan.follow_up.when:
        wanted.append("followUp")

    given = {}
    for item in draft.items:
        if item.ref_id in wanted and item.ref_id not in given:  # drop unknown ids and repeats
            given[item.ref_id] = item
    items = []
    for ref in wanted:
        item = given.get(ref) or TeachbackItem(ref_id=ref, status="missing", severity="low")  # the model skipped it
        if item.status == "correct":
            item.severity = "low"
        elif ref in always_high:  # a wrong or missing medicine or danger sign is always serious
            item.severity = "high"
        if item.status != "correct" and not item.re_explanation_patient_lang:
            item.re_explanation_patient_lang = explain.get(ref)
        items.append(item)

    return TeachbackResult(
        at=datetime.now(timezone.utc).isoformat(), transcript=transcript, items=items, extras=draft.extras,
        all_high_severity_correct=not any(i.severity == "high" and i.status != "correct" for i in items),
    )