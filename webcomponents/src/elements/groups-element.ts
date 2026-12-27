import {consume} from "@lit/context";
import {DnaId, DnaMultiElement, ViewModel} from "@ddd-qc/lit-happ";
import {WeServicesEx} from "@ddd-qc/we-utils";
import {ThreadsDvm} from "../viewModels/threads.dvm";
import {weClientContext} from "../contexts";


/** Unified view: an element that shows something of all groups, and renders again when one of them changes */
export class GroupsElement extends DnaMultiElement<ThreadsDvm> {

  constructor() {
    super(ThreadsDvm.DEFAULT_BASE_ROLE_NAME);
  }

  @consume({context: weClientContext, subscribe: true})
  weServices?: WeServicesEx;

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

  override disconnectedCallback() {
    super.disconnectedCallback();
    this._zvms.forEach((zvms) => zvms.forEach((zvm) => zvm.unsubscribe(this)));
    this._zvms.clear();
  }

  protected override async dvmUpdated(dnaId: DnaId, newDvm: ThreadsDvm): Promise<void> {
    this.watchZvms(dnaId, newDvm);
    /** The dvm is stored after this returns, and that alone does not trigger a render */
    setTimeout(() => this.requestUpdate());
  }

  /** The groups in the order that Moss gives them */
  protected get dvms(): ThreadsDvm[] {
    return this.cells.map((cell) => this._dvms.get(cell.address.dnaId)).filter((dvm) => !!dvm) as ThreadsDvm[];
  }

  protected dvmOf(dnaId?: DnaId): ThreadsDvm | undefined {
    return dnaId && this._dvms.get(dnaId);
  }
}
