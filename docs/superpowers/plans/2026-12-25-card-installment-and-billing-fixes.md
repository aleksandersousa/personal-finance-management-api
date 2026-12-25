# Card installment update and closing day fixes — API plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make `PUT /entries/:id` actually apply installment-count changes (à vista → N and N → 1) and move a purchase made on the card closing day into the next invoice.

**Architecture:** `DbUpdateEntryUseCase` gains two paths it currently ignores: an entry without `installmentGroupId` that receives `installmentCount > 1` becomes a new group via `createInstallmentGroup`, and a group that receives `installmentCount === 1` collapses to a single entry. `calculateCreditCardCycle` changes its closing-day comparison from `>` to `>=`, which flows through `assignCreditCardStatement` and `createInstallmentGroup` without further changes.

**Tech Stack:** NestJS, TypeORM, PostgreSQL schema `financial`, Jest.

**Spec:** This plan, section “Defeitos e decisões”.

## Defeitos e decisões

- **Defeito 1.** `DbUpdateEntryUseCase` only honors `installmentCount` inside `if (existingEntry.installmentGroupId)`. An à vista card purchase (`installmentGroupId === null`) ignores the field: the route answers 200 and nothing changes. Verified against the real use case with in-memory stubs: the entry returns with `installmentCount: null` and no group.
- **Decisão 1.1.** À vista → N recreates: the original entry is deleted, its statement goes through `deleteStatementIfEmpty`, and `createInstallmentGroup` creates N entries on consecutive OPEN statements.
- **Decisão 1.2.** N → 1 collapses: every group entry is deleted with the same `deleteStatementIfEmpty` treatment, then one entry is created with `installmentGroupId`, `installmentNumber` and `installmentCount` set to `null` and the group total as `amount`.
- **Decisão 1.3.** Both directions reuse the existing message `'Cannot change installment amount after a statement is paid'` when the entry or the group is paid, so `EntryController.isConflictError` keeps mapping it to 409.
- **Decisão 1.4.** `installmentCount` absent keeps today’s behavior in every path.
- **Defeito 3.** `closingOffset = day > closingDay ? 1 : 0` puts a purchase made on the closing day in the invoice that closes that same day. The user confirmed the rule must be the next invoice, so the comparison becomes `day >= closingDay`.

## Global Constraints

- Amounts are integer cents.
- `installmentCount` valid range is 1–36; 1 or omitted means à vista with null installment fields.
- Card purchases are expenses and cannot be recurring.
- Closing and due days are validated 1–28 by the account use cases; the domain helper is still tested with 31.
- No new npm dependencies.
- Jest coverage threshold 90% must not be lowered.
- TDD: failing test first, observed fail, minimal code, green suite.
- User-facing copy is not touched by this repo; product copy lives in the frontend.

## Review Focus

- A purchase made on the closing day must land in the invoice that closes the following month, including December → January rollover.
- A purchase made the day before the closing day must stay in the current invoice.
- À vista → N must not leave the original statement behind with a phantom entry, which would double the invoice total.
- N → 1 must write `null` into the three installment columns; omitting them leaves the old count in place and the UI keeps showing `3/3`.
- A paid statement must block both directions with 409, not 400.

## QA strategy

**Comportamentos observáveis**

- À vista → 3: three entries share one new `installmentGroupId`, numbers 1/2/3, count 3, amounts `[33, 33, 34]` for a 100 total, three distinct statement ids on consecutive OPEN invoices, original entry gone, returns installment 1, old statement deleted when empty.
- 3 → 1: one entry, `installmentGroupId`/`installmentNumber`/`installmentCount` all `null`, amount equals the group total, `statementId` from `assignCreditCardStatement` for the request `issueDate`, the three old entries gone.
- 3 → 5 (no regression): five entries, one new group id, split `[20, 20, 20, 20, 20]`, old entries gone.
- Paid group: structural change still throws `'Cannot change installment amount after a statement is paid'` and the entry count does not change; route answers 409.
- `installmentCount` absent on a non-card entry: in-place update, no creation, no deletion.
- À vista + `installmentCount: 1`: no creation, no deletion, `installmentGroupId`/`installmentCount` stay `null`.
- `PUT /entries/:id`: `installmentCount: 1` reaches `execute` and answers 200; absent reaches `execute` as `undefined`; `0` and `37` answer 400 without calling `execute`.
- Closing day: purchase on 2026-03-03 with card 3/10 resolves to `periodStart` 2026-03-04, `periodEnd` 2026-04-03, `dueDate` 2026-04-10, and the 2026-03-03 statement is not reused. 3x from that day lands on `periodEnd` 2026-04-03, 2026-05-03, 2026-06-03. 3x from 2026-03-02 keeps 2026-03-03, 2026-04-03, 2026-05-03.

