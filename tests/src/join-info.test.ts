import { test, assert } from 'vitest';
import { encode } from '@msgpack/msgpack';
import { encodeHappJoinInfo, decodeHappJoinInfo } from '@ddd-qc/cell-proxy';
import { encodeVinesJoinInfo, decodeVinesJoinInfo, isStewardedProperties } from '../../webapp/src/join-info';

// A standalone share code must carry `stewarded`: DNA properties are part of the DNA hash,
// so a joiner who installs with the manifest defaults would land on a different network
// than a creator who installed stewarded.

const base = { happSha256: 'abc', happId: 'vines-1', networkSeed: 'seed', bootstrapUrls: [], customName: 'Team' };

test('a stewarded share code round-trips the flag', () => {
  const code = encodeVinesJoinInfo({ ...base, stewarded: true });
  const decoded = decodeVinesJoinInfo(code);
  assert.strictEqual(decoded.stewarded, true);
  assert.strictEqual(decoded.networkSeed, 'seed');
  assert.strictEqual(decoded.customName, 'Team');
});

test('a share code made before the flag existed decodes as unstewarded', () => {
  const old = encodeHappJoinInfo(base.happSha256, base.happId, base.networkSeed, [], base.customName);
  const decoded = decodeVinesJoinInfo(old);
  assert.isUndefined(decoded.stewarded);
  assert.strictEqual(decoded.happId, 'vines-1');
});

test('the generic decoder still reads a Vines share code', () => {
  const code = encodeVinesJoinInfo({ ...base, stewarded: true });
  assert.strictEqual(decodeHappJoinInfo(code).networkSeed, 'seed');
});

test('the installed cell properties say whether the space is stewarded', () => {
  assert.isTrue(isStewardedProperties(encode({ groupName: 'x', stewardship: 'installer', stewards: [] })));
  assert.isFalse(isStewardedProperties(encode({ groupName: 'x', stewardship: 'everyone', stewards: [] })));
  assert.isFalse(isStewardedProperties(encode({ groupName: 'x' })));
  /** The old flag no longer counts */
  assert.isFalse(isStewardedProperties(encode({ groupName: 'x', stewarded: true, stewards: [] })));
});
