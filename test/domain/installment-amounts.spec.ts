import { splitInstallmentAmounts } from '@domain/installment-amounts';

describe('splitInstallmentAmounts', () => {
  it('splits an even total equally', () => {
    expect(splitInstallmentAmounts(300, 3)).toEqual([100, 100, 100]);
  });

  it('puts the remainder on the last installment', () => {
    expect(splitInstallmentAmounts(100, 3)).toEqual([33, 33, 34]);
  });

  it('returns the total when count is 1', () => {
    expect(splitInstallmentAmounts(250, 1)).toEqual([250]);
  });

  it('throws when count is not a positive integer', () => {
    expect(() => splitInstallmentAmounts(100, 0)).toThrow(
      'Installment count must be a positive integer',
    );
    expect(() => splitInstallmentAmounts(100, -1)).toThrow(
      'Installment count must be a positive integer',
    );
  });
});
