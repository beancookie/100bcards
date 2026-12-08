# Local datasets

Large raw datasets used to build the card data. They are **not** committed; only
this README is tracked. `data-src/` holds the generated authoring inputs that are
committed, and `src/data/cards.bin` is the packed runtime file.

| File | Dataset | Source / licence |
| --- | --- | --- |
| `english_wikipedia_people_0.ndjson` … `english_wikipedia_people_3.ndjson` | English Wikipedia People Dataset (one JSON record per article, split into four shards) | English Wikipedia, CC BY-SA 3.0; Wikidata identifiers are CC0 1.0 |
| `cbdb.db` | 中國歷代人物傳記資料庫 / China Biographical Database (CBDB) SQLite snapshot | CBDB Project, Harvard University, CC BY-NC-SA 4.0 |

## Rebuilding

```bash
# English Wikipedia people -> data-src/world_people.jsonl + meta
python scripts/build_world_people.py

# CBDB SQLite -> data-src/cbdb.jsonl (only when the snapshot changes)
python -m pip install opencc-python-reimplemented
python scripts/build_cbdb.py --db datasets/cbdb.db --out data-src/cbdb.jsonl

# Pack both into src/data/cards.bin
node scripts/pack_cards.mjs
node scripts/check_cards.mjs
```

`english_wikipedia_people_*.ndjson` is streamed, never loaded whole, so the
20 GB size stays out of memory. See `data-src/README.md` for the committed
intermediate files and their licences.
