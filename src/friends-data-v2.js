/**
 * ScriptureQuest v2 — Friends data layer
 *
 * The UI only talks to this interface. Today:
 *   • demo mode  → in-memory demo people (see demo-v2.js), so the whole flow can be previewed
 *   • otherwise  → `available: false`; the screen shows an honest "coming soon" state
 * In the backend phase, implement the same methods against trusted server logic and return
 * `available: true`. Person shape: { id, name, streak, level, xp, status }
 * where status is 'none' | 'friend' | 'incoming' | 'outgoing'.
 */
import { isDemo, demoFriendsApi } from './demo-v2.js';

const unavailable = {
  available: false,
  async snapshot() { return { friends: [], incoming: [], outgoing: [], suggestions: [] }; },
  async search() { return []; },
  async matchContacts() { return []; },
  async request() { return false; },
  async cancel() { return false; },
  async accept() { return false; },
  async decline() { return false; },
  async remove() { return false; }
};

let demoApi = null;

export function getFriendsApi() {
  if (isDemo()) {
    if (!demoApi) demoApi = demoFriendsApi();
    return demoApi;
  }
  return unavailable;
}