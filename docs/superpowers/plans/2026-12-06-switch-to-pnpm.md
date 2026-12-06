# Switch API from Yarn to pnpm

**Goal:** Install and run the API with pnpm so Node 26 Alpine images no longer depend on Yarn.

**Fix:** `packageManager` pnpm@12.26.0, `pnpm-lock.yaml`, Docker `npm install -g pnpm@12.26.0`, CI `pnpm/action-setup`.

**QA:** Config. Verify `pnpm test:all` and `pnpm test:coverage`. No new production tests.
