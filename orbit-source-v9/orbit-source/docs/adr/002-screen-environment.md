# Screen environment review 2026-12-05

## Delivered

DOM-independent PerspectiveManager with five preset environments, versioned local storage, per-environment view order/visibility/ratio/maximization, validated atomic JSON import, export and reset. Registered as the perspective service in Core. Existing editor elements stay mounted when layouts change. Non-design environment switches no longer reload the preview. Design-mode transitions retain existing preview-render behavior.

GUI: distinct panel headers, maximum/restore, hide and bottom restore bar, header drag reordering, button-based order editing, width ratio setting, Ctrl+M and Escape, desktop grid and narrow-screen stacked panels. The existing hierarchy remains available. Existing workspace files and download package are unchanged.

## Verification

Run `node --test tests/*.test.mjs` (34 tests) and `node --check` on JavaScript files. Browser QA confirmed initial UI, persistent maximized editor from a previous tab, restore, preview hide/restore, order change, debug preset and unchanged current editor content. JSON invalid-data and storage failures are covered at model level. Actual mobile devices, file chooser roundtrip and drag gestures have not been fully tested.

## Remaining scope

This is the first Workbench slice, not completion of the full roadmap Workbench gate. Layout uses a bounded four-view grid/order model, not arbitrary nested Split/Tab trees. Dynamic view registration, user-named custom presets, tab docking and layout undo remain. External extension module unload and desktop packaging remain deferred. Export/import accepts only schema version 1 and the known built-in views. Runtime workers are not recreated by layout operations; full language-runtime regression remains later work.

## PM review

Try basic development and debugging presets; hide and restore a view; maximize and restore the editor; reorder views in settings; adjust ratio and reopen. Approve this GUI direction before extending to nested docking and custom environments.
