#!/usr/bin/env python3
"""Build src/data/cbdb.js from the China Biographical Database (CBDB).

The 2.7 GB CBDB SQLite file is a local research source and is not committed.
This script selects a high-quality slice of CBDB people who have an office
record, complete birth/death years and a hometown, converts names and titles
to Simplified Chinese with OpenCC, and writes a compact ES module that the
game can import at runtime.

Usage:
    python -m pip install opencc-python-reimplemented
    python scripts/build_cbdb.py --db latest_ZZZ_tables.db --out src/data/cbdb.js

Source: China Biographical Database Project (CBDB), Harvard University.
License: CC BY-NC-SA 4.0. https://creativecommons.org/licenses/by-nc-sa/4.0/
"""

from __future__ import annotations

import argparse
import json
import re
import sqlite3
import sys
import unicodedata
from pathlib import Path

try:
    from opencc import OpenCC
except ImportError:  # pragma: no cover - the message is the point
    sys.exit(
        "Missing dependency opencc-python-reimplemented.\n"
        "Install it with: python -m pip install opencc-python-reimplemented"
    )

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DB = ROOT / "latest_ZZZ_tables.db"
DEFAULT_OUT = ROOT / "src" / "data" / "cbdb.js"

# Game ids for CBDB rows follow the historical-id convention used by
# src/data/history.js: they sit inside the 1..TOTAL ticket range so saves and
# archive codes stay compatible, but stay below the retired-id block that
# starts at 90,189,788,103 to avoid reusing a removed card id.
CBDB_ID_BASE = 90_000_000_000

# Category indices follow HISTORICAL_CATEGORIES in src/game.js.
CAT_SCIENCE = 0
CAT_PHILOSOPHY = 1
CAT_RULER = 2
CAT_GENERAL = 3
CAT_MINISTER = 4
CAT_RELIGION = 5
CAT_OTHER = 6

# keyword, title, category, occupation code, prefer the recorded office as title
STATUS_RULES = [
    ("[皇帝]", "皇帝", CAT_RULER, "POLITICIAN", False),
    ("[皇后]", "皇后", CAT_RULER, "NOBLEMAN", False),
    ("[宰執]", "宰相", CAT_RULER, "POLITICIAN", False),
    ("[宰相]", "宰相", CAT_RULER, "POLITICIAN", False),
    ("[國王]", "国王", CAT_RULER, "NOBLEMAN", False),
    ("[諸侯]", "诸侯", CAT_RULER, "NOBLEMAN", False),
    ("武將", "将领", CAT_GENERAL, "MILITARY PERSONNEL", False),
    ("軍事家", "军事家", CAT_GENERAL, "MILITARY PERSONNEL", False),
    ("兵法", "兵法家", CAT_GENERAL, "MILITARY PERSONNEL", False),
    ("精於騎射", "骑射", CAT_GENERAL, "MILITARY PERSONNEL", False),
    ("[武官]", "武官", CAT_GENERAL, "MILITARY PERSONNEL", True),
    ("思想家", "思想家", CAT_PHILOSOPHY, "PHILOSOPHER", False),
    ("理學家", "理学家", CAT_PHILOSOPHY, "PHILOSOPHER", False),
    ("經學家", "经学家", CAT_PHILOSOPHY, "PHILOSOPHER", False),
    ("哲學家", "哲学家", CAT_PHILOSOPHY, "PHILOSOPHER", False),
    ("天文學家", "天文学家", CAT_SCIENCE, "ASTRONOMER", False),
    ("數學家", "数学家", CAT_SCIENCE, "MATHEMATICIAN", False),
    ("醫學家", "医学家", CAT_SCIENCE, "PHYSICIAN", False),
    ("名醫", "名医", CAT_SCIENCE, "PHYSICIAN", False),
    ("僧人", "僧人", CAT_RELIGION, "RELIGIOUS FIGURE", False),
    ("道士", "道士", CAT_RELIGION, "RELIGIOUS FIGURE", False),
    ("宗教", "宗教人物", CAT_RELIGION, "RELIGIOUS FIGURE", False),
    ("史學家", "史学家", CAT_OTHER, "HISTORIAN", False),
    ("詩人", "诗人", CAT_OTHER, "WRITER", False),
    ("詞人", "词人", CAT_OTHER, "WRITER", False),
    ("書法家", "书法家", CAT_OTHER, "CALLIGRAPHER", False),
    ("畫家", "画家", CAT_OTHER, "PAINTER", False),
    ("戲曲作家", "戏曲作家", CAT_OTHER, "WRITER", False),
    ("工於文", "文人", CAT_OTHER, "WRITER", False),
    ("工於古文", "文人", CAT_OTHER, "WRITER", False),
    ("文人", "文人", CAT_OTHER, "WRITER", False),
    ("藏書家", "藏书家", CAT_OTHER, "WRITER", False),
    ("富豪", "富豪", CAT_OTHER, "BUSINESSPERSON", False),
    ("[財政官員]", "财政官员", CAT_MINISTER, "POLITICIAN", True),
    ("[為官者：文]", "文官", CAT_MINISTER, "POLITICIAN", True),
    ("良吏", "良吏", CAT_MINISTER, "POLITICIAN", True),
    ("循吏", "良吏", CAT_MINISTER, "POLITICIAN", True),
    ("士人", "士人", CAT_MINISTER, "POLITICIAN", True),
    ("鄉紳", "乡绅", CAT_MINISTER, "POLITICIAN", True),
    ("宗子", "宗子", CAT_MINISTER, "NOBLEMAN", False),
    ("農民", "农民", CAT_OTHER, None, False),
    ("商人", "商人", CAT_OTHER, "BUSINESSPERSON", False),
]

