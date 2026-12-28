"use client";

import { useTranslation } from "@/hooks/general/useTranslation";
import type { PronunciationNote } from "@/lib/recitation/matching/pronunciation";

type TranslatableNote = Pick<
  PronunciationNote,
  "errorClass" | "madd" | "expected" | "observed"
>;

export function PronunciationNoteLabel({
  note,
}: {
  note: TranslatableNote;
}) {
  const { t, language } = useTranslation();
  const numberFormat = new Intl.NumberFormat(
    language === "ar" ? "ar-EG" : "en-US",
    { maximumFractionDigits: 1 },
  );
  const label = t(`recitation.pronunciation.classes.${note.errorClass}`);

  if (note.madd) {
    const expected =
      note.madd.expected.min === note.madd.expected.max
        ? t("recitation.pronunciation.maddExpectedExact", {
            count: numberFormat.format(note.madd.expected.max),
          })
        : t("recitation.pronunciation.maddExpectedRange", {
            min: numberFormat.format(note.madd.expected.min),
            max: numberFormat.format(note.madd.expected.max),
          });
    const detailKey =
      note.madd.direction === "long"
        ? "recitation.pronunciation.maddDetailLong"
        : "recitation.pronunciation.maddDetailShort";

    return (
      <>
        {label}
        <span className="text-muted-foreground">
          {" — "}
          {t(detailKey, {
            held: numberFormat.format(note.madd.held),
            expected,
          })}
        </span>
      </>
    );
  }

  const detailGroup =
    note.errorClass === "tafkheem" ||
    note.errorClass === "ghunna" ||
    note.errorClass === "qalqalah"
      ? note.errorClass
      : null;

  if (detailGroup && note.expected && note.observed) {
    const expectedKey = `recitation.pronunciation.details.${detailGroup}.${note.expected}`;
    const observedKey = `recitation.pronunciation.details.${detailGroup}.${note.observed}`;
    const expected = t(expectedKey);
    const observed = t(observedKey);
    const expectedKnown = expected !== expectedKey;
    const observedKnown = observed !== observedKey;
    if (expectedKnown && observedKnown) {
      return (
        <>
          {label}
          <span className="text-muted-foreground">
            {" — "}
            {t("recitation.pronunciation.details.expectedObserved", {
              expected,
              observed,
            })}
          </span>
        </>
      );
    }
  }

  return <>{label}</>;
}
