import {css, html, PropertyValues} from "lit";
import {customElement, property, state} from "lit/decorators.js";
import {repeat} from "lit/directives/repeat.js";
import {localized, msg} from "@lit/localize";
import "@ui5/webcomponents/dist/BusyIndicator.js";
import {delay} from "@ddd-qc/lit-happ";
import {GetStrategy} from "@holochain-open-dev/core-types";
import {threadJumpEvent} from "../../events";
import {groupIconStyle, groupLook, renderGroupIcon} from "../../groups";
import {isEditThread, parseSearchInGroups, searchedThreadName, searchMessages} from "../../search-messages";
import {ThreadsDvm} from "../../viewModels/threads.dvm";
import {GroupsElement} from "../groups-element";


const PAGE_SIZE = 50;

/**
 * The messages that match a search, of the open group or, in the unified view, of all groups.
 * @element
 */
@localized()
@customElement("search-result-panel")
export class SearchResultPanel extends GroupsElement {

  /** What the user typed */
  @property() searchText: string = "";

  @state() private _limit = PAGE_SIZE;
  /** Groups that still load their messages */
  @state() private _loadingCount = 0;

  /** Threads that were loaded for a search, or are being loaded */
  private _requested: Set<string> = new Set();


  /** Only the threads that the user opened are in memory. A search looks at all of them. */
  private async loadMessages(dvm: ThreadsDvm): Promise<void> {
    const zvm = dvm.threadsZvm;
    const wanted = Array.from(zvm.perspective.threads.entries())
      .filter(([ppAh, thread]) => !thread.hasSearchedOldestBead && !this._requested.has(ppAh.b64) && !isEditThread(thread));
    if (wanted.length == 0) {
      return;
    }
    wanted.forEach(([ppAh, _thread]) => this._requested.add(ppAh.b64));
    this._loadingCount += 1;
    try {
      for (const [ppAh, thread] of wanted) {
        for (let attempt = 0; attempt < 3 && !thread.hasSearchedOldestBead && this.isConnected; attempt += 1) {
          /** It gives up when another part of the app asks for the same at the same time */
          if (attempt > 0) await delay(1000);
          try {
            await zvm.pullAllBeads(ppAh, GetStrategy.Local);
          } catch (e: any) {
            console.warn("<search-result-panel> loading thread failed", ppAh.b64, e);
          }
        }
        /** Closed before it was done */
        if (!this.isConnected) this._requested.delete(ppAh.b64);
      }
    } finally {
      this._loadingCount -= 1;
    }
  }


  /** */
  protected override willUpdate(changedProperties: PropertyValues<this>) {
    super.willUpdate(changedProperties);
    if (changedProperties.has("searchText")) {
      this._limit = PAGE_SIZE;
    }
  }

  /** */
  protected override updated(changedProperties: PropertyValues<this>) {
    super.updated(changedProperties);
    if (this.searchText.trim()) {
      this.dvms.forEach((dvm) => /*await*/ this.loadMessages(dvm));
    }
  }


  /** */
  override render() {
    const dvms = this.dvms;
    const parameters = parseSearchInGroups(this.searchText, dvms);
    const found = dvms.flatMap((dvm, i) => searchMessages(dvm, parameters[i]!).map((message) => ({dvm, message})));
    found.sort((a, b) => b.message.sentTime - a.message.sentTime);
    const hasGroups = this.cells.length > 1;

    return html`
      <div class="header">
        <ui5-title>${found.length} ${msg("Results for")} "${this.searchText.trim()}"</ui5-title>
        <ui5-busy-indicator size="S" ?active=${this._loadingCount > 0}></ui5-busy-indicator>
      </div>
      <div class="results">
        ${repeat(found.slice(0, this._limit), ({message}) => message.beadAh.b64, ({dvm, message}) => {
          const group = groupLook(dvm, this.cells, this.weServices);
          return html`
            <div class="result" @click=${(_e: any) => {
              const event = threadJumpEvent(message.ppAh, undefined, dvm.cell.address.dnaId);
              event.detail.bead = message.beadAh;
              this.dispatchEvent(event);
            }}>
              <div class="place">
                ${hasGroups? html`${renderGroupIcon(group, 16)}<b>${group.name}</b><span>·</span>` : html``}
                <span class="thread">${searchedThreadName(dvm, message.ppAh)}</span>
              </div>
              <cell-context .cell=${dvm.cell}>
                <chat-item .hash=${message.beadAh} shortmenu></chat-item>
              </cell-context>
            </div>`;
        })}
        ${found.length > this._limit? html`
          <ui5-button design="Transparent" @click=${(_e: any) => this._limit += PAGE_SIZE}>${msg("Show more")}</ui5-button>` : html``}
      </div>
    `;
  }


  /** */
  static override get styles() {
    return [
      groupIconStyle,
      css`
        :host {
          display: flex;
          flex-direction: column;
          height: 100%;
        }

        .header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 10px;
          border-bottom: 1px solid var(--vines-border);
        }

        .results {
          flex: 1;
          min-height: 0;
          overflow-y: auto;
          display: flex;
          flex-direction: column;
        }

        .result {
          padding: 8px 5px;
          border-bottom: 1px solid var(--vines-border);
          cursor: pointer;
        }

        .result:hover {
          background: var(--vines-surface-tint);
        }

        .place {
          display: flex;
          align-items: center;
          gap: 5px;
          padding: 0 5px;
          font-size: small;
          color: var(--vines-ink-muted);
        }

        .thread {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
      `,
    ];
  }
}