**Arquivos de teste** (todos existentes; nenhum arquivo novo)

| Arquivo | Cobre |
|---|---|
| `test/domain/credit-card-cycle.spec.ts` | fechamento no dia, virada de ano, fechamento 28 em fevereiro, véspera, `dueDay === closingDay`, overflow de 31 |
| `test/data/usecases/entries/db-update-entry.usecase.spec.ts` | à vista → 3, 3 → 1, 3 → 5, fatura paga, count ausente, à vista com count 1 |
| `test/data/services/assign-credit-card-statement.spec.ts` | compra no fechamento usa a fatura de `periodEnd` 2026-04-03 |
| `test/data/usecases/entries/add-entry.spec.ts` | 3x a partir do dia do fechamento e regressão da véspera |
| `test/presentation/controllers/entry/entry.controller.e2e-spec.ts` | `installmentCount` 1, ausente, 0 e 37 |

`accountRepository`/`statementRepository` entram inline no padrão de `add-entry.spec.ts:344-378`; nenhum stub novo.

**Comandos:** `pnpm test`, `pnpm test:coverage`, `pnpm test:e2e`. Antes do PR: `pnpm test:all` e `pnpm test:coverage`.

**Como os 90% serão medidos:** `coverageThreshold.global` de 90 em statements, branches, functions e lines, aplicado por `pnpm test:coverage`. O piso não desce. O `>=` novo e o caminho à vista → grupo precisam de teste nos dois sentidos ou branches cai.

**Fica de fora:** refatorar o caminho de recriação dentro do grupo; mudar a criação à vista (`RemoteAddEntry` e a API continuam sem grupo); migração, entidade ou DTO novos; backfill de faturas já criadas; `DbDeleteEntryUseCase`; recorrência e notificação; fechamento 29..31 pela API.

**Riscos de regressão:** apenas `'puts a purchase on the closing day on the statement that closes that day'` em `credit-card-cycle.spec.ts` fixa a regra antiga e precisa ser reescrito. `'moves due date to the next month when due day is before closing day'`, `'overflows February when closing day is 31'`, os testes de grupo já existentes em `db-update-entry.usecase.spec.ts`, `add-entry.spec.ts` (todos em 2026-03-02) e as fixtures fixas de `assign-credit-card-statement.spec.ts` e dos specs de statement ficam intocados. `EntryController.isConflictError` só reconhece `'after a statement is paid'` e `'paid installment group'`: mensagem nova para fatura paga vira 400 em vez de 409.

---

### Task 1: Closing day belongs to the next invoice

**Files:**
- Modify: `src/domain/credit-card-cycle.ts:18`
- Test: `test/domain/credit-card-cycle.spec.ts`

**Interfaces:**
- Produces: `calculateCreditCardCycle(purchaseDate: Date, closingDay: number, dueDay: number): CreditCardCycle` unchanged in shape; only the boundary moves.

- [ ] **Step 1: Write the failing tests**

Rewrite `'puts a purchase on the closing day on the statement that closes that day'` as `'puts a purchase on the closing day on the next statement'`, and add the boundary cases:

