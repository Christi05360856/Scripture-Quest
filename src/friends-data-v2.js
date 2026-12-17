/**
 * ScriptureQuest v2 — Friends data layer
 *
 * - Demo mode (`isDemo()`): uses in-memory demo people (`demoFriendsApi()`).
 * - Authenticated production mode: routes all friend discovery, requests,
 *   acceptance/decline, cancellation, removal, and consented contact matching
 *   through server-authoritative Cloud Functions (`available: true`).
 * - Signed out: returns `available: false`.
 */
import { httpsCallable } from 'firebase/functions';
import { auth, functions } from './firebase/config.js';
import { FUNCTIONS } from './utils/constants.js';
import { isDemo, demoFriendsApi } from './demo-v2.js';

const _snapshot = httpsCallable(functions, FUNCTIONS.GET_FRIENDS_SNAPSHOT);
const _search = httpsCallable(functions, FUNCTIONS.SEARCH_FRIENDS);
const _matchContacts = httpsCallable(functions, FUNCTIONS.MATCH_CONTACTS);
const _friendAction = httpsCallable(functions, FUNCTIONS.FRIEND_ACTION);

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

const productionApi = {
  available: true,
  async snapshot() {
    const res = await _snapshot({});
    return res.data || { friends: [], incoming: [], outgoing: [], suggestions: [] };
  },
  async search(q) {
    const res = await _search({ query: q });
    return Array.isArray(res.data?.results) ? res.data.results : [];
  },
  async matchContacts(picked = []) {
    const phones = (Array.isArray(picked) ? picked : [])
      .flatMap((c) => (Array.isArray(c?.tel) ? c.tel : []))
      .filter(Boolean);
    const res = await _matchContacts({ consented: true, phones });
    return Array.isArray(res.data?.matches) ? res.data.matches : [];
  },
  async request(id) {
    const res = await _friendAction({ action: 'request', targetUid: id });
    return Boolean(res.data?.ok);
  },
  async cancel(id) {
    const res = await _friendAction({ action: 'cancel', targetUid: id });
    return Boolean(res.data?.ok);
  },
  async accept(id) {
    const res = await _friendAction({ action: 'accept', targetUid: id });
    return Boolean(res.data?.ok);
  },
  async decline(id) {
    const res = await _friendAction({ action: 'decline', targetUid: id });
    return Boolean(res.data?.ok);
  },
  async remove(id) {
    const res = await _friendAction({ action: 'remove', targetUid: id });
    return Boolean(res.data?.ok);
  }
};

export function getFriendsApi() {
  if (isDemo()) {
    if (!demoApi) demoApi = demoFriendsApi();
    return demoApi;
  }
  if (auth?.currentUser?.uid) {
    return productionApi;
  }
  return unavailable;
}
