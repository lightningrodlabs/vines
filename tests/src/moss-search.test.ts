// @vitest-environment happy-dom
import { assert, test } from 'vitest';

// The UI logs each record and each perspective. Keep the warnings and the errors.
console.log = console.debug = console.table = console.trace = () => {};

import { runScenario } from '@holochain-open-dev/tryorama';
import type { AppWebsocket } from '@holochain/client';
import { ActionId, EntryId } from '@ddd-qc/lit-happ';
import { GetStrategy } from '@holochain-open-dev/core-types';

import { VinesApp } from '../../webapp/src/vines-app';
import { ThreadsEntryType } from '../../webcomponents/src/bindings/threads.types';
import { defaultLimitations, defaultModeration } from '../../webcomponents/src/viewModels/threads.materialize';
import { getAssetInfo } from '../../we-applet/src/appletServices/getAssetInfo';
import { search, searchAssets, setSearchApp } from '../../we-applet/src/appletServices/search';
import { expectSearchContract } from './weave-test-kit/expect-search-contract';
import { fakeAppletHash } from './weave-test-kit/fake-weave-services';

const happPath = process.cwd() + '/../artifacts/vines.happ';
const appSource = { appBundleSource: { type: 'path' as const, value: happPath } };

async function waitFor<T>(what: string, fn: () => T | Promise<T>): Promise<NonNullable<T>> {
  const deadline = Date.now() + 30_000;
  for (;;) {
    const value = await fn();
    if (value) return value as NonNullable<T>;
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 50));
  }
}

// The Moss search of Vines reads the view models of the main view (`VinesApp.threadsDvm(i)`).
// This builds the UI's own `<vines-app>` as `VinesApp.fromWe()` does for the main view of one
// applet, without the calls to Moss (group profile, installer, Moss profiles), and waits for
// what it loads from the conductor at start. The element is not put in a page, so it does not render.
async function openMainView(appWs: AppWebsocket, appletId: EntryId): Promise<VinesApp> {
  const group = { appWs, appId: appWs.installedAppId, appletId, appletView: { type: 'main' } };
  const app = new VinesApp(undefined, [group as any], false);
  await waitFor('the main view to load', () => (app as any)._loadedLocal);
  // The conductor sends the records as signals. Wait until no more come.
  const perspective = app.threadsDvm(0).threadsZvm.perspective;
  const size = () => perspective.threads.size + perspective.beads.size + perspective.deletedThreads.size;
  for (let last = -1, same = 0; same < 10; ) {
    await new Promise((r) => setTimeout(r, 50));
    same = size() === last ? same + 1 : 0;
    last = size();
  }
  return app;
}

