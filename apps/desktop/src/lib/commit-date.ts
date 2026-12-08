export type DualCalendarDate = {
  gregorian: string;
  jalali: string;
  /** Compact one-line: Gregorian · Jalali */
  compact: string;
  /** Longer detail line with weekday */
  detail: string;
};

const gregorianShort = new Intl.DateTimeFormat("en-GB", {
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

const gregorianDetail = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  year: "numeric",
  month: "long",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

const jalaliShort = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

const jalaliDetail = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  weekday: "long",
  year: "numeric",
  month: "long",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function formatDualCalendarDate(value: string): DualCalendarDate {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return {
      gregorian: value,
      jalali: value,
      compact: value,
      detail: value,
    };
  }

  const gregorian = gregorianShort.format(date);
  const jalali = jalaliShort.format(date);
  return {
    gregorian,
    jalali,
    compact: `${gregorian} · ${jalali}`,
    detail: `${gregorianDetail.format(date)} · ${jalaliDetail.format(date)}`,
  };
}
