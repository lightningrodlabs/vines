import {css, html, PropertyValues} from "lit";
import {consume} from "@lit/context";
import {repeat} from "lit/directives/repeat.js";
import {property, state, customElement} from "lit/decorators.js";
import {ActionId, ActionIdMap, AgentId, DnaId, DnaMultiElement, ViewModel} from "@ddd-qc/lit-happ";
import {selectGroupThreadEvent} from "../../events";
import {groupIconStyle, personThreads, renderGroupIcon} from "../../groups";
import {distinctNames} from "../../person";
import {ThreadsDvm} from "../../viewModels/threads.dvm";
//import {ThreadsPerspective} from "../viewModels/threads.perspective";
import {msg} from "@lit/localize";
//import {ts2day} from "../../render";
import {weClientContext} from "../../contexts";
import {Thread} from "../../viewModels/thread";
import {sharedStyles} from "../../styles";
import {WeServicesEx} from "@ddd-qc/we-utils";
import {determinerGroupProfile} from "../../utils";
import {ts2day} from "../timezone/utils";
import {ScrollKeeper} from "./scroll-keeper";


/**
 * @element
 */
@customElement("chat-thread-multi-view")
export class ChatThreadMultiView extends DnaMultiElement<ThreadsDvm> {
  /** */
  constructor() {
    super(ThreadsDvm.DEFAULT_BASE_ROLE_NAME);
  }


  /** -- Properties -- */

  /** Hash of agent DMs to display */
  @property() agent?: AgentId;
  /** Hash of bead to focus */
  @property() beadAh?: ActionId;

  @consume({context: weClientContext, subscribe: true})
  weServices!: WeServicesEx;

  // /** Observed perspective from zvm */
  // @property({type: Object, attribute: false, hasChanged: (_v, _old) => true})
  // threadsPerspective!: ThreadsPerspective;

  // @consume({context: onlineLoadedContext, subscribe: true})
  // onlineLoaded!: boolean;


  /** -- State variables -- */

  @state() _loading = true;

  /** Shared with the main and asset views: see scroll-keeper.ts. The host is
   *  the scroller and #content is what grows as messages render. */
  private _keeper = new ScrollKeeper({
    scroller: () => this,
    content: () => this.shadowRoot!.getElementById("content"),
    onNearTop: () => {this.loadAllPreviousMessages();},
  });

  /** The bead the view has already scrolled to, so a re-render does not do it again. */
  private _scrolledToBead: string = "";


  /** -- Getters -- */

  /** return DM ppAh for each dna */
  get dmThreads(): [DnaId, ActionId][] {
    const threads: [DnaId, ActionId][] = [];
    for (const dvm of this._dvms.values()) {
      //console.log("<chat-thread-multi-view> dvm", dvm.cell.address.dnaId);
      const ppAh = dvm.threadsZvm.perspective.dmAgents.get(this.agent!);
      if (ppAh) {
        threads.push([dvm.cell.address.dnaId, ppAh]);
      }
    }
    return threads;
  }


  /** -- Methods -- */

  /** A new message or name changes a zvm, which does not notify the subscribers of its dvm */
  private _zvms: Map<string, ViewModel[]> = new Map();

  private watchZvms(dnaId: DnaId, dvm: ThreadsDvm) {
    this._zvms.get(dnaId.b64)?.forEach((zvm) => zvm.unsubscribe(this));
    const zvms = [dvm.threadsZvm, dvm.profilesZvm];
    zvms.forEach((zvm) => zvm.subscribe(this, ''));
    this._zvms.set(dnaId.b64, zvms);
  }

  override connectedCallback() {
    super.connectedCallback();
    for (const [dnaId, dvm] of this._dvms.entries()) {
      this.watchZvms(dnaId, dvm);
    }
  }


  /** In dvmUpdated() this._dvm is not already set */
  protected override async dvmUpdated(dnaId: DnaId, newDvm: ThreadsDvm, _oldDvm?: ThreadsDvm): Promise<void> {
    //console.debug("<chat-thread-multi-view>.dvmUpdated()", cellAddress.b64, newDvm.threadsZvm.cell.address.dnaId.b64);
    this.watchZvms(dnaId, newDvm);
    await this.loadlatestMessages(newDvm);
    /** The dvm is stored after this returns, and that alone does not trigger a render */
    setTimeout(() => this.requestUpdate());
  }


