// Reactive view of the self-update contract (platform/bridge.ts). In a plain browser nothing updates,
// but `setFake` lets the debug hook drive every state for screenshots.
import { getUpdateState, isNative, onUpdateState, updateAction, type UpdateAction, type UpdateState } from '../platform/bridge';

class Update {
  state = $state.raw<UpdateState>(getUpdateState());
  private fake = $state(false);

  /** Native shell present (or a debug state fed in). */
  get supported(): boolean {
    return isNative || this.fake;
  }

  start(): void {
    onUpdateState((s) => (this.state = s));
    this.state = getUpdateState();
    updateAction('checkOnOpen');
  }

  resume(): void {
    updateAction('checkOnOpen');
  }

  act(action: UpdateAction): void {
    if (this.fake) {
      if (action === 'later') this.state = { ...this.state, showBanner: false };
      return;
    }
    updateAction(action);
  }

  setFake(state: UpdateState): void {
    this.fake = true;
    this.state = state;
  }
}

export const update = new Update();
