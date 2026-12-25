import {
  calculateCreditCardCycle,
  formatCreditCardBillName,
} from '@domain/credit-card-cycle';

const dateParts = (value: Date) => ({
  year: value.getFullYear(),
  month: value.getMonth() + 1,
  day: value.getDate(),
});

describe('calculateCreditCardCycle', () => {
  const closingDay = 3;
  const dueDay = 10;

  it('puts a purchase before closing day on the statement that closes that month', () => {
    const cycle = calculateCreditCardCycle(
      new Date(2026, 2, 2, 15),
      closingDay,
      dueDay,
    );

    expect(dateParts(cycle.periodEnd)).toEqual({
      year: 2026,
      month: 3,
      day: 3,
    });
    expect(dateParts(cycle.dueDate)).toEqual({
      year: 2026,
      month: 3,
      day: 10,
    });
    expect(dateParts(cycle.periodStart)).toEqual({
      year: 2026,
      month: 2,
      day: 4,
    });
  });

  it('puts a purchase on the closing day on the next statement', () => {
    const cycle = calculateCreditCardCycle(
      new Date(2026, 2, 3, 9),
      closingDay,
      dueDay,
    );

    expect(dateParts(cycle.periodStart)).toEqual({
      year: 2026,
      month: 3,
      day: 4,
    });
    expect(dateParts(cycle.periodEnd)).toEqual({
      year: 2026,
      month: 4,
      day: 3,
    });
    expect(dateParts(cycle.dueDate)).toEqual({
      year: 2026,
      month: 4,
      day: 10,
    });
  });

  it('puts a purchase on a December closing day on the next year statement', () => {
    const cycle = calculateCreditCardCycle(new Date(2026, 11, 3), 3, 10);

    expect(dateParts(cycle.periodEnd)).toEqual({
      year: 2027,
      month: 1,
      day: 3,
    });
    expect(dateParts(cycle.dueDate)).toEqual({
      year: 2027,
      month: 1,
      day: 10,
    });
  });

  it('puts a purchase on a February closing day on the March statement', () => {
    const cycle = calculateCreditCardCycle(new Date(2026, 1, 28), 28, 10);

    expect(dateParts(cycle.periodStart)).toEqual({
      year: 2026,
      month: 3,
      day: 1,
    });
    expect(dateParts(cycle.periodEnd)).toEqual({
      year: 2026,
      month: 3,
      day: 28,
    });
    expect(dateParts(cycle.dueDate)).toEqual({
      year: 2026,
      month: 4,
      day: 10,
    });
  });

  it('keeps the day before the closing day on the current statement', () => {
    const cycle = calculateCreditCardCycle(new Date(2026, 1, 27), 28, 10);

    expect(dateParts(cycle.periodEnd)).toEqual({
      year: 2026,
      month: 2,
      day: 28,
    });
    expect(dateParts(cycle.dueDate)).toEqual({
      year: 2026,
      month: 3,
      day: 10,
    });
  });

  it('moves the due date two months ahead when due day equals closing day', () => {
    const cycle = calculateCreditCardCycle(new Date(2026, 2, 3), 3, 3);

    expect(dateParts(cycle.periodEnd)).toEqual({
      year: 2026,
      month: 4,
      day: 3,
    });
    expect(dateParts(cycle.dueDate)).toEqual({
      year: 2026,
      month: 5,
      day: 3,
    });
  });

  it('puts a purchase after closing day on the next statement', () => {
    const cycle = calculateCreditCardCycle(
      new Date(2026, 2, 4, 12),
      closingDay,
      dueDay,
    );

    expect(dateParts(cycle.periodEnd)).toEqual({
      year: 2026,
      month: 4,
      day: 3,
    });
    expect(dateParts(cycle.dueDate)).toEqual({
      year: 2026,
      month: 4,
      day: 10,
    });
    expect(dateParts(cycle.periodStart)).toEqual({
      year: 2026,
      month: 3,
      day: 4,
    });
  });

  it('moves due date to the month after closing when due day is on or before closing day', () => {
    const cycle = calculateCreditCardCycle(new Date(2026, 2, 26), 25, 10);

    expect(dateParts(cycle.periodEnd)).toEqual({
      year: 2026,
      month: 4,
      day: 25,
    });
    expect(dateParts(cycle.dueDate)).toEqual({
      year: 2026,
      month: 5,
      day: 10,
    });
  });

  it('overflows February when closing day is 31', () => {
    const cycle = calculateCreditCardCycle(new Date(2025, 1, 10), 31, 10);

    expect(dateParts(cycle.periodEnd)).toEqual({
      year: 2025,
      month: 3,
      day: 3,
    });
    expect(dateParts(cycle.dueDate)).toEqual({
      year: 2025,
      month: 4,
      day: 10,
    });
  });

  it('rolls a purchase on closing day 31 into the following statement', () => {
    const cycle = calculateCreditCardCycle(new Date(2025, 0, 31), 31, 10);

    expect(dateParts(cycle.periodStart)).toEqual({
      year: 2025,
      month: 3,
      day: 4,
    });
    expect(dateParts(cycle.periodEnd)).toEqual({
      year: 2025,
      month: 3,
      day: 3,
    });
  });

  it('crosses the year when the purchase is after December closing', () => {
    const cycle = calculateCreditCardCycle(new Date(2026, 11, 4), 3, 10);
    expect(dateParts(cycle.periodEnd)).toEqual({
      year: 2027,
      month: 1,
      day: 3,
    });
    expect(dateParts(cycle.dueDate)).toEqual({
      year: 2027,
      month: 1,
      day: 10,
    });
  });
});

describe('formatCreditCardBillName', () => {
  it('prefixes the account name', () => {
    expect(formatCreditCardBillName('Nubank')).toBe('Fatura Nubank');
  });
});
