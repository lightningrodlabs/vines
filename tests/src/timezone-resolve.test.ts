import { assert, test } from 'vitest';

import { deviceTimeZone, resolveTimeZone } from '../../webcomponents/src/features/timezone/utils';

// A profile made in Moss carries no time zone, so times must follow the device
// rather than fall back to UTC.

test('deviceTimeZone returns the runtime time zone', () => {
  assert.equal(deviceTimeZone(), Intl.DateTimeFormat().resolvedOptions().timeZone);
});

test('resolveTimeZone keeps a time zone saved in the profile', () => {
  assert.equal(resolveTimeZone('Europe/Paris'), 'Europe/Paris');
});

test('resolveTimeZone uses the device time zone when the profile has none', () => {
  assert.equal(resolveTimeZone(undefined), deviceTimeZone());
  assert.equal(resolveTimeZone(''), deviceTimeZone());
});

test('resolveTimeZone uses the device time zone when the saved one is invalid', () => {
  assert.equal(resolveTimeZone('Not/AZone'), deviceTimeZone());
});
