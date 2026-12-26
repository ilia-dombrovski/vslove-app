// Keep ordinary PWA launches independent of the Google OAuth helper.
// Only read the redirect result after a redirect has actually been started.
const redirectKey = apiKey => "ogonek-google-redirect:" + apiKey;
export function markGoogleRedirect(storage, apiKey, pending) {
  try {
    if (pending) storage.setItem(redirectKey(apiKey), "1");
    else storage.removeItem(redirectKey(apiKey));
  } catch (_) { /* browser storage may be restricted */ }
}
export function hasGoogleRedirect(storage, apiKey) {
  try {
    // Compatibility with redirects started by the previous Firebase 10.12.2 code.
    return storage.getItem(redirectKey(apiKey)) === "1" ||
      storage.getItem("firebase:pendingRedirect:" + apiKey + ":[DEFAULT]") === "true";
  } catch (_) { return true; } // preserve the SDK's normal recovery if storage is unavailable
}
export async function restoreGoogleSession({ auth, storage, apiKey, getRedirectResult, reportError }) {
  // Read before initialization so an SDK storage migration cannot lose the hint.
  const pending = hasGoogleRedirect(storage, apiKey);
  await auth.authStateReady();
  if (!pending) return auth.currentUser;
  try {
    const result = await getRedirectResult();
    if (!result && !auth.currentUser) reportError(null);
  } catch (error) {
    if (!auth.currentUser) reportError(error);
  } finally {
    markGoogleRedirect(storage, apiKey, false);
  }
  return auth.currentUser;
}

// A standalone iPhone app may lose the popup result when iOS opens Safari.
// Redirect is preferred only when the Firebase handler is first-party.
// The custom domain must be registered with Google OAuth before enabling it.
export function googleSignInMode({ standalone, hostname, authDomain }) {
  return standalone && hostname && hostname === authDomain ? "redirect" : "popup";
}
