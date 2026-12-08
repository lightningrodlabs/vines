# Releasing Vines

Vines is distributed as a `.webhapp` referenced by the
[weave-tool-curation](https://github.com/lightningrodlabs/weave-tool-curation)
list. A release is **UI-only**: it bundles the current UI with the *exact same*
frozen happ as every previous release on the same line, so all installs stay on
the same DNA / network and existing users' data is preserved.

## Which artifact ships

There is only one happ — `artifacts/vines.happ`, packed from
`dna/workdir/happ.yaml` (manifest name `hVines`). It has two roles:

| role | DNA | built from |
|---|---|---|
| `rVines` | `artifacts/threads.dna` | `dna/workdir` (this repo) |
| `rFiles` | `artifacts/files.dna` | `submodules/files/dna/workdir` (the files repo, `hdk-7.0` branch, cloned by `npm run install:submodules`) |

Two web-happ manifests embed it:

| manifest | name | output | shipped? |
|---|---|---|---|
| `we-applet/webhapp.workdir/web-happ.yaml` | `Vines Official Applet` | `artifacts/vines-we_applet.webhapp` | **yes — this is the Moss/Weave tool** |
| `webapp/webhapp.workdir/web-happ.yaml` | — | `artifacts/vines.webhapp` | no — standalone browser/hc-launch build only |

`npm run package`, `npm run weave-hash` and the release workflow all operate on
the we-applet webhapp.

## The 0.7 line is a new network

This branch targets Holochain 0.7, which has no data migration path from 0.6:
the DNA hash changed, 0.6 and 0.7 conductors cannot read each other's databases,
and 0.6 and 0.7 agents form disjoint networks. Conversations on the 1.28.x line
do not carry over by themselves — export them there and import them here — and
everyone in a group has to move together.

DNA version 1.30.0 (Holochain 0.7.1, profiles 0.702.0) is again a new network.
Holochain 0.7.1 changed the capability-grant format, and 0.7.0 and 0.7.1
conductors cannot gossip. This line cannot see conversations from the 1.29.x
line (`happ-v1.29.0`), so a group has to upgrade together. It needs Moss
0.16.0-rc.1 or later. To carry conversations over, export them from 1.29.x and
import them into 1.30.x (Export/Import in the Vines UI).

The `rFiles` DNA in the canonical 1.30.0 happ was built from the files repo's
Holochain 0.7.1 commit (`294f34a`, the pins on top of `hdk-7.0` 466357f). A
`submodules/files` checkout at any other Rust state produces a different happ,
which `scripts/release-happ.sh` rejects.

DNA version 1.31.0 (still Holochain 0.7.1) is again a new network. The threads
zomes changed: files, voice messages, assets and edits in DMs, more integrity
validation, and the `stewarded` / `stewards` DNA properties. 1.31.x agents
cannot see 1.30.x conversations, so a group upgrades together and carries
content across with Export/Import. Stewarded instances need Moss 0.16.0-rc.4
or later to offer the install options; earlier Moss installs every instance
unstewarded. Its `rFiles` DNA was built from files `hdk-7.0` at `d5f74a6`.

DNA version 1.32.0 (still Holochain 0.7.1) is again a new network. The threads
coordinator zome changed: a bead's global time-index entry carries flags (for
example `@all` mentions), and `probe_all_latest` returns them. The integrity
zome did not change. 1.32.x agents cannot see 1.31.x conversations, so a group
upgrades together and carries content across with Export/Import. Its `rFiles`
DNA is the same build as in 1.31.0, from files `hdk-7.0` at `d5f74a6`.

## Why the happ is frozen (never rebuilt)

The zome wasm embeds the builder's absolute paths (`~/.cargo/...` and source
paths via the HDK macros). That makes the happ **non-reproducible** on a
different machine/user or in CI — a rebuild produces a different DNA hash, i.e. a
different network. The happ is built once and those exact bytes are reused
forever.

