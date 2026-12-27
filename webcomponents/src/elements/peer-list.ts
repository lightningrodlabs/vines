import {html, css, TemplateResult} from "lit";
import {customElement, property, state} from "lit/decorators.js";
import {localized, msg, str} from '@lit/localize';

import {AgentId, NetworkInfoResponse, ZomeElement} from "@ddd-qc/lit-happ";

import "@shoelace-style/shoelace/dist/components/avatar/avatar.js"
import "@shoelace-style/shoelace/dist/components/badge/badge.js"
import "@shoelace-style/shoelace/dist/components/tooltip/tooltip.js";
import "@shoelace-style/shoelace/dist/components/input/input.js";
import {Profile as ProfileMat, ProfilesAltPerspective, ProfilesAltZvm,} from "@ddd-qc/profiles-dvm";
import {renderProfileAvatar} from "../render";
import {
    AgentPubKeyB64,
    NetworkMetrics,
    Timestamp,
    TransportStats
} from "@holochain/client";
import {consume} from "@lit/context";
import {networkCallerContext, networkStatsContext} from "../contexts";
import {NetworkStatsSource} from "../network-stats-source";
import {NetworkCaller} from "@ddd-qc/lit-happ/dist/NetworkCaller";
import {timeSince} from "../features/timezone/utils";


type PeerStatus = {
    //isConnected: boolean, // make two categories
    isDirect: boolean, // display tag
    lastSeenGossip: Timestamp, // display if not connected
    errors: number, //display warning icon if errors > 0
    completedRounds: number, // display number when hovered

    connectedSince: Timestamp, // tooltip
    hasMeta: boolean,
}


/** @element peer-list */
@localized()
@customElement("peer-list")
export class PeerList extends ZomeElement<ProfilesAltPerspective, ProfilesAltZvm> {

  constructor() {
    super(ProfilesAltZvm.DEFAULT_ZOME_NAME);
  }

  @consume({context: networkCallerContext, subscribe: true})
  @property() networkCaller!: NetworkCaller;

  /** Transport stats: from Moss when running in it, so listing who is connected
   *  needs no call of its own. See network-stats-source.ts. */
  @consume({context: networkStatsContext, subscribe: true})
  @property() statsSource?: NetworkStatsSource;

  @property({type: Boolean}) self: boolean = false;

  /** The list is for choosing a person: a click anywhere on a row chooses, so rows have no Hide button */
  @property({type: Boolean}) pick: boolean = false;

  @state() private _showHidden: boolean = false;

  /** Hiding a person applies to one group */
  private hideKey(agentId: AgentId): string {
    return `hide-${this.cell.address.dnaId.b64}-${agentId.b64}`;
  }

  private setHidden(e: Event, agentId: AgentId, hidden: boolean) {
    e.preventDefault(); e.stopPropagation();
    if (hidden) {
      localStorage.setItem(this.hideKey(agentId), "true");
    } else {
      localStorage.removeItem(this.hideKey(agentId));
    }
    this.requestUpdate();
  }


    /** After first render only */
    override async firstUpdated() {
        this.statsSource?.onUpdate(() => this.requestUpdate());
        /** Register loop callback */
        this.networkCaller!.addCallback((r: NetworkInfoResponse) => {
            //console.log("TransportStats:", s.peer_urls);
            //console.log("NetworkMetrics:", m.gossip_state_summary.peer_meta);
            if (r.error != undefined) {
                // n/a
            } else {
                this.requestUpdate();
            }
        });
    }


    _peerStatusMap: Map<AgentPubKeyB64, PeerStatus> = new Map();

