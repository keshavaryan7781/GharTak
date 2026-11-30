"""One REAL Gemini run over the synthetic demo case, without the database or the browser.
Needs GEMINI_API_KEY in .env. Makes about 8 small calls (a few rupees at most). Run from server/:

    .venv/bin/python -m scripts.live_check
"""
import asyncio
import os
import time
from types import SimpleNamespace

os.environ["LLM_MODE"] = "live"  # this script always calls the real model

from app import ai  # noqa: E402
from app.config import settings  # noqa: E402
from app.mock_ai import demo  # noqa: E402
from app.safety import complete_quick_check, draft_issues, merge_patient_plan, plan_issues, tidy_plan  # noqa: E402

results = []


def check(name, ok, detail=""):
    results.append(ok)
    print(f"  {'PASS' if ok else 'FAIL'}  {name}" + (f"  ({detail})" if detail else ""))


async def timed(label, coro):
    t = time.perf_counter()
    out = await coro
    print(f"\n{label}  [{time.perf_counter() - t:.1f}s]")
    return out


async def main():
    d = demo()
    print(f"models: fast={settings.gemini_model_fast}  strong={settings.gemini_model_strong}")

    s = await timed("P1 story -> summary (strong)", ai.summarize_story([d["storyTranscript"]], "bn", "en"))
    check("status ok", s.status == "ok")
    check("ambiguity flag raised", any(f.type == "ambiguity" for f in s.flags), "; ".join(f.text for f in s.flags))
    check("warning symptom flagged as 'patient mentioned'", any(f.type == "red_flag_mentioned" for f in s.flags))
    check("own phrases kept in Bengali", any(any("ঀ" <= c <= "৿" for c in p.original) for p in s.original_phrases))
    check("language detected as bn", s.detected_language == "bn", f"{s.detected_language} {s.language_confidence}")

    short = await timed("P1 too-short story", ai.summarize_story(["পেটে"], "bn", "en"))
    check("short story -> insufficient", short.status == "insufficient", short.insufficient_message or "")

    rb = await timed("P2 read-back (fast)", ai.read_back(s, "bn"))
    print("   ", rb.summary_patient_lang)

    plan = tidy_plan(await timed("P4 dictation -> plan (fast)", ai.structure_plan(d["doctorDictation"], "en")))
    meds = {m.name.lower(): m for m in plan.medicines}
    a, t = meds.get("aspirin"), meds.get("atorvastatin")
    check("aspirin 75 mg, afternoon, after food", bool(a) and (a.dose_amount, a.timing, a.food_relation) == (75, ["afternoon"], "after_food"))
    check("atorvastatin 20 mg, night", bool(t) and (t.dose_amount, t.timing) == (20, ["night"]))
    check("BP tablet not invented as a medicine", len(plan.medicines) == 2, ", ".join(meds))
    check("missing durations listed as unclear", any(w in u.lower() for u in plan.unclear_items for w in ("day", "duration")), " | ".join(plan.unclear_items))
    check("one danger sign, follow-up kept", len(plan.warning_signs) >= 1 and bool(plan.follow_up.when), plan.follow_up.when or "")

    problems = None
    for attempt in (1, 2):  # same as the app (visit_steps.set_plan): one retry with the problems listed
        draft = await timed(f"P6 patient version (strong), attempt {attempt}", ai.patient_version(plan, "bn", "en", problems))
        issues = draft_issues(plan, draft)
        if not issues:
            break
        print("    caught by safety checks:", "; ".join(issues))
        problems = issues
    check("patient version passes every check", not issues, "; ".join(issues))
    if issues:
        return
    patient_plan = merge_patient_plan(plan, draft)
    check("numbers locked after merge", not plan_issues(plan, patient_plan))
    for m in patient_plan.medicines:
        print("   ", m.text_patient_lang)
    print("    back-translation:", draft.back_translation_doctor_lang[:300])

    q1 = complete_quick_check(plan, patient_plan, await timed("P7 quick check, mistaken (strong)", ai.quick_check(plan, d["quickCheckTranscripts"][0], "bn")), "")
    by = {i.ref_id: i for i in q1.items}
    aid = a.medicine_id if a else "m1"
    check("aspirin timing caught as wrong/high", by[aid].status == "wrong" and by[aid].severity == "high", by[aid].re_explanation_patient_lang or "")
    check("danger sign caught as missing/high", any(by[w.sign_id].status == "missing" and by[w.sign_id].severity == "high" for w in plan.warning_signs))
    check("not done yet", q1.all_high_severity_correct is False)

    q2 = complete_quick_check(plan, patient_plan, await timed("P7 quick check, correct (strong)", ai.quick_check(plan, d["quickCheckTranscripts"][1], "bn")), "")
    check("correct answer passes", q2.all_high_severity_correct, ", ".join(f"{i.ref_id}={i.status}" for i in q2.items))

    patient = SimpleNamespace(name="Ratan M. (synthetic)", age=52, sex="M", home_district="Murshidabad", home_state="West Bengal",
                              local_doctor=SimpleNamespace(name="Dr. Local (synthetic)"), asha=SimpleNamespace(name="Rina (synthetic)"))
    docs = await timed("P12 documents (fast)", ai.write_documents(patient, s, plan, "Cardiology OPD, Demo Medical College, Vellore", "bn", "en"))
    check("letter starts with the AI-draft line", docs.local_doctor_letter_doctor_lang.startswith("Prepared from the treating doctor's dictated plan"))
    check("letter has the dose", "75" in docs.local_doctor_letter_doctor_lang)
    check("ASHA report mentions 108", "108" in docs.asha_report_patient_lang or "১০৮" in docs.asha_report_patient_lang)

    print(f"\n{sum(results)}/{len(results)} checks passed")


asyncio.run(main())