The canonical bytes live as the `happ-v<version>` GitHub release (tag in
`.happ-version`); their sha256 is recorded in `.happ-sha256` and checked by both
`scripts/release-happ.sh` and the release workflow.

> ⚠️ Do **not** release by uploading the output of `npm run package`. That reuses
> whatever `artifacts/vines.happ` happens to be on disk. Releases must go through
> the tag-triggered workflow below, which downloads the frozen happ.

## One-time per DNA version: publish the canonical happ

Run everything inside `nix develop`: it provides `hc` 0.7 and `wasm-opt`. An
`hc` elsewhere on `PATH` may be an older CLI.

```bash
nix develop --command npm run install:submodules   # if submodules/ is missing
nix develop --command npm run build:happ:release
sha256sum artifacts/vines.happ | awk '{print $1}' > .happ-sha256   # first time only
nix develop --command bash scripts/release-happ.sh
```

`build:happ:release` is the canonical build: it builds both DNAs' zomes, runs
`wasm-opt -Oz` over every one of them, then packs. A plain `npm run build:happ`
skips the optimisation and produces **different bytes and a different DNA
hash** — that is deliberate, so local dev builds never join the canonical
network.

If the local build does not match `.happ-sha256` (a different machine, a
`cargo clean`, a dependency bump, a different files checkout), the script
refuses. That mismatch is the tripwire that stops a silent network fork.
Deliberately starting a new DNA line means updating `.happ-version` and writing
the new sha into `.happ-sha256`.

## Each release: cut a webhapp

1. Bump `version` in `package.json` (must be higher than the installed version
   for Moss to offer it as an upgrade).
2. Commit, then:

   ```bash
   npm run release:webhapp        # tags v<version> and pushes
   ```

3. The [`release-webhapp`](.github/workflows/release-webhapp.yaml) workflow then:
   - downloads the frozen happ from `.happ-version`'s release into `artifacts/`
     and checks its sha256 against `.happ-sha256`,
   - builds the UI and packs `vines-we_applet.webhapp` (the happ is embedded
     verbatim — never rebuilt),
   - re-verifies the embedded happ still equals the frozen DNA,
   - prints the three curation hashes to the run summary,
   - publishes a **prerelease** GitHub release with `vines-we_applet.webhapp`
     attached. It is deliberately not a draft: draft assets are not served at the
     public `releases/download/<tag>/...` URL Moss fetches, so they 404.
4. Nothing is live yet — updating the curation list below is the go-live gate.

## Update the curation list

The workflow run summary (and the release body) contains:

```json
"hashes": {
  "happSha256": "<frozen DNA — unchanged across UI releases>",
  "webhappSha256": "<new>",
  "uiSha256": "<new>"
}
```

Add a new `versions[]` entry for `vines` in the 0.16 curation list
(`versionBranch: "1.32.x"`; 1.31.x and 1.29.x are earlier networks) with the new
`version`, the release's `vines-we_applet.webhapp` `url`, and these hashes.
The first entry of a new DNA line carries a new `happSha256` and goes on a new
`versionBranch`. Later UI-only releases on the line keep that `happSha256`, so
Moss treats them as in-place upgrades on the same network. To get the hashes for a local artifact: `npm run weave-hash`.

## `build-webhapps.yml` is verification only

`.github/workflows/build-webhapps.yml` (called by `test.yml`) rebuilds the happ
from source on every push/PR. That build is **never published** — its only job is
to prove the tree still compiles. The old `release-on-tag.yml` and
`release-manually.yml`, which uploaded CI-rebuilt happs, were deleted for exactly
this reason.

## TypeScript bindings

`webcomponents/src/bindings/*` is generated from the zome sources by
[zits](https://crates.io/crates/zits) and is **committed**. It is not part of
`build:happ`, because zits is a `cargo install` that neither the flake nor npm
provides. After changing a zome's extern signatures or types:

```bash
npm run install:zits      # cargo install zits --version <config.zits_version>
npm run build:bindings
```