// Runs the tool's own Moss search (we-applet/src/appletServices) over threads and messages
// that a real conductor holds. The unit tests give `rankThreads` hand-built threads, so they
// cannot see a view model that reads a wrong field or a time in the wrong unit.
test('Moss search over real threads and messages follows the search contract', async () => {
  await runScenario(async (scenario) => {
    const startedAt = Date.now();
    const alice = await scenario.addPlayerWithApp(appSource);
    const appWs = alice.appWs as AppWebsocket;
    const dnaHash = alice.namedCells.get('rVines')!.cell_id[0];
    const appletId = new EntryId(fakeAppletHash());

    // First session: the main view where the person writes.
    const writer = await openMainView(appWs, appletId);
    const dvm = writer.threadsDvm(0);
    const zvm = dvm.threadsZvm;
    // vines-page.ts onCreateTopic()
    const topic = async (title: string): Promise<ActionId> => {
      const ah = await zvm.publishSemanticTopic(title);
      await waitFor(`the topic ${title}`, () => zvm.perspective.semanticTopics.get(ah));
      return ah;
    };
    // vines-page.ts onConfirmedCreateThread(), with the default rules
    const thread = async (topicAh: ActionId, purpose: string, moderation = defaultModeration()): Promise<ActionId> => {
      const [_ts, ppAh] = await zvm.publishThreadFromSemanticTopic(appletId, topicAh, purpose, defaultLimitations(), moderation);
      await waitFor(`the thread ${purpose}`, () => zvm.perspective.threads.get(ppAh));
      return ppAh;
    };
    // vines-page.ts onCreateTextMessage()
    const say = async (ppAh: ActionId, text: string): Promise<ActionId> => {
      const ah = await dvm.publishMessage(ThreadsEntryType.TextBead, text, ppAh);
      await waitFor(`the message ${text}`, () => zvm.perspective.getBeadInfo(ah));
      return ah;
    };

    const animals = await topic('Animals');
    const zebraPark = await topic('Zebra park');

    // One thread per place where the search reads the word, oldest first.
    const byPurpose = await thread(animals, 'zebra-stripes');
    const byTopic = await thread(zebraPark, 'general');
    const byMessages = await thread(animals, 'feeding');
    const edited = await say(byMessages, 'The first ZEBRA eats grass');
    await say(byMessages, 'Hay for the horses');
    const second = await say(byMessages, 'A second zebra\ndrinks water');
    const editedTo = await say(byMessages, 'Carrots');
    const editedFrom = await say(byMessages, 'A zebra mistake');
    // A thread that gets the word through a new title (vines-page.ts onEditChannel()).
    const renamedTo = await thread(animals, 'plain-name');
    await zvm.editThreadTitle(renamedTo, 'zebra-renamed');
    // A hidden thread (my-threads-lister.ts). The search does not read the hidden state.
    const hidden = await thread(animals, 'zebra-hidden');
    await zvm.hideSubject(hidden);

    // Threads that must not match.
    const plain = await thread(animals, 'horses');
    await say(plain, 'Horses only');
    const renamedFrom = await thread(animals, 'zebra-before');
    await zvm.editThreadTitle(renamedFrom, 'ponies');
    // A thread that its one moderator may delete (rules-edit.ts), deleted as in vines-page.ts onDeleteChannel().
    const deletable = { ...defaultModeration(), moderators: [dvm.cell.address.agentId.hash], canDeleteThread: true };
    const deleted = await thread(animals, 'zebra-old', deletable);
    const deletedMessage = await say(deleted, 'A zebra that is gone');
    await zvm.zomeProxy.deleteParticipationProtocol(deleted.hash);
    // A thread that the person does not open in the second session.
    const notOpened = await thread(animals, 'drinking');
    await say(notOpened, 'A zebra at the pond');

    // Edited messages (chat-text-edit.ts). Each new text is a message in a thread that belongs to the first message.
    await zvm.editMyTextBead(edited, 'The first ZEBRA eats hay');
    await zvm.editMyTextBead(editedTo, 'Carrots for the zebra foal');
    await zvm.editMyTextBead(editedFrom, 'A mistake');

    // A message without the word, written last, makes its thread the most recent hit.
    await say(byTopic, 'Good morning');

    // Second session: Moss starts the main view again and sends the search to it.
    // Nothing is left in memory, so the search reads what the conductor returns.
    const app = await openMainView(appWs, appletId);
    const reader = app.threadsDvm(0).threadsZvm;
    // The main view loads the threads at start, and the messages of a thread when the person
    // opens it (chat-thread-view.ts loadlatestMessages()).
    for (const ppAh of [byMessages, byTopic, plain]) {
      await reader.pullLatestBeads(ppAh, undefined, undefined, 20);
    }
    // A message that the view loads alone, as for a favorite or a notification.
    await reader.fetchUnknownBead(deletedMessage, GetStrategy.Local);
    setSearchApp(app);

    const hits = await expectSearchContract({
      // The services that `setupVinesMainView()` in we-applet/src/setup.ts gives to Moss.
      services: { search, searchAssets },
      client: appWs,
      query: 'zebra',
      dnaHash,
      startedAt,
      expected: [
        { hash: byPurpose.hash, name: 'Animals / zebra-stripes' },
        { hash: byTopic.hash, name: 'Zebra park / general' },
        { hash: byMessages.hash, name: 'Animals / feeding', matches: ['ZEBRA', 'zebra'] },
        { hash: renamedTo.hash, name: 'Animals / zebra-renamed' },
        { hash: hidden.hash, name: 'Animals / zebra-hidden' },
      ],
      absent: [plain.hash, renamedFrom.hash, deleted.hash, notOpened.hash],
      // Most recent first.
      order: [byTopic.hash, byMessages.hash, hidden.hash, renamedTo.hash, byPurpose.hash],
    });

    const hitOf = (ppAh: ActionId) => hits.find((h) => new ActionId(h.wal.hrl[1]).equals(ppAh))!;
    // A match in the name gives no `matches`.
    for (const ppAh of [byPurpose, byTopic, renamedTo, hidden]) assert.equal(hitOf(ppAh).matches, undefined);
    // Each matching message is one match, newest first, in its latest text. A match opens the first message.
    const found = hitOf(byMessages);
    assert.deepEqual(
      found.matches.map((m: any) => `${m.snippet.before}[${m.snippet.match}]${m.snippet.after}`),
      ['Carrots for the [zebra] foal', 'The first [ZEBRA] eats hay', 'A second [zebra] drinks water'],
    );
    assert.deepEqual(found.matches.map((m: any) => m.openContext.beadAh), [editedTo.b64, edited.b64, second.b64]);
    assert.equal(found.matchCount, undefined);
    assert.equal(found.lastModified, found.matches[0].timestamp);
    assert.ok(hitOf(byTopic).lastModified > found.lastModified);

    // Moss can resolve each hit. `getAssetInfo` gives the title of the thread without its topic,
    // so the kit's check (the same name as the hit) does not apply.
    const recordInfo = { roleName: 'rVines', integrityZomeName: 'threads_integrity', entryType: 'participation_protocol' };
    for (const hit of hits) {
      const info = await getAssetInfo(appWs, hit.wal, recordInfo);
      assert.ok(info?.name && info.icon_src);
      assert.ok(hit.assetInfo.name.endsWith(` / ${info.name}`), `${hit.assetInfo.name} does not end with ${info.name}`);
    }
  });
});
