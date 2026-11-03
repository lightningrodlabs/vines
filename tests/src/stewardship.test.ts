import { test, assert } from 'vitest';
import { canRename, isGroupStewardIn, isStructureSteward, isStewarded, stewardshipOf } from '../../webcomponents/src/stewardship';

// Who may change the structure of an instance (categories, channels, where channels sit).
// The `stewardship` DNA property, chosen at install, says who; `stewards` lists the
// "people below" for the choices that include them.

const me = 'uhCAkME';
const other = 'uhCAkOTHER';
const plain = { myKeyB64: me, isInstaller: false, isGroupSteward: false };
const installer = { ...plain, isInstaller: true };
const groupSteward = { ...plain, isGroupSteward: true };

test('everyone: every member may, and the instance is not stewarded', () => {
  assert.isTrue(isStructureSteward({ stewardship: 'everyone', stewards: [] }, plain));
  assert.isFalse(isStewarded({ stewardship: 'everyone' }));
});

test('missing or unknown stewardship means everyone', () => {
  assert.isTrue(isStructureSteward(undefined, plain));
  assert.isTrue(isStructureSteward({}, plain));
  assert.isTrue(isStructureSteward({ stewardship: 'nonsense' }, plain));
  assert.equal(stewardshipOf({ stewardship: 'nonsense' }), 'everyone');
  assert.isFalse(isStewarded(undefined));
});

test('the old stewarded flag no longer makes an instance stewarded', () => {
  assert.isTrue(isStructureSteward({ stewarded: true, stewards: [] } as any, plain));
});

test('installer: only the installer, and the list is ignored', () => {
  const props = { stewardship: 'installer', stewards: [me] };
  assert.isTrue(isStewarded(props));
  assert.isTrue(isStructureSteward(props, installer));
  assert.isFalse(isStructureSteward(props, plain));
  assert.isFalse(isStructureSteward(props, groupSteward));
});

test('installerAndPeople: the installer and the listed people', () => {
  assert.isTrue(isStructureSteward({ stewardship: 'installerAndPeople', stewards: [] }, installer));
  assert.isTrue(isStructureSteward({ stewardship: 'installerAndPeople', stewards: [other, me] }, plain));
  assert.isFalse(isStructureSteward({ stewardship: 'installerAndPeople', stewards: [other] }, plain));
  assert.isFalse(isStructureSteward({ stewardship: 'installerAndPeople', stewards: [other] }, groupSteward));
});

test('groupStewards: only current group stewards, not the installer or the list', () => {
  const props = { stewardship: 'groupStewards', stewards: [me] };
  assert.isTrue(isStructureSteward(props, groupSteward));
  assert.isFalse(isStructureSteward(props, installer));
  assert.isFalse(isStructureSteward(props, plain));
});

test('groupStewardsAndPeople: group stewards and the listed people', () => {
  assert.isTrue(isStructureSteward({ stewardship: 'groupStewardsAndPeople', stewards: [] }, groupSteward));
  assert.isTrue(isStructureSteward({ stewardship: 'groupStewardsAndPeople', stewards: [me] }, plain));
  assert.isFalse(isStructureSteward({ stewardship: 'groupStewardsAndPeople', stewards: [other] }, plain));
  assert.isFalse(isStructureSteward({ stewardship: 'groupStewardsAndPeople', stewards: [other] }, installer));
});

// Moss reports this member's current roles per group. Steward and Progenitor count;
// every member of an unstewarded Moss group is a Progenitor.

const groupA = new Uint8Array([1, 2, 3]);
const groupB = new Uint8Array([4, 5, 6]);
const role = (name: string) => ({ role: { name }, startDate: 0 });

test('a Steward or Progenitor of this group is a group steward', () => {
  assert.isTrue(isGroupStewardIn([[groupA, [role('Member'), role('Steward')]]], groupA));
  assert.isTrue(isGroupStewardIn([[groupA, [role('Progenitor')]]], new Uint8Array([1, 2, 3])));
});

test('a plain member, or a steward of another group, is not', () => {
  assert.isFalse(isGroupStewardIn([[groupA, [role('Member')]]], groupA));
  assert.isFalse(isGroupStewardIn([[groupB, [role('Steward')]]], groupA));
  assert.isFalse(isGroupStewardIn([], groupA));
});

// Renaming a category or channel. The zome lets only the author rename, so in a
// stewarded instance the author must also be a steward.

test('rename: the author may rename when they may edit structure', () => {
  assert.isTrue(canRename(true, true));
});

test('rename: a non-author may not, even a steward', () => {
  assert.isFalse(canRename(false, true));
  assert.isFalse(canRename(false, false));
});

test('rename: an author who is not a steward of a stewarded instance may not', () => {
  assert.isFalse(canRename(true, false));
});