    /** Update peerStatusMap before render */
    override async willUpdate(_changedProperties: Map<string | number | symbol, unknown>) {
        if (this.perspective.profiles.size <= 1) {
            return;
        }
        /** Build peer status map. Needs transport stats only: connections are
         *  what say who is online, and they cover peers who joined vines from a
         *  phone and so are not group members Moss knows about. Gossip metrics,
         *  when there are any, only add detail. Rebuilt from scratch each time,
         *  so a peer who disconnects stops showing as connected. */
        const statsLogs = this.networkCaller.networkStatsLogs;
        const latestStats: TransportStats | undefined = this.statsSource?.latest()
            ?? (statsLogs.length? statsLogs[statsLogs.length - 1]![1] : undefined);
        if (latestStats) {
            const metricsLogs = this.networkCaller.networkMetricsLogs;
            const latestMetrics: NetworkMetrics | undefined = metricsLogs.length? metricsLogs[metricsLogs.length - 1]![1] : undefined;
            const map: Map<AgentPubKeyB64, PeerStatus> = new Map();

            // remap peerMeta map to use pub key instead of peer url
            const peerMetaMap = Object.fromEntries(
                Object.entries(latestMetrics? latestMetrics.gossip_state_summary.peer_meta : {}).map(([key, value]) => {
                    const newKey = key.split('/').at(-1) ?? key;
                    return [newKey, value];
                })
            );
            for (const connection of latestStats.connections) {
                const thisAgentPeerMeta = peerMetaMap[connection.pub_key];
                const peerStatus: PeerStatus = {
                    isDirect: connection.is_direct,
                    connectedSince: connection.opened_at_s,
                    hasMeta: false,
                    errors: 0,
                    completedRounds: 0,
                    lastSeenGossip: 0,
                }
                if (thisAgentPeerMeta) {
                    peerStatus.hasMeta = true;
                    peerStatus.completedRounds = thisAgentPeerMeta.completed_rounds ?? 0;
                    peerStatus.lastSeenGossip = thisAgentPeerMeta.last_gossip_timestamp ?? 0;
                    peerStatus.errors
                        = (thisAgentPeerMeta.local_errors ?? 0)
                        + (thisAgentPeerMeta.peer_busy ?? 0)
                        + (thisAgentPeerMeta.peer_terminated ?? 0)
                        + (thisAgentPeerMeta.peer_timeouts ?? 0)
                        + (thisAgentPeerMeta.peer_behavior_errors ?? 0)
                    ;
                }
                const agentId = await this.networkCaller.peerKeyToAgentId(connection.pub_key);
                if (agentId) {
                    map.set(agentId.b64, peerStatus);
                }
            }
            this._peerStatusMap = map;
        }
    }