```ts
it('puts a purchase on the closing day on the next statement', () => {
  const cycle = calculateCreditCardCycle(new Date(2026, 2, 3, 9), 3, 10);

  expect(dateParts(cycle.periodStart)).toEqual({ year: 2026, month: 3, day: 4 });
  expect(dateParts(cycle.periodEnd)).toEqual({ year: 2026, month: 4, day: 3 });
  expect(dateParts(cycle.dueDate)).toEqual({ year: 2026, month: 4, day: 10 });
});

it('puts a purchase on a December closing day on the next year statement', () => {
  const cycle = calculateCreditCardCycle(new Date(2026, 11, 3), 3, 10);

  expect(dateParts(cycle.periodEnd)).toEqual({ year: 2027, month: 1, day: 3 });
  expect(dateParts(cycle.dueDate)).toEqual({ year: 2027, month: 1, day: 10 });
});

it('puts a purchase on a February closing day on the March statement', () => {
  const cycle = calculateCreditCardCycle(new Date(2026, 1, 28), 28, 10);

  expect(dateParts(cycle.periodStart)).toEqual({ year: 2026, month: 3, day: 1 });
  expect(dateParts(cycle.periodEnd)).toEqual({ year: 2026, month: 3, day: 28 });
  expect(dateParts(cycle.dueDate)).toEqual({ year: 2026, month: 4, day: 10 });
});

it('keeps the day before the closing day on the current statement', () => {
  const cycle = calculateCreditCardCycle(new Date(2026, 1, 27), 28, 10);

  expect(dateParts(cycle.periodEnd)).toEqual({ year: 2026, month: 2, day: 28 });
  expect(dateParts(cycle.dueDate)).toEqual({ year: 2026, month: 3, day: 10 });
});

it('moves the due date two months ahead when due day equals closing day', () => {
  const cycle = calculateCreditCardCycle(new Date(2026, 2, 3), 3, 3);

  expect(dateParts(cycle.periodEnd)).toEqual({ year: 2026, month: 4, day: 3 });
  expect(dateParts(cycle.dueDate)).toEqual({ year: 2026, month: 5, day: 3 });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node scripts/test.js test/domain/credit-card-cycle`
Expected: FAIL — the closing-day cases report the same month instead of the next one.

- [ ] **Step 3: Change the boundary in `src/domain/credit-card-cycle.ts`**

Replace line 18 with:

```ts
  const closingOffset = day >= closingDay ? 1 : 0;
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `node scripts/test.js test/domain/credit-card-cycle`
Expected: PASS. `'moves due date to the next month when due day is before closing day'` and `'overflows February when closing day is 31'` must still pass untouched.

- [ ] **Step 5: Commit**

```bash
git add src/domain/credit-card-cycle.ts test/domain/credit-card-cycle.spec.ts
git commit -m "fix: send purchases made on the closing day to the next statement"
```

### Task 2: Statement assignment follows the new boundary

**Files:**
- Test: `test/data/services/assign-credit-card-statement.spec.ts`
- Test: `test/data/usecases/entries/add-entry.spec.ts`

**Interfaces:**
- Consumes: `calculateCreditCardCycle` from Task 1.
- Produces: nothing new; `assignCreditCardStatement` and `createInstallmentGroup` keep their signatures.

- [ ] **Step 1: Write the failing tests**

In `assign-credit-card-statement.spec.ts`, add a case whose fixture does not collide with `makeStatement()` (which is pinned to `periodEnd` 2026-03-03):

```ts
it('assigns a purchase made on the closing day to the next statement', async () => {
  const nextStatement = makeStatement({
    id: 'stmt-next',
    periodStart: new Date(2026, 2, 4, 12),
    periodEnd: new Date(2026, 3, 3, 12),
    dueDate: new Date(2026, 3, 10, 12),
  });
  accountRepository.findById.mockResolvedValue(makeAccount());
  statementRepository.findByAccountIdAndPeriodEnd.mockResolvedValue(null);
  statementRepository.create.mockResolvedValue(nextStatement);

  const result = await assignCreditCardStatement(
    accountRepository,
    statementRepository,
    'user-1',
    'acc-1',
    new Date(2026, 2, 3, 12),
  );

  expect(statementRepository.findByAccountIdAndPeriodEnd).toHaveBeenCalledWith(
    'acc-1',
    new Date(2026, 3, 3, 12),
  );
  expect(statementRepository.create).toHaveBeenCalledWith(
    expect.objectContaining({
      periodStart: new Date(2026, 2, 4, 12),
      periodEnd: new Date(2026, 3, 3, 12),
      dueDate: new Date(2026, 3, 10, 12),
    }),
  );
  expect(result.statementId).toBe('stmt-next');
});
```

In `add-entry.spec.ts`, add to the installment describe:

```ts
it('starts the group on the invoice after the closing day', async () => {
  // purchase on 2026-03-03 with a card that closes on day 3
  // expected periodEnd per installment: 2026-04-03, 2026-05-03, 2026-06-03
});

