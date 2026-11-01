# Stewarded Instances (stage 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Vines instance can be created as "stewarded", and then only its stewards see the controls that create categories, create channels, move channels between categories, or import structure.

**Architecture:** Two new DNA properties (`stewarded`, `stewards`) carry the flag and the named stewards to every peer. A pure function turns the properties, the agent's key, and the existing "creator" (progenitor) flag into one boolean. `vines-app` computes it and hands it down as a property to `vines-page` and `topics-lister`, which hide the gated controls. Standalone creation gets a switch that the Tauri install command writes into the role's properties.

**Tech Stack:** Rust (hdi, holochain_types 0.7), TypeScript, Lit 3, UI5 web components, vitest (tests/), tryorama, Tauri 2.

**Spec:** `docs/superpowers/specs/2026-10-31-stewarded-instances-design.md`

## Global Constraints

- Branch `stewarded-instances` in the worktree `/home/eric/code/metacurrency/holochain/vines/.claude/worktrees/stewarded-instances`. Run every command from there.
- Rust builds and tryorama tests run inside `nix develop` (holonix pins Rust 1.95; rustup's Rust fails the wasm link). Prefix with `nix develop -c`.
- `zits` is not installed. Edit `webcomponents/src/bindings/threads.types.ts` by hand, in the generator's format, and say so in the commit message.
- No `Co-Authored-By` or any other attribution line in commit messages.
- Do not modify anything under `../moss` or any other repository.
- Unstewarded instances must render exactly as today. Every gate is `stewarded && !steward`; never gate on `steward` alone.
- Property names: Rust `stewarded`, `stewards`; TypeScript `stewarded`, `stewards` (the struct has `rename_all = "camelCase"`, single words are unchanged).
- Steward keys are stored as base64 strings in the `u`-prefixed form `AgentId.b64` produces (`uhCAk...`).

## Review Focus

1. An instance created before this change has no `stewarded` or `stewards` in its properties. It must deserialize and behave as unstewarded. Pinned in Task 1 (`deserializes_without_steward_fields`).
2. A `stewards` entry that is not a valid agent key (typo in the YAML editor) must fail `validate`, so genesis fails loudly. Pinned in Task 1 (`rejects_malformed_steward_key`).
3. `stewarded: true` with an empty `stewards` list and a non-creator agent must yield "not a steward". Pinned in Task 2.
4. In Moss, if `toolInstaller()` keeps failing after the retries, the creator must fall to a member's view with a console warning, not crash and not see steward controls. Pinned in Task 3 by reading the retry loop; no automated test.
5. A standalone joiner must not be marked creator. Pinned in Task 5 by reading `createNewGroup` and `onJoinGroup`; no automated test (Tauri only).

---

### Task 1: DNA properties `stewarded` and `stewards`

**Files:**
- Modify: `dna/zomes/threads_integrity/src/properties.rs:17-55` (struct, `new`, `validate`) and its `#[cfg(test)] mod tests`
- Modify: `dna/workdir/dna.yaml:6-10`, `dna/workdir/happ.yaml:14-18`
- Modify: `webcomponents/src/bindings/threads.types.ts:505-510`

**Interfaces:**
- Produces: `ThreadsProperties { ..., pub stewarded: bool, pub stewards: Vec<String> }` with `#[serde(default)]` on both; `ThreadsProperties::new(min, max, group_name, group_svg_icon)` unchanged in signature, filling `stewarded: false, stewards: vec![]`.
- Produces: TS `interface ThreadsProperties { minTopicNameLength; maxTopicNameLength; groupName; groupSvgIcon; stewarded: boolean; stewards: string[] }`.

- [ ] **Step 1: Write the failing tests** in the existing `mod tests` of `properties.rs`, next to the existing `assert_valid` / `assert_invalid` helpers:

```rust
#[test]
fn deserializes_without_steward_fields() {
   // Properties written before `stewarded`/`stewards` existed.
   let json = r#"{"minTopicNameLength":2,"maxTopicNameLength":32,"groupName":"MyTeam","groupSvgIcon":""}"#;
   let props: ThreadsProperties = serde_json::from_str(json).expect("old properties must deserialize");
   assert_eq!(props.stewarded, false);
   assert!(props.stewards.is_empty());
}

#[test]
fn accepts_valid_steward_keys() {
   let mut props = ThreadsProperties::new(2, 32, "MyTeam", "");
   props.stewarded = true;
   props.stewards = vec![AgentPubKey::from_raw_36(vec![0xdb; 36]).to_string()];
   assert_valid(props);
}

#[test]
fn rejects_malformed_steward_key() {
   let mut props = ThreadsProperties::new(2, 32, "MyTeam", "");
   props.stewarded = true;
   props.stewards = vec!["not-a-key".to_string()];
   assert_invalid(props);
}
```

`serde_json` is needed as a dev-dependency of `threads_integrity` if it is not already one; add `serde_json = "1"` under `[dev-dependencies]` in `dna/zomes/threads_integrity/Cargo.toml` if missing. `AgentPubKey::to_string()` gives the `u`-prefixed base64 form.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `nix develop -c cargo test -p threads_integrity properties`
Expected: compile error, `no field stewarded`.

- [ ] **Step 3: Add the fields and the validation** in `properties.rs`

Add to the struct, after `group_svg_icon`:

```rust
   /// Only stewards create categories and channels and move channels between categories.
   #[serde(default)]
   pub stewarded: bool,
   /// Base64 agent keys of the stewards. The instance's creator is always a steward too.
   #[serde(default)]
   pub stewards: Vec<String>,
```

Update `new` to fill both with defaults. In `validate`, before the final `Ok(Valid)`, return `Invalid("DNA Property \"stewards\" has a malformed agent key: <entry>")` for any entry where `AgentPubKey::try_from(entry.clone())` is `Err`.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `nix develop -c cargo test -p threads_integrity properties`
Expected: the three new tests and the existing property tests pass.

- [ ] **Step 5: Add the defaults to both YAML files**

In `dna/workdir/dna.yaml` under `integrity.properties` and in `dna/workdir/happ.yaml` under the `rVines` role's `modifiers.properties`, add after `groupSvgIcon`:

```yaml
    stewarded: false
    stewards: []
```

(Match each file's indentation.)

- [ ] **Step 6: Update the TS binding by hand**

In `webcomponents/src/bindings/threads.types.ts` add to `ThreadsProperties`:

```ts
  stewarded: boolean
  stewards: string[]
```

- [ ] **Step 7: Rebuild the happ and run the tryorama suite**

Run: `nix develop -c npm run build:happ`
Expected: ends with `Wrote bundle artifacts/vines.happ`.

Run: `cd tests && nix develop /home/eric/code/metacurrency/holochain/vines/.claude/worktrees/stewarded-instances -c npx vitest run; cd ..`
Expected: `Test Files  3 passed (3)`, `Tests  5 passed (5)`.

- [ ] **Step 8: Commit**

```bash
git add dna/zomes/threads_integrity/src/properties.rs dna/zomes/threads_integrity/Cargo.toml dna/workdir/dna.yaml dna/workdir/happ.yaml webcomponents/src/bindings/threads.types.ts
git commit -m "dna: stewarded and stewards properties

Both default so instances created before this change still pass
genesis_self_check. Every stewards entry must decode to an agent key.
Bindings edited by hand; zits is not installed here."
```

---

### Task 2: The steward rule

**Files:**
- Create: `webcomponents/src/stewardship.ts`
- Modify: `webcomponents/src/index.ts` (export the new module the way the others are exported)
- Test: `tests/src/stewardship.test.ts`

**Interfaces:**
- Produces: `export function isStructureSteward(props: Pick<ThreadsProperties, "stewarded" | "stewards"> | undefined, myKeyB64: string, isCreator: boolean): boolean`.
  Returns `true` when `props` is undefined or `props.stewarded` is false; otherwise `true` when `isCreator` or `props.stewards` contains `myKeyB64`.
- Produces: `export function isStewarded(props: Pick<ThreadsProperties, "stewarded"> | undefined): boolean` (`!!props?.stewarded`).

- [ ] **Step 1: Write the failing test** `tests/src/stewardship.test.ts` (plain Node environment; no happy-dom pragma):

```ts
import { test, assert } from 'vitest';
import { isStructureSteward, isStewarded } from '../../webcomponents/src/stewardship';

const me = 'uhCAkME';
const other = 'uhCAkOTHER';

test('unstewarded: everyone is a steward', () => {
  assert.isTrue(isStructureSteward({ stewarded: false, stewards: [] }, me, false));
  assert.isTrue(isStructureSteward(undefined, me, false));
  assert.isFalse(isStewarded({ stewarded: false }));
});

test('stewarded: the creator is a steward even when not listed', () => {
  assert.isTrue(isStructureSteward({ stewarded: true, stewards: [] }, me, true));
});

test('stewarded: a listed agent is a steward', () => {
  assert.isTrue(isStructureSteward({ stewarded: true, stewards: [other, me] }, me, false));
});

test('stewarded: an unlisted non-creator is not a steward', () => {
  assert.isFalse(isStructureSteward({ stewarded: true, stewards: [] }, me, false));
  assert.isFalse(isStructureSteward({ stewarded: true, stewards: [other] }, me, false));
  assert.isTrue(isStewarded({ stewarded: true }));
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `cd tests && npx vitest run src/stewardship.test.ts; cd ..`
Expected: FAIL, cannot resolve `../../webcomponents/src/stewardship`.

- [ ] **Step 3: Implement** `webcomponents/src/stewardship.ts` with the two functions above, importing `ThreadsProperties` from `./bindings/threads.types`. Export both from `webcomponents/src/index.ts`.

- [ ] **Step 4: Run it to verify it passes**

Run: `cd tests && npx vitest run src/stewardship.test.ts; cd ..`
Expected: 4 passed.

- [ ] **Step 5: Commit**

```bash
git add webcomponents/src/stewardship.ts webcomponents/src/index.ts tests/src/stewardship.test.ts
git commit -m "stewardship: the steward rule as a pure function"
```

---

### Task 3: Compute the boolean once and hand it down

**Files:**
- Modify: `webapp/src/vines-app.ts:166-192` (`fromWe` lookup, add retry), `:499-511` and `:617` (render: pass the new property)
- Modify: `webapp/src/vines-page.ts:311` (properties), `:2174-2184` (topics-lister instantiation)
- Modify: `webcomponents/src/elements/listers/topics-lister.ts:40-50` (properties)

**Interfaces:**
- Consumes: `isStructureSteward`, `isStewarded` from Task 2; `ThreadsDvm.dnaProperties` (`webcomponents/src/viewModels/threads.dvm.ts:165`).
- Produces: `vines-page` gets `@property({type: Boolean}) stewarded?: boolean` and `@property({type: Boolean}) steward?: boolean`; `topics-lister` gets the same two properties. `vines-app` sets them in both `<vines-page>` render sites. Semantics: `stewarded` is the instance flag; `steward` is "this agent may change structure". For an unstewarded instance `steward` is always true.

- [ ] **Step 1: Retry the Moss creator lookup** in `fromWe`

Wrap the `toolInstaller()` call in a loop of up to 5 attempts, one second apart (`await delay(1000)`; `delay` is already imported in `vines-page.ts` from `@ddd-qc/lit-happ`, import it the same way here), breaking on the first attempt that returns a key. Keep the existing `console.warn` for the final failure. Keep `if (!isMulti)` around it.

- [ ] **Step 2: Compute and pass the properties** in `vines-app.render()`

Next to the existing `const progenitor = this._amIprogenitorMap.get(happId);` add:

```ts
const props = this.threadsDvm(0).dnaProperties;
const stewarded = isStewarded(props);
const steward = isStructureSteward(props, this.cells[0]!.address.agentId.b64, !!progenitor);
```

and add `?stewarded=${stewarded} ?steward=${steward}` to both `<vines-page ...>` templates (the `"main"` applet view at ~line 507 and the plain one at ~line 617). In multi mode pass `?steward=${true}` and `?stewarded=${false}` (the cross-group view has no structure controls; keep it inert).

- [ ] **Step 3: Declare the properties** on `vines-page` after `progenitor`, and on `topics-lister` after `selectedThreadHash`:

```ts
/** The instance was created stewarded: only stewards change its structure */
@property({type: Boolean}) stewarded?: boolean;
/** This agent may create categories and channels and move channels (always true when not stewarded) */
@property({type: Boolean}) steward?: boolean;
```

In `vines-page`'s `<topics-lister ...>` template add `?stewarded=${this.stewarded} ?steward=${this.steward}`.

- [ ] **Step 4: Type-check and build**

Run: `cd webapp && npx tsc --noEmit -p .; cd ..` then `npm run build -w webcomponents && npm run build -w webapp`
Expected: no errors; `✓ built`.

- [ ] **Step 5: Commit**

```bash
git add webapp/src/vines-app.ts webapp/src/vines-page.ts webcomponents/src/elements/listers/topics-lister.ts
git commit -m "stewardship: compute steward once in vines-app and pass it down

The Moss creator lookup retries a few times before failing closed."
```

---

### Task 4: Hide the structure controls from non-stewards

**Files:**
- Modify: `webapp/src/vines-page.ts:997` (`onCreateFirstChannel`), `:2174-2184` (`createThreadClicked` handler), `:2323-2326` (New Category button), `:2435-2436` (Import menu item), `:2960-2962` (`@import-confirmed`), `:3272-3274` (`importCommitItem` case)
- Modify: `webcomponents/src/elements/listers/topics-lister.ts:160-178` (menu items), `:446-458` (Create channel link), `:479-497` (header New Channel button), `:547-549` and `:582-612` (dragover/drop)

**Interfaces:**
- Consumes: `this.stewarded`, `this.steward` from Task 3.

Define once in each file, as a private getter: `get canEditStructure(): boolean { return !this.stewarded || !!this.steward; }`. Every gate below is `this.canEditStructure`.

- [ ] **Step 1: vines-page gates**
  - Wrap the `icon="add"` "New Category" button template: render it only when `this.canEditStructure`.
  - Wrap the `importCommitItem` menu item the same way (leave `exportItem` alone).
  - At the top of `onCreateFirstChannel()`, the `createThreadClicked` handler on `<topics-lister>`, the `@import-confirmed` handler and the `case "importCommitItem":` branch: `if (!this.canEditStructure) return;` (for the `case`, `break` instead of `return`).

- [ ] **Step 2: topics-lister gates**
  - In `renderMenuItems` (the function that builds `moveItems`): compute `moveItems` only when `this.canEditStructure`, otherwise `[]`, so the "Move to category" submenu does not render.
  - The "Create channel" link in the "No channels found" row and the header `icon="add"` "New Channel" button: render only when `this.canEditStructure`.
  - `@dragover`, `thread` branch: after `const panel = e.target.closest('ui5-panel')`, and before `dropEffect = 'move'` and the `drag-over` class are set, add
    `if (!this.canEditStructure && panel && panel.id !== this._dragged.children[0]!.topic) return;`
    Move the two lines that set `dropEffect` and `drag-over` below the `panel` lookup so this check runs first; without `dropEffect` the browser shows the no-drop cursor.
  - `@drop`, `thread` branch: set `this._pendingMove` only when `this.canEditStructure` (the row never left its panel, so the source-order save is unaffected).

- [ ] **Step 3: Build and visually sanity check the unstewarded case**

Run: `npm run build -w webcomponents && npm run build -w webapp`
Expected: `✓ built`.

Run: `git diff --stat` and read the diff once more: every new condition is `canEditStructure`, defined as `!stewarded || steward`. Nothing else in these two files changed.

- [ ] **Step 4: Commit**

```bash
git add webapp/src/vines-page.ts webcomponents/src/elements/listers/topics-lister.ts
git commit -m "stewardship: hide category, channel, move and import controls from non-stewards"
```

---

### Task 5: Standalone creation and the joiner fix

**Files:**
- Modify: `src-tauri/src/commands/apps.rs:39-63` (`install`)
- Modify: `webapp/src/vines-admin.ts:34-40` (state), `:436-460` (create form), `:625-662` (`onJoinGroup`, `createNewGroup`)

**Interfaces:**
- Produces: Tauri command `install(handle, name: String, seed: Option<String>, stewarded: Option<bool>) -> Result<(u16, String), String>`.
- Produces: `createNewGroup(happId: string, networkSeed?: string, customName?: string, stewarded?: boolean, isCreator = false)`; `onJoinGroup` calls it with `isCreator` false; the create button with `true`.

- [ ] **Step 1: Tauri `install` writes the role properties**

Add the `stewarded: Option<bool>` argument. When it is `Some(true)`:
  1. `let bundle = crate::utils::happ_bundle();` and find the `AppRoleManifest` named `"rVines"` in `bundle.manifest().app_roles()`.
  2. Take `role.dna.modifiers.properties` (an `Option<YamlProperties>`), convert with `serde_json::to_value(&props)`, set `value["stewarded"] = serde_json::Value::Bool(true)`, convert back with `serde_json::from_value::<YamlProperties>(value)`.
  3. Insert into `roles_settings`: key `"rVines".to_string()`, value `RoleSettings::Provisioned { membrane_proof: None, modifiers: Some(DnaModifiersOpt { network_seed: None, properties: Some(props) }), init_properties: None }`.
  Map every error to `String` like the rest of the file. When `stewarded` is `None` or `Some(false)` the command behaves exactly as today (empty `roles_settings`), so the network seed still fully determines the DNA for joiners.

  `DnaModifiersOpt` and `RoleSettings` come from `holochain_types::prelude::*` which the file already imports.

- [ ] **Step 2: Build the Tauri crate**

Run: `cd src-tauri && nix develop .. -c cargo check; cd ..`
Expected: `Finished` with no errors (warnings about unused fields are acceptable).

- [ ] **Step 3: vines-admin: the switch and the joiner fix**
  - Add `@state() private _stewarded: boolean = false;`.
  - In the create form, between the name input and the create button, add a `<sl-switch>` (Shoelace is already used for `sl-input`) labelled `msg('Stewarded')` with help text `msg('Only you create categories and channels and move channels between them')`, bound to `_stewarded`.
  - `createNewGroup(happId, networkSeed?, customName?, stewarded?: boolean, isCreator = false)`: pass `stewarded` to `invoke('install', {name: happId, seed: networkSeed, stewarded})`; write `localStorage.setItem("vinesMeProgenitor_" + happId, "true")` only when `isCreator`.
  - The create button calls `this.createNewGroup(this._name, undefined, undefined, this._stewarded, true)`; `onJoinGroup` keeps its call with no `stewarded` and `isCreator` false.

- [ ] **Step 4: Type-check and build**

Run: `cd webapp && npx tsc --noEmit -p .; cd ..` then `npm run build -w webapp`
Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add src-tauri/src/commands/apps.rs webapp/src/vines-admin.ts
git commit -m "standalone: Stewarded switch on create; joiners are no longer marked creator

The Tauri install command writes the rVines properties from the bundled
manifest with stewarded set, since role properties replace the defaults
wholesale."
```

---

### Task 6: Whole-branch verification

**Files:** none new.

- [ ] **Step 1: Full build**

Run: `nix develop -c npm run build:happ && npm run build:webapp`
Expected: both succeed.

- [ ] **Step 2: Full test suite**

Run: `nix develop -c cargo test -p threads_integrity` then `cd tests && nix develop /home/eric/code/metacurrency/holochain/vines/.claude/worktrees/stewarded-instances -c npx vitest run; cd ..`
Expected: cargo tests pass; vitest `Test Files  4 passed (4)`, `Tests  9 passed (9)`.

- [ ] **Step 3: Record what was not verified**

Manual checks the spec asks for (two Moss agents on a stewarded instance, and the standalone switch) need a running Moss or Tauri and are left to the person. Note this in the final report, with the steps: temporarily set `stewarded: true` in `dna/workdir/happ.yaml`, `nix develop -c npm run build:happ`, `npm run start:moss`; Alex (installer) should see every control, Billy none of the gated ones; both reorder locally.
