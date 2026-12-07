# ADR 001 Web Core foundation

Accepted for implementation by PM on 2026-12-04. Keep the existing static ES-module web application. Downloadable Windows/Linux work is deferred until web completion and PM review.

## Implemented boundary

`dist/core/core.js` is DOM/storage independent. API version 1 supports trusted bundled manifests, dependency ordering/cycle detection, serialized lifecycle transitions, rollback of newly activated dependencies, owner-scoped services/commands/events, capability guards and diagnostics. Core cannot be disabled or removed. Lifecycle failures release registrations even when cleanup hooks throw. Reusing an expired context fails.

`core.d.ts` describes the public API. Dependencies currently use exact module IDs, not semver ranges. Loading is explicit registration, not arbitrary entry URLs or activation events. These advanced manifest fields and untrusted third-party installation remain deferred. Guards in the same JavaScript realm are not a security sandbox.

`bootstrap.js` bridges the existing workspace, workbench and runner into services/commands. Existing UI setup still owns its DOM handlers; it has not been migrated to fully unloadable feature modules. The UI therefore keeps the web bridge mandatory and offers only the bundled demo module lifecycle. Demo installation is session-only and resets on reload.

Core failure is reported and leaves existing editing available. Language-pack restoration now ignores malformed stored structures without overwriting the original saved string. No storage-engine migration is included.

## Verification

Run `node --test tests/*.test.mjs`. Browser inspection confirmed Core/web activation and demo install, deactivate, reactivate, remove and existing editor/preview remaining visible. Production CDN Python/C execution and full cross-browser regression are not part of this foundation gate.

## PM review

Open module management; install the demo, check response, deactivate (response disabled), reactivate and remove. Check that existing documents remain available. After approval proceed to the independent Perspective Manager. Download artifacts were deliberately not regenerated.