it('keeps a purchase made the day before the closing day on the current invoice', async () => {
  // purchase on 2026-03-02
  // expected periodEnd per installment: 2026-03-03, 2026-04-03, 2026-05-03
});
```

Assert on the `periodEnd` of every created statement, captured from the `statementRepository.create` mock.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node scripts/test.js test/data/services/assign-credit-card-statement test/data/usecases/entries/add-entry`
Expected: FAIL on the new closing-day cases; the day-before cases already pass.

- [ ] **Step 3: No production change expected**

Task 1 already moves both paths. If the closing-day case still fails, the cause is a second comparison, not this task: stop and report it instead of adding code.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `node scripts/test.js test/data/services/assign-credit-card-statement test/data/usecases/entries/add-entry`
Expected: PASS, including `'skips a paid statement and uses the next open cycle'`.

- [ ] **Step 5: Commit**

```bash
git add test/data/services/assign-credit-card-statement.spec.ts test/data/usecases/entries/add-entry.spec.ts
git commit -m "test: pin statement assignment on the closing day"
```

### Task 3: À vista card purchase becomes an installment group

**Files:**
- Modify: `src/data/usecases/db-update-entry.usecase.ts` (after the category validation block, before `const previousStatementId`)
- Test: `test/data/usecases/entries/db-update-entry.usecase.spec.ts`

**Interfaces:**
- Consumes: `createInstallmentGroup`, `deleteStatementIfEmpty`, `assignCreditCardStatement` (already imported in this file).
- Produces: `DbUpdateEntryUseCase.execute` returns installment 1 when it converts an entry into a group.

- [ ] **Step 1: Write the failing test**

Seed one à vista entry with `installmentGroupId: null`, `installmentNumber: null`, `installmentCount: null`, `statementId: 'stmt-old'`, `accountId: 'acc-1'`, an EXPENSE category, `amount: 10000`, and an `accountRepository`/`statementRepository` pair inline in the style of `add-entry.spec.ts:344-378`. Then:

```ts
it('converts an à vista card purchase into a group when the count grows', async () => {
  const result = await useCase.execute(
    MockEntryFactory.createUpdateRequest({
      id: 'entry-1',
      userId: user.id,
      categoryId: category.id,
      description: 'Notebook',
      amount: 10000,
      issueDate: new Date(2026, 11, 1, 12),
      dueDate: new Date(2026, 11, 10, 12),
      recurrenceId: null,
      accountId: 'acc-1',
      installmentCount: 3,
    }),
  );

  const entries = await entryRepository.findByUserId(user.id);
  expect(entries).toHaveLength(3);
  expect(entries.map(item => item.installmentNumber)).toEqual([1, 2, 3]);
  expect(entries.every(item => item.installmentCount === 3)).toBe(true);
  expect(new Set(entries.map(item => item.installmentGroupId)).size).toBe(1);
  expect(entries.map(item => item.amount).sort((a, b) => a - b)).toEqual([
    3333, 3333, 3334,
  ]);
  expect(new Set(entries.map(item => item.statementId)).size).toBe(3);
  expect(entryRepository.hasEntry('entry-1')).toBe(false);
  expect(result.installmentNumber).toBe(1);
});
```

