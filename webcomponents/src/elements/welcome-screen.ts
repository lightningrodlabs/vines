import {css, html, LitElement} from "lit";
import {customElement, property} from "lit/decorators.js";
import {localized, msg} from "@lit/localize";
import {ProfilesAltZvm, ProfilesDvm} from "@ddd-qc/profiles-dvm";
import {Profile as ProfileMat} from "@ddd-qc/profiles-dvm/dist/bindings/profiles.types";
import {delay} from "@ddd-qc/lit-happ";

import "@ui5/webcomponents/dist/Card.js";
import "@ui5/webcomponents/dist/CardHeader.js";
import "./panels/edit-profile";


/**
 * First-launch screen: create a Vines profile, or import the Moss one.
 * Its own element so that it redraws in the new language as soon as one is picked.
 * @fires lang-change - The language picked in the profile form, as detail
 * @fires profile-created - Once my new profile is in the perspective
 */
@localized()
@customElement("vines-welcome-screen")
export class WelcomeScreen extends LitElement {

  @property({type: Object}) profilesZvm!: ProfilesAltZvm;
  @property({type: Object}) weProfilesDvm: ProfilesDvm | undefined = undefined;
  @property() icon: string = "";
  /** Language picked when the profile has none, e.g. Moss's language on first launch */
  @property() defaultLang: string = "en";


  /** */
  private async onSaveProfile(profile: ProfileMat) {
    console.log("createMyProfile()", profile);
    try {
      await this.profilesZvm.createMyProfile(profile);
    } catch (e: any) {
      console.warn("Failed creating my Profile", e);
      return;
    }
    /** Wait for perspective to update */
    /** TODO: add a timeout */
    while (!this.profilesZvm.getMyProfile()) {
      await delay(20);
    }
    this.dispatchEvent(new CustomEvent('profile-created', {bubbles: true, composed: true}));
  }


  /** */
  override render() {
    const profileCount = this.profilesZvm.perspective.agents.length;
    const weProfile = this.weProfilesDvm?.profilesZvm.getMyProfile();
    const greet = this.weProfilesDvm? msg('Import Profile into Vines') : msg('Create your Profile');
    return html`
      <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; flex:1; padding-bottom:10px; margin:auto; min-width:380px;">
          <h1 style="font-family:var(--vines-font); color:var(--vines-accent-alt); z-index:1;">
              <img src=${this.icon} width="32" height="32" style="padding-left: 5px;padding-top: 5px;"/>
              Vines
          </h1>
          <div style="padding-bottom:12px;">${profileCount} ${profileCount == 1? msg('peer') : msg('peers')}</div>
          <div style="align-items: center; z-index:1;">
              <ui5-card id="profileCard">
                  <ui5-card-header id="profileCardHeader" title-text=${greet}></ui5-card-header>
                  <vines-edit-profile
                          .profile=${weProfile}
                          .defaultLang=${this.defaultLang}
                          @save-profile=${(e: CustomEvent<ProfileMat>) => this.onSaveProfile(e.detail)}
                  ></vines-edit-profile>
              </ui5-card>
          </div>
      </div>`;
  }


  /** Moved from <vines-app>, which used to render this screen in its own shadow root */
  static override styles = css`
    :host {
      display: contents;
    }

    #profileCard {
      box-shadow: var(--vines-shadow-pop);
      border-radius: var(--vines-radius-l);
    }

    #profileCard::part(root) {
      padding: 10px;
    }

    #profileCardHeader::part(title) {
      font-size: large;
      font-weight: bold;
    }

    ui5-card::part(region) {
      padding: 10px;
    }
  `;
}
