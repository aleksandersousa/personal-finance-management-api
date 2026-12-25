export interface CreditCardCycle {
  periodStart: Date;
  periodEnd: Date;
  dueDate: Date;
}

const atNoon = (year: number, monthIndex: number, day: number) =>
  new Date(year, monthIndex, day, 12, 0, 0, 0);

export const calculateCreditCardCycle = (
  purchaseDate: Date,
  closingDay: number,
  dueDay: number,
): CreditCardCycle => {
  const year = purchaseDate.getFullYear();
  const month = purchaseDate.getMonth();
  const day = purchaseDate.getDate();
  const closingOffset = day >= closingDay ? 1 : 0;
  const periodEnd = atNoon(year, month + closingOffset, closingDay);
  const previousClose = atNoon(
    periodEnd.getFullYear(),
    periodEnd.getMonth() - 1,
    closingDay,
  );
  const periodStart = new Date(previousClose);
  periodStart.setDate(periodStart.getDate() + 1);
  periodStart.setHours(12, 0, 0, 0);
  const dueOffset = dueDay <= closingDay ? 1 : 0;
  const dueDate = atNoon(
    periodEnd.getFullYear(),
    periodEnd.getMonth() + dueOffset,
    dueDay,
  );

  return { periodStart, periodEnd, dueDate };
};

export const formatCreditCardBillName = (accountName: string) =>
  `Fatura ${accountName}`;