  /** Don't update during loading of beads */
  override shouldUpdate(changedProperties: PropertyValues<this>) {
    //console.log("<chat-thread-multi-view>.shouldUpdate()", changedProperties, this._loading);
    const shouldnt = !super.shouldUpdate(changedProperties);
    if (shouldnt) {
      return false;
    }
    if (changedProperties.has("_loading") || changedProperties.has("agent")) {
      return true;
    }
    return !this._loading;
  }


  /** */
  protected override async willUpdate(changedProperties: PropertyValues<this>) {
    super.willUpdate(changedProperties);
    this._keeper.beforeRender();
    /** Fetch notifSetting for current thread */
    const prevAgent = changedProperties.get("agent") as AgentId | undefined;
    if (prevAgent) {
      this.markSeen(prevAgent);
    }
    if (changedProperties.has("agent") && this.agent) {
      for (const dvm of this._dvms.values()) {
        const ppAh = dvm.threadsZvm.perspective.dmAgents.get(this.agent);
        if (!ppAh) {
          continue;
        }
        this.loadlatestMessages(dvm);
        if (!dvm.threadsZvm.perspective.notifSettings.get(ppAh)) {
          dvm.threadsZvm.pullNotifSettings(ppAh).catch((e) => console.warn("pullNotifSettings() failed", e));
        }
      }
    }
  }


  /** */
  protected override async updated(_changedProperties: PropertyValues) {
    this._keeper.attach();
    this._keeper.afterRender();
    /** Scroll to the requested bead, once: this runs on every update, and the
     *  reader may have moved on since. */
    if (this.beadAh && this.beadAh.b64 != this._scrolledToBead) {
      const beadItem = this.shadowRoot!.getElementById(this.beadAh.b64);
      if (beadItem) {
        this._scrolledToBead = this.beadAh.b64;
        this._keeper.reveal(beadItem);
      }
    }
    /** Set background according to load state */
    if (this._loading) {
      this.style.background = "var(--vines-surface-2)";
    } else {
      this.style.background = "var(--vines-surface)";
    }
  }


  /** */
  override disconnectedCallback() {
    super.disconnectedCallback();
    if (this.agent) {
      this.markSeen(this.agent);
    }
    this._zvms.forEach((zvms) => zvms.forEach((zvm) => zvm.unsubscribe(this)));
    this._zvms.clear();
    this._keeper.detach();
  }


  /** What arrived while the conversation was open counts as read, in every group it is in */
  private markSeen(agent: AgentId) {
    for (const dvm of this._dvms.values()) {
      const ppAh = dvm.threadsZvm.perspective.dmAgents.get(agent);
      if (ppAh) {
        dvm.threadsZvm.commitThreadProbeLog(ppAh).catch((e) => console.warn("commitThreadProbeLog() failed", e));
      }
    }
  }


  /** Sending a message means wanting to see it, wherever the reader was. */
  jumpToNewest() {
    this._keeper.follow();
  }


  /** */
  protected loadlatestMessages(dvm: ThreadsDvm) {
    console.log("<chat-thread-multi-view>.loadlatestMessages() probe", this.agent, !!dvm);
    /** Opening a conversation starts at the newest message. */
    this._keeper.follow();
    this._scrolledToBead = "";
    if (!this.agent) {
      this._loading = false;
      return;
    }
    const ppAh = dvm.threadsZvm.perspective.dmAgents.get(this.agent);
    if (ppAh) {
      dvm.threadsZvm.pullLatestBeads(ppAh, undefined, undefined, 20)
        .then(async () => {
          this._loading = false;
          await dvm.threadsZvm.commitThreadProbeLog(ppAh);
        })
        .catch((e) => {
          /** Refused as a repeat when the same conversation is opened twice quickly */
          this._loading = false;
          console.warn("<chat-thread-multi-view>.loadlatestMessages() failed", e);
        });
      this._loading = true;
    }
  }


  /** */
  async loadPreviousMessages(dvm: ThreadsDvm): Promise<void> {
    const ppAh = dvm.threadsZvm.perspective.dmAgents.get(this.agent!);
    if (!ppAh) {
      return;
    }
    const beginningReached = dvm.threadsZvm.perspective.hasReachedBeginning(ppAh);
    console.log("loadPreviousMessages() beginningReached = ", beginningReached);
    if (beginningReached) {
      return;
    }
    this._loading = true;
    await dvm.threadsZvm.probePreviousBeads(ppAh, 10);
    this._loading = false;
  }