STRONG_STATUS = (
    "[皇帝]", "[皇后]", "[宰相]", "[宰執]",
    "思想家", "理學家", "武將", "軍事家", "兵法",
)
MID_STATUS = (
    "[為官者", "[財政官員", "[武官",
    "詩人", "詞人", "書法家", "畫家", "戲曲作家",
    "工於文", "文人", "史學家", "經學家", "哲學家",
    "天文學家", "數學家", "醫學家", "名醫",
    "僧人", "道士", "宗教", "良吏", "循吏", "士人", "鄉紳",
    "藏書家", "富豪", "宗子", "精於騎射",
)

# Prominent posts lift an otherwise unlabelled official to SR.
HIGH_OFFICE = (
    "尚書", "大學士", "節度使", "巡撫", "總督", "布政使", "按察使",
    "都御史", "侍郎", "將軍", "總兵", "提督", "都指揮使", "御史大夫",
    "丞相", "太尉", "司徒", "司空", "太師", "太傅", "太保", "少師",
    "少傅", "少保", "詹事", "祭酒", "翰林學士", "知制誥", "中書舍人",
    "樞密使", "參知政事", "同中書門下", "軍機大臣", "總理",
)

MILITARY_OFFICE = (
    "總兵", "將軍", "提督", "都指揮使", "參將", "游擊", "副將", "守備",
    "千總", "把總", "都司", "指揮使", "節度使", "元帥", "都督",
)

# Posts that are placeholders, posthumous honours or demotions rather than a
# readable occupation. The office column is deliberately conservative.
OFFICE_BAD_SUBSTR = (
    "某", "未詳", "不詳", "待", "無", "別駕", "司馬", "安置", "居住",
    "編管", "貶", "謫", "丁憂", "致仕", "落職", "罷", "責授", "降",
    "監當", "添差", "待闕", "宮觀", "祠祿", "節度副使",
)

STATUS_KEYS = ("c_status_desc_chn", "c_status_desc")


def is_han(ch: str) -> bool:
    if "\u3400" <= ch <= "\u4dbf" or "\u4e00" <= ch <= "\u9fff":
        return True
    name = unicodedata.name(ch, "")
    return name.startswith("CJK UNIFIED IDEOGRAPH") or name.startswith("CJK COMPATIBILITY IDEOGRAPH")


