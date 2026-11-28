# Local Quran layout sources

These two source files are **not tracked in Git** because they are large and
remain the property of their publishers. Keep them in this directory when you
regenerate the layout.

| File | Source | Download |
|---|---|---|
| `qpc-v2-15-lines.db` | QUL KFGQPC V2 mushaf layout, resource 10 (SQLite) | https://qul.tarteel.ai/resources/mushaf-layout/10 |
| `qpc-v2.json` | QUL QPC V2 glyph word-by-word data, resource 61 (JSON) | https://qul.tarteel.ai/resources/quran-script/61 |

Expected paths:

```text
data/layout/qpc-v2-15-lines.db
data/layout/qpc-v2.json
```

## What needs them

Only a full layout regeneration needs these files:

```bash
npm run build:quran-layout
```

Without them it stops immediately with a missing-source error and the download
links above.

The following do **not** need them:

```bash
npm run check
npm run check:quran-layout
npm run test
npm run build
npm run build:quran-layout:rehash
```

`--rehash` only rewrites the version fields of the committed layout when the
build logic changed; it never reads the QUL source files.

## License

See `THIRD_PARTY_LICENSES.md` for the Quran Foundation, QUL/Tarteel, and KFGQPC
attribution. Do not redistribute these source files as standalone assets.
