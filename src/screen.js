// Keeps the phone right for rowing: full screen, landscape, and never going dark mid-row.
// Menus are in portrait; the rowing screen turns the page sideways for the phone's mount.
let lock = null, wanted = false;

async function takeLock() {
  if (!wanted || lock || document.visibilityState !== "visible") return;
  try {
    lock = await navigator.wakeLock.request("screen");
    lock.addEventListener("release", () => { lock = null; });
  } catch { lock = null; }          // refused, for instance when the battery is low
}
// The browser drops the lock whenever the page is hidden, so take it again on return.
document.addEventListener("visibilitychange", takeLock);

/** Call from a tap. Each part is optional: not every browser offers all three. */
export async function enterRowingScreen() {
  wanted = true;
  takeLock();
  try {
    await document.documentElement.requestFullscreen({ navigationUI: "hide" });
    await screen.orientation.lock("landscape");
  } catch { /* the page still works in the browser's own window */ }
}

/** Back to the menu: portrait again, and the screen may go dark. */
export async function leaveRowingScreen() {
  wanted = false;
  lock?.release().catch(() => {});
  try {
    screen.orientation.unlock();
    if (document.fullscreenElement) await document.exitFullscreen();
  } catch { /* nothing to leave */ }
}
