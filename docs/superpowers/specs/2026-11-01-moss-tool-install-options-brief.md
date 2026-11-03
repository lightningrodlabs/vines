# Brief: tool-declared install options in Moss

Written for an agent starting this work in the Moss repository
(`/home/eric/code/metacurrency/holochain/moss`). Read this, then brainstorm or
plan as the superpowers workflow requires.

## Goal

A Tool can declare a small set of **install options**. When someone installs
the Tool into a group, Moss shows them as ordinary form fields in the install
dialog and writes the chosen values into the Tool's DNA properties. Tool
authors document their options in the Tool's own manifest, and the Weave
developer docs explain how.

## Why

Vines (the first consumer) has a "stewarded" mode: when on, only stewards
create categories and channels. The choice is fixed at install time because it
lives in the Vines DNA properties. Today the only way to set it in Moss is the
per-role YAML editor hidden under "Show Advanced" in the install dialog, which
nobody will find. More generally, any Tool whose behaviour is fixed per
instance has the same problem.

Vines' design for this lives at
`vines/docs/superpowers/specs/2026-10-31-stewarded-instances-design.md`
(branch `stewarded-instances`). It needs two options:

| Property (role `rVines`) | Kind | Required | Default |
|---|---|---|---|
| `stewarded` | boolean | optional | `false` |
| `stewards` | list of group members' agent keys | optional | empty; the installer counts as a steward regardless |

## Option kinds to support

Every option names the role and the property key it writes, a label, an
optional description, and whether it is **required** or **optional**.

1. **Boolean.** A switch or checkbox. Optional booleans have a default.
2. **String from a fixed set.** A select or radio group. Each choice has a
   value and a label.
3. **Number from a fixed set.** Same as 2, with numeric values.
4. **Free-form string** with a length constraint: `minLength` (default 0) and
   `maxLength` (required in the declaration, so no option is unbounded).
5. **Free-form number** with a range constraint: `min` and `max`, and whether
   it must be an integer or may be a float.
6. **List of agent keys chosen from the group's members.** A multi-select
   picker showing members by profile (avatar and nickname), backed by the
   group's member list. Optional `minItems` and `maxItems`. Values are written
   as base64 agent keys in the `u`-prefixed form (`uhCAk…`).

**Required vs optional.** A required option must have a value before the
Install button enables. An optional option may be left unset. Unset means the
property keeps whatever the happ manifest's default is for that key, and if
the manifest has none, the key is omitted.

