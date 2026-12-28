# Third-Party Licenses

This project is MIT licensed. The essential third-party notices are below.

## Icons

- **Tabler Icons** — `@tabler/icons-react@3.53.0` — MIT — Copyright (c) 2020-2026 Paweł Kuna.

## Fonts

- **Kufam** — SIL OFL 1.1 — Copyright 2019 The Kufam Project Authors.
- **Amiri Quran** — SIL OFL 1.1 — Copyright 2010-2022 The Amiri Quran Project Authors.
- **Quran page fonts** and **surah-name font** — Quran Foundation font terms.

Quran font credit:

> Quran fonts provided by [Quran Foundation](https://quran.foundation/).

The Quran fonts may be used only as an integrated part of the application, not
redistributed as a standalone font package.

## Images

- `logo.png`, `og-image.png`, and the PWA icons are
  project-generated. The Muslim APP brand mark is original project artwork.
- `kaaba.png` comes from Flaticon: **“Kaaba free icon” by rizky maulidhani**,
  from the **Ramadan And Muslim** pack, style **Rizky Maulidhani Color Fill**.
  It is used as a small functional Qibla image, not as the main element of a
  product. The free Flaticon license requires attribution; a premium license
  removes that requirement.

Flaticon terms: do not redistribute or resell the icon as a standalone asset.

## Dependencies

Most runtime and development dependencies are MIT or ISC.

Notable exceptions:

- `class-variance-authority` and `@swc/helpers` — Apache-2.0
- `caniuse-lite` — CC-BY-4.0
- `sharp` / `@img/sharp-*` — Apache-2.0 and LGPL-3.0-or-later (server-side only)
- Playwright and TypeScript — Apache-2.0 (development only)
- `@axe-core/playwright` — MPL-2.0 (development only)

Full license texts remain available in each package’s repository and
`node_modules`.

## Third-party Quran assets

The license for this project applies only to its own code. It does not apply to
the assets below, which remain the property of their respective owners.

- Quran page fonts (QCF V2), `public/fonts/pages/`:
  © King Fahd Glorious Quran Printing Complex (KFGQPC), Madinah.
  https://qurancomplex.gov.sa
  Used unmodified. Not for sale.
- Mushaf layout, KFGQPC V2 (1421H print), `data/layout/`:
  from the Quranic Universal Library (QUL) by Tarteel.
  https://qul.tarteel.ai/resources/mushaf-layout/10
  Not tracked in Git; download it locally before regenerating the layout.
- QPC V2 Glyph word-by-word data, `data/layout/`:
  from QUL by Tarteel.
  https://qul.tarteel.ai/resources/quran-script/61
  Not tracked in Git; download it locally before regenerating the layout.
- Word-level Uthmani text, character types, juz ranges, and the source word
  boundaries used to derive `logical_word_key`:
  fetched at build time from the Quran.com API by Quran Foundation.
  https://api.quran.com
  The API responses are not stored as source data in this repository; only the
  derived layout JSON is committed. Regenerating the layout therefore requires
  network access to the Quran.com API. The committed layout, including
  `logical_word_key`, is sufficient to run the app offline.
- Per-ayah recitation audio, `public/data/listenQuran/durations/everyayah/`:
  from EveryAyah (https://everyayah.com/), served from the EveryAyah CDN.
  The audio files are streamed from `www.everyayah.com` and are not stored or
  redistributed in this repository. The committed JSON files contain only
  durations, byte sizes, and checksums derived from those files. Each recitation
  remains the property of its respective reciter and publisher; verify the
  EveryAyah terms before any redistribution or commercial use.
- Full-surah recitation audio, `public/data/listenQuran/mp3quran-catalog.json`:
  from mp3Quran (https://mp3quran.net/), streamed from `cdn.mp3quran.net` and
  `server*.mp3quran.net`. The audio files are not stored or redistributed in this
  repository; the committed catalogue contains only reciter names, rewayat,
  styles, and the list of available surahs. Recitations remain the property of
  their respective reciters and publishers; verify the mp3Quran terms before any
  redistribution or commercial use.

Files generated from this data are covered by the same notice.
This repository grants no rights to these assets.

## Data and API sources

- **Quran.com API (Quran Foundation)** - `https://api.quran.com/api/v4` -
  chapters, verses, and translations. `data/searchQuran/quran-index.json` is
  derived from Quran.com v4 API data for local search/reading. Use is subject to
  Quran Foundation's API terms and attribution requirements.
- **Quran.com / Quran Foundation word-by-word audio** -
  `https://audio.qurancdn.com/wbw/` - individual word recitations by Mishary
  Rashid Alafasy, streamed on user request from the Quran Foundation CDN and
  not stored, bundled, or rehosted in this repository. Use is subject to the
  Quran Foundation Developer Terms. Quran data provided by
  [Quran Foundation](https://quran.foundation/).
- **AlQuran Cloud / Islamic Network** - `https://api.alquran.cloud/v1` and
  `https://cdn.islamic.network` - translation editions and audio. Audio is
  streamed from the provider CDN and is not stored in this repository. Use is
  subject to the providers' terms.
- **Aladhan API** - `https://api.aladhan.com/v1` - the 99 Names dataset
  (`data/namesOfAllah/names.json`, from the `asmaAlHusna` endpoint) and the
  golden prayer-time fixture (`tests/fixtures/prayerTimes.golden.json`, generated
  once from the timings endpoint). Prayer times are calculated locally at
  runtime and Aladhan is not called for them. Use is subject to Aladhan's terms
  and attribution guidance.
- **Hadith API** - `https://hadithapi.com/api` - `data/hadith/chapters.json` and
  book/chapter/hadith data. Use is subject to hadithapi.com terms; the API key
  is server-only and not committed.
- **Quran Tafseer API** - `http://api.quran-tafseer.com` - Arabic tafseer
  proxied server-side and not stored in this repository. Use is subject to the
  provider's terms.
- **Live radio streams** - mp3quran.net and qurango.net. Stream URLs only;
  audio is not stored or redistributed. Each station remains the property of
  its respective broadcaster/operator.
- **Reciter metadata** - `data/audio/reciter-registry.json`,
  `data/audio/mp3quran-index.json`, and
  `public/data/listenQuran/mp3quran-catalog.json` are derived from EveryAyah,
  mp3Quran, and radio catalog metadata. No audio is stored in these files.
- **Daily curated content** - `data/daily/ayah-of-the-day.json`,
  `hadith-of-the-day.json`, and `zekr-of-the-day.json` are curated from the
  Quran, hadith, and project-maintained azkar data and carry the same notices.

## Recitation assets

The on-device recitation feature uses:

- **Tilawa** (`@tilawa/core@2.5.1`) — MIT — code. https://github.com/yazinsai/tilawa
- **Tilawa v3 tracker weights**
  (`tilawa-v3-full-c16-l256-int8@1`,
  `tilawa-v3-lite-c16-l256-int8@1`) and **Tilawa v5 pronunciation/tajweed
  verifier** (`tilawa-v5-word-microscope-int8@1`) — MIT, per the package
  `NOTICE.md`. Credit “Tilawa (tilawa.dev)” and keep the training-source
  notices in Tilawa’s `NOTICE.md`, including training sources under CC BY 4.0
  and other permissive licences. Use the full notice text shipped next to the
  assets.
- **Tilawa reference** (`ref-v3.json`) — MIT; derived from Tanzil Uthmani text.
  Credit Tanzil (https://tanzil.net/) and keep the text verbatim.
- **ONNX Runtime Web** (`onnxruntime-web@1.30.0`) — MIT.
- **ONNX Runtime Node** (`onnxruntime-node@1.30.0`, development only) — MIT.

The model weights are redistributed unmodified (int8). The package `NOTICE.md`
separately covers the v2 and 1.0 weights. The 0.x Quran-Lab NPL-1.2 artefacts
are not used.

Full notices are also written to `public/tilawa/v3/NOTICE.md` by
`scripts/recitation/fetch-assets.mjs`.

