# Cruft audit

Audited revision: `c67f38a76a8a7e55323fedab928d43a3f76f16c6` on `remove-player-decorative-pulses` (PR #500). Locations below refer to that revision. This audit includes the requested review of UI that does not reach the user.

The original audit was read-only. The implementation status below records subsequent authorized cleanup; the finding locations remain references to the audited revision.

## Implementation status

Items 1–5 shipped in PR #501. Items 6–16 are implemented on `refactor/remaining-cruft-audit`:

| Item | Result |
| --- | --- |
| 6 | Removed the legacy inline tracker and its rotation state; restored spectators redirect to the standalone tracker without replacing saved notes or opening an extra join-page connection. Pending spectators retain their admission screen. |
| 7 | Simulator reads the visible `#player-character` heading/team; obsolete flip-layer selectors and their swallowed failures are removed. |
| 8 | Removed unused validation outputs. Callers/tests now use expected labels, numeric evil counts, and separate warnings/failures. |
| 9 | Shared session cleanup preserves rotation on quit/kick and resets it on explicit disconnection, matching prior behavior. |
| 10 | Layout producers retain their inferred string types; recap scaling accepts those strings without unknown/NaN fallback branches. |
| 11 | One Notes panel remains in the same layout location across breakpoints, with editing, expansion, and autosizing preserved. |
| 12 | Bag/player validators share evil-count and possible-outsider-count calculations in `setupRules.ts`; context-specific counts, diagnostics, and displayed modifications remain separate. |
| 13 | Room details use the existing clipboard helper, preserving native/fallback copy and success/failure handling. |
| 14 | Subscription/publication URLs share normalized broker configuration, including scheme-prefixed localhost addresses. |
| 15 | Ability resolution uses one custom-first/official-second helper; intentionally empty strings remain empty. |
| 16 | Custom pronouns and note prompts share a validated storage helper while retaining their original keys and domain functions. |

Validation: lint and production build; 722 tests across 70 files; 21 browser tests, including restored spectators, visible character/simulator selectors, and Notes resizing in both hosting modes. A temporary before/after comparison of 2,000 bag/player setup pairs found no differences in retained validation outputs. Targeted tests were rerun after the final spectator-connection refinement.

The rejected deletion candidates below remain intentionally retained: legacy Traveler spelling at storage/socket boundaries, unknown-team fallback, official-role ability fallback, and browser/data-boundary defenses.

## Scope and verification

Parallel workers reviewed UI/components/styles and session/sync/hooks/tracker code. The coordinator reviewed assignment/validation utilities, configuration, dependencies, and scripts. A separate `@verifier` cross-checked findings against callers, tests, routing, persistence, dynamic references, and configuration. Worker messages served as the findings board; the accepted findings are consolidated below. There is no application server implementation in this checkout; broker-side behavior is outside scope.

**Safe to Delete** means the specific token, branch, selector, or asset is unnecessary under the inspected repository's current contracts. **Needs Verification** means the redundancy is established but removal needs a stated behavior or migration check. **Architectural** means consolidation is possible, not that either implementation can simply be deleted. Impact describes cleanup value, not security severity.

## High-confidence, low-risk cleanup

### 1. Inert animation classes

**Risk: Safe to Delete. Impact: low; directly relevant to invisible UI styling.**

Locations include `src/components/join/RevealedScreen.tsx:24`, `src/components/shared/grimoire/GamePhase.tsx:238`, `src/components/shared/modals/CharacterDetailModal.tsx:108`, `:116`, `:128`, `:278`, `:283`, and `src/components/shared/ui/HeaderMenu.tsx:122`.

`animate-fadeIn`, `animate-scaleIn`, and `animate-scaleUp` have no corresponding utility definitions or Tailwind animation configuration. Their presence does not produce the named animations. Remove the inert class tokens if animation is not intended; implementing animation would be a separate design change.

Verification: repository-wide class/config searches. **Keep** `fadeIn` and `scaleIn` keyframes in `src/index.css`: `src/PlayerTracker.tsx:828` and `:837` use them through arbitrary `animate-[...]` utilities. The missing named utilities do not imply that every animation is dead.

### 2. Unreferenced template/source assets

**Risk: Safe to Delete. Impact: low runtime impact; about 176 KiB of repository cleanup.**

Locations: `src/assets/react.svg:1`, `src/assets/vite.svg:1`, and `src/assets/hero.png` (binary file, no line numbers).

No imports, asset globs, script/config references, or string-based lookups consume these files. `src/assets/hero.png` duplicates `public/hero.png`; the social-image URLs at `index.html:20` and `:26` use the public copy. Remove only the unused source assets, preserving `public/hero.png`. This is not a claimed bundle-size improvement: unreferenced source assets are not already imported into the application.

### 3. Unused application dependency

**Risk: Safe to Delete from the inspected app dependency graph. Impact: medium dependency-maintenance cleanup.**

Location: `package.json:21`, `antigravity-usage`.

The package appears only in dependency manifests, with no application, configuration, or script consumer. It is unrelated to the current app's execution paths. Remove through the package manager so the lockfile is updated consistently. An undocumented external developer CLI workflow is outside the repository evidence; no runtime bundle benefit is asserted.

### 4. Dead and repeated CSS selectors

**Risk: Safe to Delete the identified selector arms. Impact: low.**

- `src/index.css:138` and `:153–159`: `text-gray-405` has no JSX/dynamic reference or configured Tailwind shade. Remove its arm at `:138` and the unused script-banner rule at `:153–159`.
- `src/index.css:217` repeats the selector at `:212` in the same list.
- The selector pairs at `src/index.css:172–173`, `:176–177`, `:180–181`, and `:233–234` differ only in where `:hover` appears relative to `:not(...)`; matching and specificity are equivalent. Keep one arm per pair.

Verification: selectors compared against source class usage, Tailwind configuration, and selector specificity. Do not blanket-deduplicate nearby rules: the double-`:hover` selectors at `:241` and `:244` have different specificity.

### 5. Redundant hook guards and unreachable sorting fallback

**Risk: Safe to Delete only the listed conditions. Impact: low.**

| Location | Unnecessary logic | Verified contract / retained behavior |
| --- | --- | --- |
| `src/hooks/useStorytellerSync.ts:89` | `sendSyncMessage &&` | `useGameSocket.ts:97–132` always returns a callback, including for an empty code. Keep `hasReceivedSync`. |
| `src/hooks/usePlayerDetailsNav.ts:46–51` | `indexA !== -1 && indexB !== -1` within script-order sorting | Both comparator entries come from `roles.filter(...)`, so both IDs occur in `roles`. Keep the alphabetical path when `sortByScriptOrder` is false. |
| `src/hooks/usePlayerDragAndDrop.ts:47–49` | `sourceIndex !== undefined` | The value is a parsed number or state typed `number | null`. Keep the null and NaN checks. |

Existing hook tests are the appropriate regression checks when implementing these changes. These are small simplifications, not reasons to rewrite the hooks.

## Higher-impact candidates requiring behavior verification

### 6. Legacy inline tracker UI bypassed by routing

**Risk: Needs Verification. Impact: high cleanup value; strongest legacy UI candidate.**

Locations: `src/JoinPage.tsx:602–697`; entry logic at `:51–59`; redirect at `:106–110`; active navigation at `:481–495`; tracker-only rotation state at `:112–120`.

The roughly 95-line simplified tracker duplicates the standalone tracker route. No current caller sets local state to `tracker`. Its only entry is initializing a restored spectator session at `:56`, followed by an effect redirecting to `#/tracker`. Normal player navigation writes tracker state and changes the hash directly. The inline screen can render transiently during restoration; it is not absolutely unreachable and should not be described that way.

The `Show Token` branch at `:617–623` requires `!isSpectator`, conflicting with the only current entry condition. Refactor spectator restoration to navigate directly, then remove the obsolete screen and exclusively associated imports/rotation state. Retain shared hooks such as `useMemo`, which also serves live role sorting.

Verification before removal: refresh a saved spectator session, promote a spectator to a Traveler, reconnect, reset, and return from the standalone tracker. Inspect `src/sync.integration.test.tsx` spectator scenarios. A source-level routing check establishes redundancy, but a browser check is still needed to rule out restoration flashes or handoff changes.

### 7. Simulator still queries removed flip-card markup

**Risk: Needs Verification for replacement selector. Impact: medium; fix before relying on simulator role logging.**

Location: `scripts/simulate-players.js:237–243`, especially `:241`.

The simulator selects `div.rotate-y-180.backface-hidden`, but current `RevealedScreen.tsx` no longer renders that layer. The tracker-button wait at `:229–231` can succeed while the role queries time out and `.catch(() => null)` suppresses the locator failures. Its explanation of both flip faces is stale as well. This is a tooling regression introduced by the PR #500 cleanup, not evidence that the live character details should be deleted.

Replace the obsolete locator with a stable reference to the visible character details and verify one actual simulated reveal. Preserve intentional waiting/reset behavior; simply deleting role logging would conceal the regression.

### 8. Obsolete validation output contract

**Risk: Needs Verification. Impact: medium.**

Locations: `src/utils/validationSummary.ts:232–234`, `:399–418`, and interface at `:9–25`.

The explicitly labeled compatibility calculations populate `expected.townsfolk` and `expected.outsider`, which are consumed by tests but not application UI. The UI uses `expectedTownsfolkLabel` and `expectedOutsiderLabel`. Exported `hasGodfather` and `expected.traveler` have no application consumers. Exported `jinxWarnings` likewise has test consumers, while the UI renders `warnings` and `failures` separately.

Verification: field-specific searches across source and tests; no string-based consumer or persistence path found. Tests still intentionally assert these outputs, so narrow the result interface and update tests deliberately rather than calling the whole contract dead. Keep `expected.minion`, `expected.demon`, internal Godfather rule logic, and the combined warning/failure contribution to `isValid`.

### 9. Duplicate tracker disconnection cleanup

**Risk: Needs Verification. Impact: medium.**

Locations: `src/PlayerTracker.tsx:190–225` and existing `clearSyncSession` at `:323–340`.

Quit and boot/ban handlers duplicate storage/code cleanup already performed by the helper. The helper also resets rotation, while the inline handlers do not. Consolidation is sensible, but substituting the helper directly would change behavior.

Verification: existing storyteller-quit/disconnection tests in `src/PlayerTracker.test.tsx:187`, `:206` and boot/ban integration coverage at `src/sync.integration.test.tsx:182`. Decide whether rotation should survive these transitions before consolidating.

### 10. Overly broad recap scaling input

**Risk: Needs Verification. Impact: low.**

Location: `src/components/shared/recap/RecapCard.tsx:30–35`; callers at `:92–93`, `:271`, `:289`.

`scalePx` accepts `unknown`, casts non-strings back to a string return type, and tolerates non-numeric strings. All four current callers provide generated numeric CSS strings. Producers in `src/hooks/useGrimoireLayout.ts:60–89` and `:109–126` construct numeric-unit values, but broad `CSSProperties` annotations obscure that invariant.

Narrow the producer/helper types first, then remove impossible cases. Do not remove guards while retaining an input contract that still permits those cases. Check recap rendering/export sizes after tightening.

## Verified duplication requiring architectural decisions

### 11. Two mounted Notes panels where one would suffice

**Risk: Architectural. Impact: medium; unnecessary invisible mounted UI.**

Location: `src/components/shared/grimoire/GamePhase.tsx:281–304`.

Two adjacent `NotesCard` instances have identical props and the same parent/column location. Only IDs and complementary `md:hidden` / `hidden md:block` wrappers differ. One is always CSS-hidden, but both mount their component/textarea behavior. Replace them with one instance that remains in that location at all breakpoints.

Verification: compare both prop lists and responsive wrappers. `src/components/shared/grimoire/GamePhase.test.tsx:108–133` and `src/integration.test.tsx:1875–1876` explicitly reference both IDs, so update the selector contract and tests. Check note editing, expansion, autosizing, and resizing across the breakpoint. Do not generalize this into deleting all responsive duplicates; other components may occupy different layout positions.

### 12. Setup rules implemented in two validators

**Risk: Architectural. Impact: high maintenance value; substantial behavior risk if merged blindly.**

Locations: `src/utils/computeBalance.ts:18–135` and `src/utils/validationSummary.ts:81–234`.

Both encode the same family of setup modifications, flexible good-team counts, and outsider-count combinations. New character-rule changes can diverge across these paths. Extract shared rule primitives rather than replacing either validator wholesale: one evaluates a selected bag; the other evaluates actual players, hidden identities, and seating-dependent constraints.

Verification: compare both rule implementations and the separate `computeBalance.test.ts` / `validationSummary.test.ts` suites. Preserve each caller's distinct inputs and diagnostics.

### 13. Duplicate clipboard implementation

**Risk: Architectural. Impact: medium.**

Locations: `src/components/shared/modals/RoomCodeModal.tsx:33–65` and `src/utils/clipboard.ts:1–33`; shared helper already used by `GamePhase.tsx:20`, `:196`.

The room modal duplicates native clipboard handling and the temporary-textarea fallback. Consolidating on `copyText` avoids maintaining two implementations, and the shared helper handles cleanup/selection restoration more systematically. Preserve modal success feedback and make failure handling deliberate.

Verification: callers and both implementations inspected. The insecure-context/permission fallback itself is valid browser behavior and must remain. Exercise both native and fallback copy paths when implementing.

### 14. Duplicate broker endpoint normalization

**Risk: Architectural. Impact: medium.**

Locations: `src/hooks/useGameSocket.ts:40–46` and `:97–103`.

WebSocket and HTTP paths independently strip protocols and choose local/secure schemes. They check localhost at different points relative to stripping a supplied scheme, allowing inconsistent handling of scheme-prefixed local configuration. Share a small endpoint parser, retaining protocol normalization.

Verification: inspect both paths, documented bare-domain configuration, and `useGameSocket.test.ts`. Existing secure remote-host coverage does not establish behavior for every scheme-prefixed local value; add that case when consolidating.

### 15. Repeated ability resolution policy

**Risk: Architectural. Impact: medium.**

Locations: `src/components/shared/modals/ScriptCharactersModal.tsx:15`, `CharacterDetailModal.tsx:35–37`, `PlayerDetailsModal.tsx:194–195`, `src/components/shared/grimoire/DemonBluffs.tsx:21–22`, and `src/components/join/RevealedScreen.tsx:65`.

Five components independently choose custom ability text and then official ability text, using a mixture of maps and repeated searches. A single resolver could express the policy while letting callers choose their empty-state copy.

Verification: callers, custom-script parsing, and official role data inspected. Preserve the official-data fallback: role references can omit ability text. Reconcile any `||` versus `??` behavior explicitly so an empty custom ability does not change meaning accidentally.

### 16. Duplicate custom-list storage helpers

**Risk: Architectural. Impact: low; optional cleanup.**

Locations: `src/utils/customPronouns.ts:4–18` and `src/utils/customNotePrompts.ts:4–18`.

The JSON parse/filter/save implementations are identical except for storage keys and names. A small keyed string-list helper could consolidate them. The named domain entry points can remain useful, and this is lower priority than removing obsolete UI or duplicated game rules.

Verification: compare bodies and their picker consumers. Preserve both existing keys and validation: stored JSON is untrusted and may be malformed. The type checks and recovery catches are not redundant.

## Rejected deletion candidates / safeguards to retain

- **Traveler spelling compatibility:** `src/utils/validationSummary.ts:41–43` and `src/utils/standardAssignmentHelpers.ts:66` accept `traveller`. Upload parsing normalizes it at `src/utils/scriptUtils.ts:131–132`, but saved/remote role objects do not universally pass through that parser. **Needs Verification** before deletion: prove or migrate all persisted/socket entry paths first.
- **Unknown team-color fallback:** `src/components/shared/tokens/CharacterToken.tsx:36`. A complete TypeScript map is insufficient proof for runtime data loaded from storage or sockets. Retain until boundary validation is established.
- **Official-role lookup fallback:** uploaded scripts can omit abilities or exclude in-play Travelers from their own role list. Custom-first / official-second behavior is not automatically legacy cruft.
- **Browser and data boundaries:** keep corrupt-storage handling, socket JSON parsing guards, clipboard fallback, and fullscreen-denial handling. No silent catch was classified as removable merely because it exists; the stale simulator selector above is the concrete swallowed-error finding.
- **Conditional UI:** loading, role-specific, spectator, responsive, and modal states are not dead solely because they are absent in the default screenshot. No other permanently covered layer was substantiated by this source audit.

## Suggested implementation order

1. Repair the simulator's obsolete selector so it remains useful for validating subsequent player-flow cleanup.
2. Consolidate spectator restoration and remove the legacy inline tracker; verify saved-session behavior in a browser.
3. Consolidate the duplicate Notes panel with breakpoint and autosizing checks.
4. Remove the safe assets, inert class tokens, dead/duplicate selectors, unused dependency, and redundant guards in a small cleanup change.
5. Address contract/type narrowing and architectural consolidation separately, with focused regression checks. Do not combine game-rule refactoring with cosmetic cleanup.
