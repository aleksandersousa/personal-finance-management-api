export const shiftDateToMonth = (
  sourceDate: Date,
  year: number,
  monthIndex: number,
): Date => {
  const maxDay = new Date(year, monthIndex + 1, 0).getDate();
  const day = Math.min(sourceDate.getDate(), maxDay);

  return new Date(
    year,
    monthIndex,
    day,
    sourceDate.getHours(),
    sourceDate.getMinutes(),
    sourceDate.getSeconds(),
    sourceDate.getMilliseconds(),
  );
};

const incomeType = (entry: {
  category?: { type?: string } | null;
  entryType?: string;
}) => entry.category?.type ?? entry.entryType;

const dueCalendarDate = (dueDate: Date) =>
  new Date(
    dueDate.getUTCFullYear(),
    dueDate.getUTCMonth(),
    dueDate.getUTCDate(),
  );

export const isIncomeCredited = (
  entry: {
    recurrenceId?: string | null;
    dueDate: Date;
    category?: { type?: string } | null;
    entryType?: string;
  },
  now: Date = new Date(),
): boolean => {
  if (incomeType(entry) !== 'INCOME') {
    return false;
  }
  if (!entry.recurrenceId) {
    return true;
  }

  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  return dueCalendarDate(entry.dueDate).getTime() <= today.getTime();
};

export const latestByRecurrence = <
  T extends { id: string; recurrenceId?: string | null; dueDate: Date },
>(
  entries: T[],
): T[] => {
  const latest = new Map<string, T>();
  for (const entry of entries) {
    const key = entry.recurrenceId ?? entry.id;
    const current = latest.get(key);
    if (!current || entry.dueDate.getTime() >= current.dueDate.getTime()) {
      latest.set(key, entry);
    }
  }
  return [...latest.values()];
};

export const pendingRecurringIncomeAmount = (
  entries: Array<{
    amount: number;
    dueDate: Date;
    recurrenceId?: string | null;
    category?: { type?: string } | null;
    entryType?: string;
  }>,
  now: Date = new Date(),
): number => {
  const startOfNextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);

  return entries.reduce((sum, entry) => {
    if (!entry.recurrenceId || incomeType(entry) !== 'INCOME') {
      return sum;
    }
    if (isIncomeCredited(entry, now)) {
      return sum;
    }
    if (dueCalendarDate(entry.dueDate) >= startOfNextMonth) {
      return sum;
    }
    return sum + entry.amount;
  }, 0);
};