Moss validates every value against its declaration before installing: type,
choice membership, length, range, integer-ness, and list size. A declaration
that is itself malformed (unknown kind, `min > max`, an option naming a role
the happ doesn't have) should be reported to the installer clearly and leave
the Tool installable with the advanced YAML editor only.

## How properties flow today

Read these before designing; they decide most of the constraints.

- `src/renderer/src/tool-library/elements/install-tool-dialog.ts` downloads
  the webhapp (`downloadWebHapp()` → `fetchAndValidateHappOrWebhapp`), reads
  each role's default properties out of the happ manifest
  (`src/main/utils.ts`, `decompressHapp`), and renders the "Show Advanced"
  YAML editor per role. On submit it calls `installAndAdvertiseApplet(...,
  properties)`.
- `src/renderer/src/groups/group-store.ts` `installAndAdvertiseApplet` stores
  the properties msgpack-encoded per role in the public `Applet` entry
  (`properties` field) and advertises it to the group.
- `src/renderer/src/moss-store.ts` `rolesSettingsFor(applet)` turns
  `applet.properties` into `roles_settings` at install. **Joiners use the same
  `Applet` entry**, so they get exactly the installer's properties. Keep it
  that way.
- `src/main/cli/devSetup.ts` creates dev-mode applets with `properties: {}`.

## Constraints

- **DNA properties are part of the DNA hash.** Every member of an instance
  must install with byte-identical properties or they land on different
  networks with no error. The values chosen at install must travel in the
  `Applet` entry as they do now. Never recompute them per joiner.
- **Role properties replace the manifest's wholesale.** Moss must merge the
  option values into the manifest's default properties for that role and send
  the full set, not just the option keys. Vines, for example, has other
  required properties (`groupName`, `minTopicNameLength`, …) in the same role.
- **The agent key a member is shown under must be the key the Tool's cell
  uses.** Dev setup installs Tools with the member's group key
  (`devSetup.ts`, `appletPubKey = groupWebsocket.myPubKey`). Confirm the
  production install path does the same before building the picker on group
  member keys. If it doesn't, the picker is wrong and this must be raised.
- The advanced YAML editor stays. The form and the editor must not disagree
  silently. Either the editor shows the merged result live, or the form's
  values are applied on top of whatever the editor holds. Pick one and say
  which in the plan.
- Values cannot change after install. No settings UI for editing them.
- Do not add `Co-Authored-By` or any other attribution lines to commits (user
  rule, overrides tool defaults).
- Work in a worktree. The Moss checkout is currently on `moss-0.16-mdns`.
  Branch from that unless the user says otherwise.

## Where the declaration lives (author's recommendation)

The declaration has to be readable at install time, before anything is
installed, and versioned with the Tool's code. Recommended:
**`weave.config.json`**, the Tool's existing metadata file (`ToolWeaveConfig`
in `src/main/sharedTypes.ts` and `src/renderer/src/types.ts`, today only
`crossGroupView`). It ships inside the Tool's UI assets, so Moss would read it
out of the downloaded webhapp's UI bundle in the install dialog, next to where
it already reads the happ's default properties.

The alternative is a field on the version entry in the developer collective's
tool list (`ToolVersionInfo` in `shared/types/src/types.ts`). It is available
before download, but it lives apart from the code and can drift from the happ.
Choose in the plan. If you pick the tool list, the schema and docs change in
`weave-tool-curation` too.

## Pieces to change

- **Types.** Define the option declaration type once and export it from
  `@theweave/api` (`libs/api`) so Tool authors get it. Update both copies of
  `ToolWeaveConfig`; they carry a "CHANGE ALSO IN" note.
- **Install dialog.** Render the declared options above "Show Advanced", wired
  to the member list for the agent picker, with inline validation errors.
- **Install path.** Merge, validate, and pass the result through
  `installAndAdvertiseApplet`. Nothing downstream should need to change.
- **Dev mode.** Let a dev config set option values per applet instance:
  add an optional field to `AppletInstallConfig` in the CLI's
  `defineConfig`, and use it in `devSetup.ts` instead of `properties: {}`.
  Without this, Tool authors can't test their options with `weave --dev-config`.
- **Visibility after install.** The applet settings card already has "view DNA
  properties". Showing the chosen option values there by label is a nice
  extra, not required.
- **Docs.** Document the declaration format, each option kind with an example,
  required vs optional, the wholesale-merge rule, and the "fixed at install,
  identical for every member" rule. Tool docs live in `moss/docs/build/`
  (`publishing-a-tool.md`, `configure-cli.md`). The `theweave` repo is the
  public website and paper only.

## Acceptance

- A Tool declaring one option of each kind installs with a form showing all
  six. Required ones block Install until filled. Out-of-range or overlong
  values show an error and block Install.
- The installed cell's DNA properties hold the manifest defaults merged with
  the chosen values. A second agent joining gets byte-identical properties and
  the same DNA hash.
- A Tool without declarations shows the install dialog exactly as today.
- A dev config can set option values, and `weave --dev-config` applies them.
- For Vines: declaring `stewarded` (boolean) and `stewards` (member list) in
  its `weave.config.json`, then installing with `stewarded` on, produces an
  instance where the installer sees the structure controls and a joiner does
  not.

## Out of scope

- Editing option values after install.
- Hosts other than Moss.
- Vines' own changes (adding the declarations to its `weave.config.json`).
  Those follow once the Moss format is settled.
