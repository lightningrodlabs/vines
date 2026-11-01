import { test, assert } from 'vitest';
import { isStructureSteward, isStewarded } from '../../webcomponents/src/stewardship';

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
