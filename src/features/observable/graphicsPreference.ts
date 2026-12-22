export const graphicsKey = 'observable.graphics';
export const graphicsChanged = 'observable:graphics';
// Preserve this tab's choice even when persistent storage is blocked.
let volatilePreference: boolean | undefined;
export function staticPreferred() {
  if (volatilePreference !== undefined) return volatilePreference;
  try { return localStorage.getItem(graphicsKey) === 'static'; }
  catch { return false; }
}
export function setStaticPreferred(value: boolean) {
  try {
    if (value) localStorage.setItem(graphicsKey,'static');
    else localStorage.removeItem(graphicsKey);
    volatilePreference = undefined;
  } catch {
    volatilePreference = value;
  }
  window.dispatchEvent(new CustomEvent<boolean>(graphicsChanged,{detail:value}));
}