  /** */
  override render() {
    //console.log("<chat-thread-multi-view>.render()", this._loading, this._dvms.size, this.dmThreads.length, this.agent, this.beadAh);
    /** */
    if (this.agent === undefined) {
      return html`<div style="margin:auto; color: var(--vines-negative);font-weight: bold;font-size: 3rem">${msg("No peer selected")}</div>`;
    }
    if (!this.dmThreads.length) {
      return html`<ui5-busy-indicator delay="50" size="L" active style="width:100%; height:100%; color: var(--vines-accent-soft)"></ui5-busy-indicator>`;
    }

    /** Merge trees */
    const [firstDnaId, firstPpAh] = this.dmThreads[0]!;
    const firstDvm: ThreadsDvm = this._dvms.get(firstDnaId)!;
    //const firstThread = firstDvm.threadsZvm.perspective.getParticipationProtocol(firstPpAh)!;
    const firstThread = firstDvm.threadsZvm.perspective.threads.get(firstPpAh)!;
    const mergedThread = new Thread(firstThread.pp, undefined, /* FIXME firstDvm.cell.dnaModifiers.origin_time*/ 0, firstThread.creationTime, firstThread.author);
    console.log("<chat-thread-multi-view> mergedThread start", mergedThread);
    const dnaIdMap: ActionIdMap<DnaId> = new ActionIdMap();
    const groupNames: string[] = [];
    for (const [dnaId, ppAh] of this.dmThreads) {
      const dvm = this._dvms.get(dnaId)!;
      const groupProfile = determinerGroupProfile(dvm.dnaProperties, [this.weServices, this.cells.findIndex((cell) => cell.address.dnaId.equals(dnaId))]);
      groupNames.push(groupProfile.name);
      const thread = dvm.threadsZvm.perspective.threads.get(ppAh)!;
      console.log("<chat-thread-multi-view> adding ${dnaId}", thread.getAll().length, mergedThread.getAll().length);
      thread.getAll().forEach((blm) => {
        dnaIdMap.set(blm.beadAh, dnaId);
        mergedThread.addItem(blm);
      });
    }
    console.log("<chat-thread-multi-view> mergedThread:");
    mergedThread.print();

    const all = mergedThread.getAll();
    const threads = personThreads(this.agent, [...this._dvms.values()], this.cells, this.weServices);
    let markedDna: DnaId | undefined = undefined as DnaId | undefined;

    /** Render chat-header */
    let maybeHeader = html``;
    let hasReachedBeginning = true;
    for (const dvm of this._dvms.values()) {
      const ppAh = dvm.threadsZvm.perspective.dmAgents.get(this.agent);
      if (ppAh) {
        hasReachedBeginning &&= dvm.threadsZvm.perspective.hasReachedBeginning(ppAh);
      }
    }
    if (hasReachedBeginning) {
      maybeHeader = html`
        <cell-context .cell=${firstDvm.cell}>
          <chat-header .threadHash=${firstPpAh} .groupNames=${groupNames}
                       .names=${distinctNames(threads.map((t) => t.profile)).join(" / ")}></chat-header>
        </cell-context>`;
    }


    /** render each bead */
      //let passedLog = false;
    let currentDay = "";
    /** The previous message in each group */
    const prevBeads: Map<string, ActionId> = new Map();
    // <abbr title="${agent ? agent.nickname : "unknown"}">[${date_str}] ${tuple[2]}</abbr>
    let chatItems = Object.values(all).map(
      (blm) => {
        let hr = html``;
        // /** 'new' <hr> if bead is older than initial latest ProbeLogTime */
        // const initialProbeLogTs = this._dvm.perspective.initialThreadProbeLogTss.get(this.threadHash);
        // console.log("<chat-thread-view> thread.latestProbeLogTime", initialProbeLogTs, thread.latestProbeLogTime, blm.creationTime, blm.beadAh);
        // if (!passedLog && initialProbeLogTs && blm.creationTime > initialProbeLogTs) {
        //   const beadDateStr = "New" // prettyTimestamp(initialProbeLogTs);
        //   passedLog = true;
        //   hr = html`
        //       <div style="display: flex; flex-direction: row">
        //           <div style="border-top: 2px solid red; flex-grow: 1; height: 0px"></div>
        //       </div>
        //   `;
        // }

        let timeHr = html``;
        const day = ts2day(blm.creationTime); // FIXME
        //const myTimeZone = (this._dvm.profilesZvm.getMyProfile()!.fields['timezone']!;
        //const day = formatTime(blm.creationTime, myTimeZone);

        if (day != currentDay) {
          currentDay = day;
          timeHr = html`
            <div style="display: flex; flex-direction: row">
                <hr class="timeHr"/>
                <div style="font-size:small; color: var(--vines-ink-muted);padding-left: 3px; padding-right:3px;">
                    ${day}
                </div>
                <hr class="timeHr" />
            </div>
        `;
        }

        /** Name the group wherever it changes, if there is more than one */
        const dnaId = dnaIdMap.get(blm.beadAh)!;
        const dvm = this._dvms.get(dnaId)!;
        let groupMark = html``;
        if (threads.length > 1 && (!markedDna || !markedDna.equals(dnaId))) {
          const group = threads.find((t) => t.group.dnaId.equals(dnaId))!.group;
          groupMark = html`<div class="groupMark">${renderGroupIcon(group, 20)}<span>${group.name}</span><hr/></div>`;
        }
        const isRunStart = !markedDna || !markedDna.equals(dnaId);
        markedDna = dnaId;

        let chatItem = html`
            <cell-context .cell=${dvm.cell}
                          @reply-clicked=${(e: CustomEvent<ActionId>) => {
                            /** A reply goes to the group of the message it answers */
                            e.stopPropagation();
                            this.dispatchEvent(selectGroupThreadEvent({
                              dnaId, replyTo: e.detail, thread: dvm.threadsZvm.perspective.dmAgents.get(this.agent!)!,
                            }));
                          }}>
              <chat-item id=${blm.beadAh.b64} .hash=${blm.beadAh} .prevBeadAh=${prevBeads.get(dnaId.b64)}
                         .showMeta=${isRunStart} .ownRight=${true}
                         style="${this.beadAh && blm.beadAh.equals(this.beadAh)? "background: var(--vines-surface-tint)" : ""}">
              </chat-item>
            </cell-context>
        `;

        prevBeads.set(dnaId.b64, blm.beadAh);
        /** Keyed: a message must not take over the element of one in another group */
        return {key: blm.beadAh.b64, tmpl: html`${timeHr}${hr}${groupMark}${chatItem}`};
      }
    );


    /** Oldest first, top to bottom. The header and the history spinner sit
     *  above the messages, at the older end. The spinner for a conversation
     *  with nothing to show yet fills the pane instead. */
    const busyHistory = html`
      <ui5-busy-indicator delay="50" size="M" active
                          style="width:100%; margin-bottom:20px; margin-top:20px;"></ui5-busy-indicator>`;
    return html`
      ${this._loading && chatItems.length == 0? html`
        <ui5-busy-indicator delay="50" size="L" active
                            style="width:100%; height:100%; margin:auto;"></ui5-busy-indicator>` : html``}
      <div id="content">
        ${maybeHeader}
        ${this._loading && chatItems.length > 0? busyHistory : html``}
        ${repeat(chatItems, (item) => item.key, (item) => item.tmpl)}
      </div>
    `;
  }