def simplify(cc: OpenCC, text) -> str:
    if text is None:
        return ""
    return cc.convert(str(text).strip())


def read_existing_names(cc: OpenCC) -> set[str]:
    """Collect every historical name already shipped by the game."""
    names: set[str] = set()
    for rel in ("src/data/history.js", "src/game.js"):
        path = ROOT / rel
        if not path.exists():
            continue
        text = path.read_text(encoding="utf-8")
        for match in re.finditer(r'\[\s*\d{6,}\s*,\s*"([^"]+)"\s*,\s*\d+\s*,', text):
            names.add(simplify(cc, match.group(1)))
    # Rows added in game.js by hand.
    for name in ("蒋介石", "沃伦·巴菲特", "埃隆·马斯克"):
        names.add(simplify(cc, name))
    return names


def clean_office(office: str | None) -> str | None:
    if not office:
        return None
    text = str(office).strip()
    if not text or any(bad in text for bad in OFFICE_BAD_SUBSTR):
        return None
    # "X、Y、Z" is a list of concurrent posts; the first is the main one.
    text = re.split(r"[、，,]", text)[0].strip()
    if not text or len(text) > 18:
        return None
    return text


def pick_office(offices: list[tuple[int, str]]) -> str | None:
    cleaned = []
    for sequence, office in offices:
        title = clean_office(office)
        if title:
            cleaned.append((sequence, title))
    if not cleaned:
        return None
    cleaned.sort(key=lambda item: item[0], reverse=True)
    return cleaned[0][1]


CATEGORY_TITLES = {
    CAT_SCIENCE: "学者",
    CAT_PHILOSOPHY: "学者",
    CAT_RULER: "君主",
    CAT_GENERAL: "将领",
    CAT_MINISTER: "官员",
    CAT_RELIGION: "宗教人物",
    CAT_OTHER: "文人",
}


def readable_title(title: str, category: int) -> str:
    """Keep short, readable posts; fall back to a plain role for the rest."""
    text = (title or "").strip()
    if (
        not text
        or len(text) > 8
        or any(ch in text for ch in "()（）[]【】·,，、;；:：")
        or not all(is_han(ch) for ch in text)
    ):
        return CATEGORY_TITLES.get(category, "人物")
    if len(text) == 3 and text[0] in "县州府路军" and text[1:] in ("知县", "知州", "知府", "知军"):
        return text[1:]
    return text


def classify(statuses: list[str], office_title: str | None) -> tuple[str, int, str | None]:
    joined = " ".join(statuses)
    for keyword, title, category, occupation, prefer_office in STATUS_RULES:
        if keyword in joined:
            if prefer_office and office_title:
                return office_title, category, occupation
            return title, category, occupation
    if office_title:
        category = CAT_GENERAL if any(word in office_title for word in MILITARY_OFFICE) else CAT_MINISTER
        occupation = "MILITARY PERSONNEL" if category == CAT_GENERAL else "POLITICIAN"
        return office_title, category, occupation
    return "人物", CAT_OTHER, None


def merit_of(statuses: list[str], office_title: str | None) -> int:
    joined = " ".join(statuses)
    if any(keyword in joined for keyword in STRONG_STATUS):
        return 3
    if any(keyword in joined for keyword in MID_STATUS):
        return 2
    if office_title and any(word in office_title for word in HIGH_OFFICE):
        return 2
    return 1


def months_of(year: int, month, day) -> tuple[int, int, int]:
    month = int(month) if month not in (None, "") and 1 <= int(month) <= 12 else None
    day = int(day) if day not in (None, "") and 1 <= int(day) <= 31 else 0
    total = int(year) * 12 + ((month - 1) if month else 6)
    return total, (month or 0), day


