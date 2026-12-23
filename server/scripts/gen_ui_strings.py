"""Generates the patient screen labels for every language that has no hand-written labels (spec task M9).

Reads frontend/src/i18n/en.json, asks Gemini (via app.gemini: validation, retry, fallback models) to translate
it into each language, checks every label is present and not empty, and writes frontend/src/i18n/patientStrings.json.
The result is EXPERIMENTAL: it needs a native speaker's review before real use.

Run from server/ (needs GEMINI_API_KEY):
    .venv/bin/python -m scripts.gen_ui_strings            # only labels not generated yet
    .venv/bin/python -m scripts.gen_ui_strings or ta      # (re)generate just these
"""
import asyncio
import json
import os
import sys

os.environ["LLM_MODE"] = "live"

from pydantic import Field, create_model  # noqa: E402

from app import gemini  # noqa: E402
from app.config import SERVER_DIR  # noqa: E402
from app.errors import ApiError  # noqa: E402
from app.lang import LANGUAGES  # noqa: E402

I18N = SERVER_DIR.parent / "frontend" / "src" / "i18n"
HAND_WRITTEN = {"en", "bn", "hi"}  # these live in clinicalLogic.js / en.json

SYSTEM = """You translate the buttons and short messages of a hospital app's patient screens.
The patients may be from villages with little schooling. Use everyday spoken words, short and clear.
Answer with ONLY one JSON object with exactly the same keys as given. No text outside the JSON."""


def prompt(lang: str, en: dict) -> str:
    return f"""Translate every value below into {lang}, written in the usual {lang} script.
- Keep the same keys. Translate every value; none may be empty.
- Keep these exactly as they are: DR-DEMO1, OPD, PDF, and any number.
- Buttons stay short (2-4 words). No medical terms.
- "storyPlaceholder" is an example a patient might say; keep it a natural example in {lang}.

{json.dumps(en, ensure_ascii=False, indent=2)}"""


async def main(codes: list[str]):
    en = json.loads((I18N / "en.json").read_text(encoding="utf-8"))
    out_path = I18N / "patientStrings.json"
    done = json.loads(out_path.read_text(encoding="utf-8")) if out_path.exists() else {}

    todo = codes or [c for c in LANGUAGES if c not in HAND_WRITTEN and en.keys() - done.get(c, {}).keys()]
    for code in todo:
        name = LANGUAGES[code]["name"]
        wanted = en if code in codes else {k: v for k, v in en.items() if k not in done.get(code, {})}
        Labels = create_model("Labels", **{k: (str, Field(min_length=1)) for k in wanted})  # every label required
        try:
            labels = await gemini.generate(prompt(name, wanted), Labels, "fast", SYSTEM)
        except ApiError as e:
            print(f"  {code:4} {name:10} FAILED ({e.code}); run again later for this language")
            continue
        done[code] = done.get(code, {}) | labels.model_dump()
        out_path.write_text(json.dumps(done, ensure_ascii=False, indent=2, sort_keys=True) + "\n", encoding="utf-8")
        print(f"  {code:4} {name:10} ok: {done[code]['micStart']} | {done[code]['playAudio']}")
        await asyncio.sleep(2)  # stay under the free tier's requests-per-minute limit

    missing = [c for c in LANGUAGES if c not in HAND_WRITTEN and en.keys() - done.get(c, {}).keys()]
    print(f"\n{len(done)} languages in {out_path.name}" + (f"; still missing: {', '.join(missing)}" if missing else ""))


asyncio.run(main(sys.argv[1:]))