  /** */
  override render() {
    //console.debug("<peer-list>.render()", this.perspective);
    const latestStats = this.statsSource?.latest();
    const netLogCount = this.networkCaller.networkMetricsLogs.length;
    const peerCount = latestStats
      ? latestStats.connections.length
      : netLogCount > 0
        ? Object.keys(this.networkCaller.networkMetricsLogs[netLogCount - 1]![1].gossip_state_summary.peer_meta).length
        : 0;

    const importedProfiles = new Set<AgentPubKeyB64>();
    for (const [ah, [profile, _ts]] of this.perspective.profiles.entries()) {
      if (profile.fields["imported"]) {
        importedProfiles.add(ah.b64);
      }
    }
    const profilesCount = Math.max(this.perspective.profiles.size - importedProfiles.size - 1 , 0); // remove self
    //console.debug("<peer-list>.render() profilesCount", profilesCount, importedProfiles.size);

    if (profilesCount == 0) {
        if (peerCount > 0) {
        return html`
          <div class="folks" style="color: var(--vines-ink-muted)">
              ${msg('No registered peers found')}
          </div>`;
        }
      return html`
          <div class="folks" style="color: var(--vines-ink-muted)">
              ${msg('No peers found')}
          </div>`;
    }

    /** Build peer list */
    const peers: [AgentId, PeerStatus | undefined, ProfileMat, Timestamp][] = [];
    for (const [agentId, profileId] of this.perspective.profileByAgent.entries()) {
      /* exclude self */
      if (!this.self && agentId.equals(this.cell.address.agentId)) {
        continue;
      }
      /* exclude imported profiles */
      if (importedProfiles.has(profileId.b64)) {
          continue;
      }
      const pair = this.perspective.profiles.get(profileId);
      if (!pair) {
        continue;
      }
      peers.push([agentId, this._peerStatusMap.get(agentId.b64), pair[0], pair[1]]);
    }

    //console.debug("peerStatusMap", this._peerStatusMap, peers);

    /** render each peer */
    const onlinePeerElems: TemplateResult<1>[] = [];
    const offlinePeerElems: TemplateResult<1>[] = [];
    let hiddenCount = 0;

    peers.map(([agentId, status, profile, _ts]) => {
        /** Check if profile is hidden */
        const isHidden = localStorage.getItem(this.hideKey(agentId)) !== null;
        if (isHidden) {
          hiddenCount += 1;
          if (!this._showHidden) {
            return;
          }
        }
        /** How long the connection is open: a detail, so only on hover */
        const connectedFor = status? msg(str`Connected for ${timeSince(new Date(status.connectedSince * 1000))}`) : ""; // in seconds
        const elem = html`
          <li class="folk">
            <div class="person" title=${connectedFor}
                 @click=${(_e: any) => this.dispatchEvent(new CustomEvent<AgentId>('avatar-clicked', {
                     detail: agentId,
                     bubbles: true,
                     composed: true
                 }))}>
              ${renderProfileAvatar(this, null, profile, "S")}
              <div class="name">${profile.nickname}</div>
            </div>
            ${isHidden? html`
              <ui5-button icon="show" tooltip=${msg("Show")}
                          @click=${(e: Event) => this.setHidden(e, agentId, false)}></ui5-button>
            ` : this.pick? html`` : html`
              <ui5-button icon="hide" tooltip=${msg("Hide")}
                          @click=${(e: Event) => this.setHidden(e, agentId, true)}></ui5-button>`}
          </li>
        `;
        if (status) {
            onlinePeerElems.push(elem);
        } else {
            offlinePeerElems.push(elem);
        }
      })

      const hiddenToggle = hiddenCount == 0? html`` : html`
          <ui5-button id="hidden-toggle" design="Transparent"
                      @click=${(e: Event) => {e.stopPropagation(); this._showHidden = !this._showHidden;}}>
              ${this._showHidden? msg("Hide hidden people") : msg("Show hidden people")} (${hiddenCount})
          </ui5-button>`;

      /** render all. Without stats or pings, who is online is not known, so there are no headings. */
      const isStatusKnown = this.networkCaller.isLooping() || !!latestStats;
      const heading = (title: string, elems: unknown[]) => isStatusKnown && elems.length > 0
        ? html`<div class="category-title">${title}</div>` : html``;
      return html`
        <div class="folks">
          ${heading(msg('Online'), onlinePeerElems)}
          ${onlinePeerElems}
          ${heading(msg('Offline'), offlinePeerElems)}
          ${offlinePeerElems}
          ${hiddenToggle}
          ${peerCount <= profilesCount
                  ? html``
                  : html`<div style="text-align:center">${peerCount - profilesCount} ${msg('unregistered peer(s)')}</div>`  }
        </div>
    `;
  }


  /** */
  static override get styles() {
    return [
      css`
          .category-title {
              color: var(--vines-ink-muted);
              font-size: large;
              padding:5px;
          }          
          
        .folks {
          overflow-y: auto;
        }
          
        .folk {
          display: flex;
          align-items: center;
          gap: 8px;
          list-style: none;
          margin: 2px;
        }

        .person {
          display: flex;
          align-items: center;
          flex-grow: 1;
          min-width: 0;
          border-radius: var(--vines-radius-m);
          cursor: pointer;
        }

        .person:hover {
          background: var(--vines-row-hover);
        }

        .name {
          margin: 0 10px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          font-size: 16px;
          font-weight: bold;
        }

        .folk > img {
          width: 50px;
          border-radius: 10000px;
        }

        .avatar-badge {
          margin-left: -15px;
          vertical-align: bottom;
        }

        .avatar-badge::part(base) {
          border: 1px solid;
          padding-top: 10px;
        }

        sl-tooltip {
          display: inline;
        }
      `
    ];
  }
}
