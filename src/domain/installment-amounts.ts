export const splitInstallmentAmounts = (
  totalCents: number,
  count: number,
): number[] => {
  if (!Number.isInteger(count) || count < 1) {
    throw new Error('Installment count must be a positive integer');
  }

  const base = Math.floor(totalCents / count);
  const remainder = totalCents - base * count;
  return Array.from({ length: count }, (_, index) =>
    index === count - 1 ? base + remainder : base,
  );
};
