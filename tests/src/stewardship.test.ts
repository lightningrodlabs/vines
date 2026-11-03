import { test, assert } from 'vitest';
import { canRename, isStructureSteward, isStewarded } from '../../webcomponents/src/stewardship';

// Who may change the structure of an instance (categories, channels, where channels sit).
// Unstewarded: everyone. Stewarded: the creator and the agents named in the DNA properties.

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
