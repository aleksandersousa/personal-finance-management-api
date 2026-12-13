# Credit Card Installments Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create a credit-card purchase as N installment entries on consecutive OPEN statements, with paid status derived from each statement.

**Architecture:** Domain helper splits cents; `assignCreditCardStatement` skips PAID cycles; `DbAddEntryUseCase` creates a group of entries sharing `installmentGroupId`. Statement pay remains the only pay path.

**Tech Stack:** NestJS, TypeORM, PostgreSQL schema `financial`, Jest.

**Spec:** Workspace plan “Parcelamento em cartão de crédito” (approved).

## Global Constraints

- Amounts are integer cents.
- `installmentCount` 2–36 only with `accountId`; 1 or omitted = à vista (null installment fields).
- Incompatible with recurrence.
- No new npm dependencies.
- Jest coverage threshold 90% must not be lowered.
- TDD: failing test first, observed fail, minimal code.

## Review Focus

- Remainder cents land on the last installment so the sum equals the purchase total.
- First installment must not attach to a PAID statement (advance months until OPEN or create).
- Individual installment pay stays forbidden.
- Deleting a group must not remove entries on PAID statements.
- Updating amount/count after any PAID statement in the group must fail.

## QA strategy

Observable: N entries, same group id, consecutive cycles, sum = total, `isPaid` from statement, 1x unchanged.

Unit: `test/domain/installment-amounts.spec.ts`, assign helper, add/update/delete specs.

Route: `test/presentation/controllers/entry/*.e2e-spec.ts` and statement e2e; Nest TestingModule + supertest; exact status/body.

Commands: `pnpm test`, `pnpm test:e2e`, `pnpm test:all`, `pnpm test:coverage`.

Out: interest, card limit, paying a parcela alone, changing closing/due of existing statements.

---

### Task 1: Split amounts

**Files:**
- Create: `src/domain/installment-amounts.ts`
- Test: `test/domain/installment-amounts.spec.ts`

**Interfaces:**
- Produces: `splitInstallmentAmounts(totalCents: number, count: number): number[]`

- [ ] Write failing tests: 300/3 → [100,100,100]; 100/3 → [33,33,34]; 1x → [total]; count ≤ 0 throws
- [ ] Implement `splitInstallmentAmounts`
- [ ] Run `pnpm test test/domain/installment-amounts.spec.ts` (via project test runner)
- [ ] Commit `feat: split credit card installment amounts`

### Task 2: Assign cycle skipping PAID

**Files:**
- Modify: `src/data/services/assign-credit-card-statement.ts`
- Test: `test/data/services/assign-credit-card-statement.spec.ts`

- [ ] Failing test: existing PAID statement for cycle → creates/reuses next OPEN
- [ ] Implement skip-PAID loop
- [ ] Commit `feat: skip paid statements when assigning purchases`

### Task 3: Persistence fields

**Files:**
- Create: `src/infra/db/typeorm/migrations/1774000000000-AddEntryInstallments.ts`
- Modify: entity, `CreateEntryData`, `EntryModel`, `StatementPurchase`, DTOs, TypeORM map, stub

- [ ] Migration nullable `installment_group_id` uuid, `installment_number` int, `installment_count` int + index on group id
- [ ] Map fields through repository and DTOs
- [ ] Commit `feat: persist installment metadata on entries`

### Task 4: Create installments

**Files:**
- Modify: `src/domain/usecases/add-entry.usecase.ts`, `src/data/usecases/db-add-entry.usecase.ts`, `src/presentation/controllers/entry.controller.ts`, `src/presentation/dtos/entries/create-entry.dto.ts`
- Test: `test/data/usecases/entries/add-entry.spec.ts`, entry controller e2e

- [ ] `AddEntryRequest.installmentCount?: number`
- [ ] 3x creates 3 entries, same group, consecutive statements, returns 1/3
- [ ] 1x leaves installment fields null
- [ ] recurrence + installments throws
- [ ] count without accountId throws
- [ ] POST forwards `installmentCount`
- [ ] Commit `feat: create credit card purchase installments`

### Task 5: Update and delete groups

**Files:**
- Modify: update/delete use cases, `UpdateEntryRequest`, `findByInstallmentGroupId` on repository
- Test: `test/data/usecases/entries/db-update-entry.usecase.spec.ts`, `db-delete-entry.usecase.spec.ts`, controller e2e

- [ ] Description/category copy to the whole OPEN+PAID group
- [ ] Amount/count recreate only if all OPEN; else throw (HTTP 409)
- [ ] Delete OPEN installments only; all PAID → throw (HTTP 409)
- [ ] Commit `feat: update and delete installment groups`

### Task 6: Statement payload

**Files:**
- Modify: statement model, DTO, TypeORM statement repository
- Test: statement e2e + repository spec if needed

- [ ] Purchases include `installmentNumber`, `installmentCount`, `isPaid` (statement status)
- [ ] Commit `feat: expose installment fields on statements`

### Task 7: Verify

- [ ] `pnpm test:all` and `pnpm test:coverage`
