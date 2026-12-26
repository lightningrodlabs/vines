import {html, css} from 'lit';
import {property, customElement} from 'lit/decorators.js';
import {localized, msg} from '@lit/localize';

import "@shoelace-style/shoelace/dist/components/avatar/avatar.js"
import "@shoelace-style/shoelace/dist/components/color-picker/color-picker.js"
import "@shoelace-style/shoelace/dist/components/radio/radio.js";
import "@shoelace-style/shoelace/dist/components/radio-group/radio-group.js"
import {Profile as ProfileMat, ProfilesAltZvm} from "@ddd-qc/profiles-dvm";
import {AgentId, ZomeElement} from "@ddd-qc/lit-happ";
import {renderProfileAvatar} from "../../render";
import {toasty} from "../../toast";
import {ProfilesAltPerspective} from "@ddd-qc/profiles-dvm";
import {formatTime, formatTimezone, resolveTimeZone} from "../../features/timezone/utils";
import {LANGUAGE_NAMES} from "../../utils";


/**
 *
 */
@localized()
@customElement("profile-panel")
export class ProfilePanel extends ZomeElement<ProfilesAltPerspective, ProfilesAltZvm> {

  constructor() {
    super(ProfilesAltZvm.DEFAULT_ZOME_NAME);
  }

  @property() hash!: AgentId;

  private _profile: ProfileMat | undefined = undefined;

  /** In zvmUpdated() this._zvm is not already set! */
  protected override async zvmUpdated(newZvm: ProfilesAltZvm, _oldZvm?: ProfilesAltZvm): Promise<void> {
    console.log("<profile-panel>.zvmUpdated()");
    if (!this.hash) {
      return;
    }
    this._profile = newZvm.perspective.getProfile(this.hash);
    if (!this._profile) {
      this._profile = await newZvm.findProfile(this.hash)
      this.requestUpdate();
    }
  }


  /** -- Methods -- */

  /** */
  override render() {
    console.log("<profile-panel>.render()", this.hash, this._profile);

    if (!this.hash) {
      return html`
          <div>Missing AgentPubKey</div>`;
    }
    this._profile = this.perspective.getProfile(this.hash);
    if (!this._profile) {
      return this.hash.equals(this.cell.address.agentId)? html`
          <h3 style="margin:10px; color: var(--vines-negative);width:fit-content;">Please Setup Your Profile
              <ui5-button design="Transparent" icon="edit" tooltip=${msg("Settings")} style="margin-right: 5px;"
                          @click=${(e: any) => {
                              e.stopPropagation();
                              this.dispatchEvent(new CustomEvent('edit-profile', {
                                  detail: null,
                                  bubbles: true,
                                  composed: true
                              }));
                          }}></ui5-button>
          </h3>` : html`<h3 style="margin:10px; color: var(--vines-negative);">Missing Profile </h3>`
    }
    const timestamp = this.perspective.getProfileTs(this.hash)? this.perspective.getProfileTs(this.hash)! : 0;
    const avatar = renderProfileAvatar(this, this.hash, this._profile, "XL");

    const timezone = resolveTimeZone(this._zvm.getMyProfile()?.fields['timezone']);
    /** */
    return html`
        <div style="background: ${this._profile.fields['color']}; width: 100%; height: 70px;"></div>
        <div style="display: flex; flex-direction:row; min-height:60px;">
            <div style="flex-grow:1;"></div>
            ${this.hash.equals(this.cell.address.agentId)? html`
                <ui5-button design="Transparent" icon="edit" tooltip=${msg("Settings")} style="margin-right: 5px;"
                            @click=${(e: any) => {
                                e.stopPropagation();
                                this.dispatchEvent(new CustomEvent('edit-profile', {
                                    detail: null,
                                    bubbles: true,
                                    composed: true
                                }));
                            }}></ui5-button>
            ` : html``}
        </div>
        <div style="display: flex; flex-direction:column; padding:10px; margin:10px; border-radius: var(--vines-radius-l); background: var(--vines-surface-2); color: var(--vines-ink);">
            ${this._profile.fields["imported"]? html`<h4 style="margin:auto; margin-bottom:10px;">${msg('IMPORTED PROFILE')}</h4>`:html``}
            <div style="display: flex; flex-direction:row; align-items:center;">
                <h3>${this._profile.nickname}</h3>
                <div style="flex-grow:1;"></div>
                <ui5-button icon="number-sign" design="Transparent" tooltip=${msg("AgentPubKey") + ": " + this.hash.b64}
                            @click=${(_e: any) => {
                                navigator.clipboard.writeText(this.hash.b64);
                                toasty(msg("Copied AgentPubKey to clipboard"));
                            }}></ui5-button>
            </div>
            <hr style="width: 100%"/>

            ${this._profile.fields["imported"]? html`                 
                ${this._profile.fields["discordId"]? html`
                    <h5>${msg('Discord ID')}</h5>
                    <div class="info">${this._profile.fields['discordId']}</div>
                `:html``}
            ` : html`
            <h5>${msg('Language')}</h5>
            <div class="info" lang=${this._profile.fields['lang'] ?? ""}>${LANGUAGE_NAMES[this._profile.fields['lang'] ?? ""] ?? this._profile.fields['lang']}</div>

            <h5>${msg('Timezone')}</h5>
            <div class="info">
                ${this._profile.fields['timezone']? formatTimezone(this._profile.fields['timezone'], false) : msg('Not set')}
            </div>

            <h5>${msg('Joined date')}</h5>
            <div class="info">${formatTime(timestamp, timezone)}</div>
            ${!this.hash.equals(this.cell.address.agentId)? html`
                <h5 style="margin-bottom: 3px;">${msg('Send Direct Message')}</h5>
                <vines-input-bar .topic=${this._profile.nickname} .agentHash=${this.hash}></vines-input-bar>
            ` : html``}`}          
        </div>
        <div style="position:absolute; top:10px; left:10px">${avatar}</div>
    `;
  }


  /** */
  static override styles = [
    css`
      :host {
        display: flex;
        flex-direction: column;
        /* room for the message box and its placeholder on one line */
        width: min(400px, 95vw);
      }

      h3 {
        margin: 0px;
      }

      h5 {
        text-transform: uppercase;
        margin: 0px;
        margin-top: 5px;
      }

      .info {
        margin-bottom: 8px;
      }

      ui5-avatar {
        outline: 1px solid var(--vines-border);
      }

    `]
}
