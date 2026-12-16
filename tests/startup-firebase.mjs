const auth = { currentUser: null };
const authReady = new Promise(resolve => {
  window.startupFirebase = {
    writes: [],
    finishAuth() {
      auth.currentUser = { uid: "startup-reader", displayName: "Анна Читатель" };
      resolve();
    }
  };
});
auth.authStateReady = () => authReady;

export const initializeApp = () => ({});
export const initializeAuth = () => auth;
export const browserPopupRedirectResolver = {};
export function onAuthStateChanged(auth, callback) {
  authReady.then(() => callback(auth.currentUser));
}
export class GoogleAuthProvider {}

export const getFirestore = () => ({});
export const doc = (_db, ...path) => path.join("/");
export const setDoc = async (ref, data, options) => {
  window.startupFirebase.writes.push({ref, data, options});
};
export const increment = value => value;
// Locality settings subscribe independently of the reading-state request.
export const onSnapshot = () => () => {};
export function getDocFromServer(ref) {
  if (ref === "users/startup-reader") {
    return new Promise(resolve => {
      window.startupFirebase.progressRequested = true;
      window.startupFirebase.finishProgress = state => resolve({ exists: () => true, data: () => state });
    });
  }
  // Keep the profile pending while the app becomes visible.
  return new Promise(() => {});
}
