// @vitest-environment happy-dom
import { assert, test } from 'vitest';

import { ActionId, AgentId } from '@ddd-qc/lit-happ';
import { ThreadsPerspectiveMutable } from '../../webcomponents/src/viewModels/threads.perspective';

// Each stored or removed reaction must count as a change, or the ZVM's notifySubscribers()
// (which compares comparable() snapshots) never tells the message to redraw. Counting beads
// with reactions misses every reaction on a bead that already has one.

const beadAh = ActionId.empty(1);
const me = AgentId.empty(2);

const same = (a: Object, b: Object) => Object.entries(a).toString() == Object.entries(b).toString();

test('a reaction on a bead that already has one changes the comparable snapshot', () => {
  const p = new ThreadsPerspectiveMutable();
  p.storeEmojiReaction(beadAh, me, '👍');
  const before = p.comparable();
  assert.isTrue(same(before, p.comparable()), 'stable when nothing changed');
  p.storeEmojiReaction(beadAh, me, '❤️');
  assert.isFalse(same(before, p.comparable()), 'a second reaction must register as a change');
});

test('removing one of several reactions changes the comparable snapshot', () => {
  const p = new ThreadsPerspectiveMutable();
  p.storeEmojiReaction(beadAh, me, '👍');
  p.storeEmojiReaction(beadAh, me, '❤️');
  const before = p.comparable();
  p.unstoreEmojiReaction(beadAh, me, '👍');
  assert.isFalse(same(before, p.comparable()), 'a removal must register as a change');
  assert.isFalse(p.hasEmojiReaction(beadAh, me, '👍'));
  assert.isTrue(p.hasEmojiReaction(beadAh, me, '❤️'));
});

test('storing a reaction twice is not a change', () => {
  const p = new ThreadsPerspectiveMutable();
  p.storeEmojiReaction(beadAh, me, '👍');
  const before = p.comparable();
  p.storeEmojiReaction(beadAh, me, '👍');
  assert.isTrue(same(before, p.comparable()));
});