def build(args: argparse.Namespace) -> int:
    cc = OpenCC("t2s")
    db_path = Path(args.db)
    if not db_path.exists():
        sys.exit(f"CBDB database not found: {db_path}")

    existing = read_existing_names(cc)
    print(f"existing historical names: {len(existing)}")

    uri = db_path.resolve().as_uri() + "?mode=ro"
    connection = sqlite3.connect(uri, uri=True)
    connection.row_factory = sqlite3.Row

    office_holders = {
        row[0]
        for row in connection.execute(
            "SELECT DISTINCT c_personid FROM ZZZ_POSTED_TO_OFFICE_DATA"
        )
    }
    print(f"people with an office record: {len(office_holders)}")

    candidates = connection.execute(
        """
        SELECT c_personid, c_name, c_name_chn, c_birthyear, c_deathyear,
               c_by_month, c_dy_month, c_by_day, c_dy_day, c_female,
               c_index_addr_chn
          FROM ZZZ_BIOG_MAIN
         WHERE c_birthyear IS NOT NULL
           AND c_deathyear IS NOT NULL
           AND c_deathyear > c_birthyear
           AND c_deathyear <= 1912
           AND c_deathyear - c_birthyear BETWEEN 14 AND 105
           AND length(trim(coalesce(c_name_chn, ''))) BETWEEN 2 AND 6
           AND c_name_chn NOT LIKE '%(%'
           AND c_name_chn NOT LIKE '%（%'
           AND c_name_chn NOT LIKE '%某%'
           AND c_index_addr_chn IS NOT NULL
           AND length(trim(c_index_addr_chn)) > 0
        """
    ).fetchall()
    candidates = [row for row in candidates if row["c_personid"] in office_holders]
    print(f"candidates with office, dates and hometown: {len(candidates)}")
    if args.limit:
        candidates = candidates[: args.limit]

    ids = [row["c_personid"] for row in candidates]
    connection.execute("CREATE TEMP TABLE cbdb_ids (id INTEGER PRIMARY KEY)")
    connection.executemany("INSERT INTO cbdb_ids (id) VALUES (?)", ((pid,) for pid in ids))

    statuses: dict[int, list[str]] = {}
    for row in connection.execute(
        """
        SELECT s.c_personid, s.c_status_desc_chn, s.c_status_desc
          FROM ZZZ_STATUS_DATA s
          JOIN cbdb_ids i ON i.id = s.c_personid
        """
    ):
        text = (row["c_status_desc_chn"] or row["c_status_desc"] or "").strip()
        if text:
            statuses.setdefault(row["c_personid"], []).append(text)

    offices: dict[int, list[tuple[int, str]]] = {}
    for row in connection.execute(
        """
        SELECT o.c_personid, o.c_office_chn, o.c_sequence
          FROM ZZZ_POSTED_TO_OFFICE_DATA o
          JOIN cbdb_ids i ON i.id = o.c_personid
         WHERE o.c_office_chn IS NOT NULL
           AND trim(o.c_office_chn) <> ''
        """
    ):
        offices.setdefault(row["c_personid"], []).append(
            (row["c_sequence"] if row["c_sequence"] is not None else -1, row["c_office_chn"])
        )
    connection.close()

    rows = []
    seen_exact: set[tuple[str, int, int]] = set()
    skipped_name = skipped_duplicate = skipped_date = 0
    merit_counts = {1: 0, 2: 0, 3: 0}
    category_counts: dict[int, int] = {}

    for candidate in candidates:
        pid = candidate["c_personid"]
        name_hant = (candidate["c_name_chn"] or "").strip()
        name = simplify(cc, name_hant)
        if not name or not all(is_han(ch) for ch in name):
            skipped_name += 1
            continue
        if name in existing:
            skipped_duplicate += 1
            continue

        birth_month, birth_detail, birth_day = months_of(
            candidate["c_birthyear"], candidate["c_by_month"], candidate["c_by_day"]
        )
        death_month, death_detail, death_day = months_of(
            candidate["c_deathyear"], candidate["c_dy_month"], candidate["c_dy_day"]
        )
        life = death_month - birth_month
        if death_day and birth_day and death_day < birth_day:
            life -= 1
        if life <= 0:
            skipped_date += 1
            continue

        exact = (name, birth_month, death_month)
        if exact in seen_exact:
            skipped_duplicate += 1
            continue

        status_list = statuses.get(pid, [])
        office_title_hant = pick_office(offices.get(pid, []))
        office_title = simplify(cc, office_title_hant) if office_title_hant else None
        title, category, occupation = classify(status_list, office_title)
        title = readable_title(simplify(cc, title), category)
        merit = merit_of(status_list, office_title)
        place = simplify(cc, candidate["c_index_addr_chn"])
        romanization = (candidate["c_name"] or "").strip() or None
        female = 1 if candidate["c_female"] else 0

        row = [
            CBDB_ID_BASE + pid,
            name,
            category,
            title,
            birth_month,
            birth_detail,
            birth_day,
            death_month,
            death_detail,
            place,
            "东亚",
            "CN",
            female,
            0,
            None,
            [],
            romanization,
            None,
            None,
            death_day or None,
            name_hant,
            merit,
            occupation,
        ]
        rows.append(row)
        seen_exact.add(exact)
        merit_counts[merit] += 1
        category_counts[category] = category_counts.get(category, 0) + 1

    rows.sort(key=lambda row: row[0])

    active_ids = set()
    for rel in ("src/data/history.js", "src/game.js"):
        text = (ROOT / rel).read_text(encoding="utf-8")
        active_ids.update(int(m.group(1)) for m in re.finditer(r'\[(\d{6,}),"', text))
    retired_match = re.search(
        r"RETIRED_HISTORICAL_IDS\s*=\s*\[([\s\S]*?)\];",
        (ROOT / "src/data/history.js").read_text(encoding="utf-8"),
    )
    retired_ids = (
        {int(value) for value in re.findall(r"\d+", retired_match.group(1))}
        if retired_match
        else set()
    )
    collisions = [row[0] for row in rows if row[0] in active_ids or row[0] in retired_ids]
    if collisions:
        sys.exit(f"id collision with existing historical/retired ids: {collisions[:5]}")

    print(f"emitted rows: {len(rows)}")
    print(f"skipped: name={skipped_name} duplicate={skipped_duplicate} date={skipped_date}")
    print(f"merit 1/2/3: {merit_counts[1]}/{merit_counts[2]}/{merit_counts[3]}")
    print("categories: " + ", ".join(f"{key}:{value}" for key, value in sorted(category_counts.items())))

    if args.dry_run:
        print("dry run, nothing written")
        return 0

    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    header = """/* China Biographical Database (CBDB) derived card rows.
 *
 * Source: China Biographical Database Project (CBDB), Harvard University.
 *         https://projects.iq.harvard.edu/cbdb
 * License: CC BY-NC-SA 4.0. https://creativecommons.org/licenses/by-nc-sa/4.0/
 *
 * Generated by scripts/build_cbdb.py from a local CBDB SQLite snapshot.
 * Do not edit by hand. The source database is not committed.
 *
 * Row: [gameId, name, categoryIndex, title, birthMonth, birthDetail,
 *       birthDay, deathMonth, deathDetail, place, region, country, female,
 *       0, null, talents, originalName, looksEstimate, happyEstimate,
 *       deathDay, nameHant, merit, occupation]
 */
export const CBDB_ROWS = [
"""
    body = ",\n".join(
        json.dumps(row, ensure_ascii=False, separators=(",", ":")) for row in rows
    )
    out_path.write_text(header + body + "\n];\n", encoding="utf-8")
    size = out_path.stat().st_size
    print(f"wrote {out_path} ({size / 1024 / 1024:.2f} MiB)")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--db", default=str(DEFAULT_DB), help="path to latest_ZZZ_tables.db")
    parser.add_argument("--out", default=str(DEFAULT_OUT), help="output ES module")
    parser.add_argument("--limit", type=int, default=0, help="only process the first N candidates")
    parser.add_argument("--dry-run", action="store_true", help="print statistics without writing")
    return build(parser.parse_args())


if __name__ == "__main__":
    raise SystemExit(main())