Add two guards in the same describe:

```ts
it('rejects growing a paid à vista purchase into a group', async () => {
  // entry seeded with isPaid: true
  // expects 'Cannot change installment amount after a statement is paid'
  // and entryRepository.getCount() unchanged
});

it('leaves an à vista purchase untouched when the count stays 1', async () => {
  // installmentCount: 1
  // expects installmentGroupId null, installmentCount null, getCount() === 1
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node scripts/test.js test/data/usecases/entries/db-update-entry`
Expected: FAIL — one entry remains, `installmentNumber` is null, `hasEntry('entry-1')` is true.

- [ ] **Step 3: Implement the conversion**

In `src/data/usecases/db-update-entry.usecase.ts`, right after the category validation block and before `const previousStatementId`, add:

```ts
    if (
      request.installmentCount !== undefined &&
      request.installmentCount !== null &&
      request.installmentCount > 1
    ) {
      const accountId = request.accountId ?? existingEntry.accountId;
      if (!accountId || !this.accountRepository || !this.statementRepository) {
        throw new Error('Credit card accounts are not available');
      }
      if (categoryType !== 'EXPENSE') {
        throw new Error('Credit card purchases must be expenses');
      }
      if (existingEntry.isPaid) {
        throw new Error(
          'Cannot change installment amount after a statement is paid',
        );
      }
      const previousStatementId = existingEntry.statementId ?? null;
      await this.entryRepository.delete(request.id);
      await deleteStatementIfEmpty(this.statementRepository, previousStatementId);
      return createInstallmentGroup({
        entryRepository: this.entryRepository,
        accountRepository: this.accountRepository,
        statementRepository: this.statementRepository,
        userId: request.userId,
        accountId,
        description: request.description,
        amount: request.amount,
        categoryId: request.categoryId,
        issueDate: request.issueDate,
        installmentCount: request.installmentCount,
      });
    }
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `node scripts/test.js test/data/usecases/entries/db-update-entry`
Expected: PASS. The existing single-entry card test and the four group tests must still pass.

- [ ] **Step 5: Commit**

```bash
git add src/data/usecases/db-update-entry.usecase.ts test/data/usecases/entries/db-update-entry.usecase.spec.ts
git commit -m "fix: turn an à vista card purchase into a group on update"
```

### Task 4: A group collapses back to one entry

**Files:**
- Modify: `src/data/usecases/db-update-entry.usecase.ts` (inside the `if (existingEntry.installmentGroupId)` block, after the paid guard)
- Test: `test/data/usecases/entries/db-update-entry.usecase.spec.ts`

**Interfaces:**
- Consumes: `assignCreditCardStatement`, `deleteStatementIfEmpty`, `this.entryRepository.create`.
- Produces: `execute` returns the new single entry with `installmentGroupId`, `installmentNumber` and `installmentCount` equal to `null`.

- [ ] **Step 1: Write the failing test**

Seed a 3-installment group with `amount: 3333/3333/3334`, all `isPaid: false`, and request `installmentCount: 1` with `amount: 3333` (the parcela the form shows):

```ts
it('collapses a group into a single entry when the count reaches 1', async () => {
  const result = await useCase.execute(
    MockEntryFactory.createUpdateRequest({
      id: 'inst-1',
      userId: user.id,
      categoryId: category.id,
      description: 'Notebook',
      amount: 3333,
      issueDate: new Date(2026, 11, 1, 12),
      dueDate: new Date(2026, 11, 10, 12),
      recurrenceId: null,
      accountId: 'acc-1',
      installmentCount: 1,
    }),
  );

  const entries = await entryRepository.findByUserId(user.id);
  expect(entries).toHaveLength(1);
  expect(entries[0]).toMatchObject({
    amount: 10000,
    installmentGroupId: null,
    installmentNumber: null,
    installmentCount: null,
  });
  expect(entries[0].statementId).toBe('stmt-1');
  expect(result.installmentCount).toBeNull();
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node scripts/test.js test/data/usecases/entries/db-update-entry`
Expected: FAIL — three entries remain and `installmentCount` is 3.

- [ ] **Step 3: Implement the collapse**

Inside `if (existingEntry.installmentGroupId)`, after the `structuralChange && group.some(item => item.isPaid)` guard and before the `structuralChange && nextCount !== group.length` block, add:

```ts
      if (structuralChange && nextCount === 1) {
        const accountId = request.accountId ?? existingEntry.accountId;
        if (!accountId || !this.accountRepository || !this.statementRepository) {
          throw new Error('Credit card accounts are not available');
        }
        for (const item of group) {
          const statementId = item.statementId;
          await this.entryRepository.delete(item.id);
          await deleteStatementIfEmpty(this.statementRepository, statementId);
        }
        const assigned = await assignCreditCardStatement(
          this.accountRepository,
          this.statementRepository,
          request.userId,
          accountId,
          issueDate,
        );
        return this.entryRepository.create({
          userId: request.userId,
          description: request.description.trim(),
          amount: nextTotal,
          issueDate: request.issueDate,
          dueDate: new Date(assigned.dueDate),
          recurrenceId: null,
          categoryId: request.categoryId,
          statementId: assigned.statementId,
          installmentGroupId: null,
          installmentNumber: null,
          installmentCount: null,
        });
      }
```

`nextTotal` is the value already computed above (`request.amount === existingEntry.amount ? total : request.amount`), so the parcela amount the form sends resolves back to the group total.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `node scripts/test.js test/data/usecases/entries/db-update-entry`
Expected: PASS, including `'rejects changing installment totals after a statement is paid'` and `'does not resplit when the request amount is this parcela'`.

- [ ] **Step 5: Commit**

```bash
git add src/data/usecases/db-update-entry.usecase.ts test/data/usecases/entries/db-update-entry.usecase.spec.ts
git commit -m "fix: collapse an installment group when the count returns to one"
```

### Task 5: Route keeps the 409 mapping and forwards count 1

**Files:**
- Test: `test/presentation/controllers/entry/entry.controller.e2e-spec.ts`

**Interfaces:**
- Consumes: `DbUpdateEntryUseCase` messages from Tasks 3 and 4.
- Produces: nothing new.

- [ ] **Step 1: Write the failing tests**

Inside the existing `describe('PUT /entries/:id')`:

```ts
it('forwards installmentCount 1 to the use case', async () => {
  // send installmentCount: 1
  // expect 200 and execute called with objectContaining({ installmentCount: 1 })
});

it('omits installmentCount when the body does not carry it', async () => {
  // expect 200 and execute called with installmentCount: undefined
});

it('rejects installmentCount outside 1..36', async () => {
  // send 0 and 37 in two requests
  // expect 400 for both and execute not called
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node scripts/test.js --e2e test/presentation/controllers/entry/entry.controller.e2e-spec`
Expected: FAIL on the assertions that `execute` receives `installmentCount: 1` or `undefined` in the expected shape.

- [ ] **Step 3: No production change expected**

`UpdateEntryDto` already declares `@IsOptional() @IsInt() @Min(1) @Max(36)` on `installmentCount`, and the controller already forwards `updateEntryDto.installmentCount`. If a case fails, fix the assertion to match the existing contract instead of changing the DTO.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `node scripts/test.js --e2e test/presentation/controllers/entry/entry.controller.e2e-spec`
Expected: PASS, including `'returns 409 when installment amount cannot change after a paid statement'`.

- [ ] **Step 5: Commit**

```bash
git add test/presentation/controllers/entry/entry.controller.e2e-spec.ts
git commit -m "test: cover installmentCount forwarding on update"
```

### Task 6: Verify the whole suite

- [ ] **Step 1: Run unit and e2e suites**

Run: `pnpm test:all`
Expected: PASS.

- [ ] **Step 2: Run coverage**

Run: `pnpm test:coverage`
Expected: PASS with statements, branches, functions and lines at or above 90.

- [ ] **Step 3: Lint**

Run: `pnpm lint`
Expected: PASS.
