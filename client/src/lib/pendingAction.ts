const STORAGE_KEY = 'ak_pending_action';

export type PendingActionType = 'broadcast' | 'unlock' | 'connect';

export interface PendingAction {
  type: PendingActionType;
  category?: string;
  customerQuery?: string;
  advocateId?: string;
  advocateAnonId?: string;
  problemText?: string;
  returnTo: string;
  createdAt: number;
}

const ACTION_TTL = 10 * 60 * 1000;

export function stashPendingAction(action: PendingAction) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(action));
  } catch {}
}

export function retrievePendingAction(): PendingAction | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const action: PendingAction = JSON.parse(raw);
    if (Date.now() - action.createdAt > ACTION_TTL) {
      clearPendingAction();
      return null;
    }
    return action;
  } catch {
    return null;
  }
}

export function clearPendingAction() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {}
}

export function hasPendingAction(): boolean {
  return retrievePendingAction() !== null;
}
