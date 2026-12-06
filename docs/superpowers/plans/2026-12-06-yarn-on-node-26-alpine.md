# Yarn on Node 26 Alpine

**Goal:** Docker build of the API succeeds on `node:26-alpine`.

**Cause:** Official Node 26 Alpine no longer ships the `yarn` binary. `Dockerfile.prod` fails at `yarn install` (exit 127) in deploy.

**Fix:** Enable Corepack and activate Yarn 1.22.22 in every stage that runs `yarn`.

**QA:** Config only. Confirm `yarn` exists in a Node 26 Alpine image after the enable step. Existing unit/e2e suites unchanged.