  /** The reader scrolled up to the top: older messages from every group. */
  async loadAllPreviousMessages(): Promise<void> {
    if (this._loading) {
      return;
    }
    for (const dvm of this._dvms.values()) {
      await this.loadPreviousMessages(dvm);
    }
  }


  /** */
  static override get styles() {
    return [
      sharedStyles,
      groupIconStyle,
      css`
        :host {
          flex:1;
          overflow-y: scroll;
          display: flex;
          /* See chat-thread-view: a plain top-anchored list, kept on the newest
             message by the ScrollKeeper. */
          flex-direction: column;
          /*gap:15px;*/
          height: inherit;
          background: var(--vines-surface);
          font-family: '72-Light';
        }

        /* Only carries the group of a message. Without this the messages are laid out
           inline, so the hover highlight does not show. */
        cell-context {
          display: contents;
        }

        .groupMark {
          display: flex;
          align-items: center;
          gap: 8px;
          margin: 12px 10px 4px;
          font-size: var(--vines-text-m);
          font-weight: bold;
          color: var(--vines-ink);
        }

        .groupMark hr {
          flex-grow: 1;
          border: none;
          border-top: 1px solid var(--vines-border);
        }

        #content {
          display: flex;
          flex-direction: column;
          /* A short conversation sits at the bottom, by the input bar. */
          margin-top: auto;
        }
      `,
    ];
  }
}
