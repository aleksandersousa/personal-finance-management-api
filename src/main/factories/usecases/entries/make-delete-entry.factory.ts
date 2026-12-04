import type { EntryRepository, StatementRepository } from '@/data/protocols';
import { DbDeleteEntryUseCase } from '@/data/usecases';
import type { CancelNotificationUseCase } from '@domain/usecases/cancel-notification.usecase';

export const makeDeleteEntryFactory = (
  entryRepository: EntryRepository,
  cancelNotificationUseCase?: CancelNotificationUseCase,
  statementRepository?: StatementRepository,
) => {
  return new DbDeleteEntryUseCase(
    entryRepository,
    cancelNotificationUseCase,
    statementRepository,
  );
};
