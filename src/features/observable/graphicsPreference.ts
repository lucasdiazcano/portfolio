export const graphicsKey = 'observable.graphics';
export const graphicsChanged = 'observable:graphics';
export function staticPreferred() {
  try { return localStorage.getItem(graphicsKey) === 'static'; }
  catch { return false; }
}
export function setStaticPreferred(value: boolean) {
  try {
    if (value) localStorage.setItem(graphicsKey,'static');
    else localStorage.removeItem(graphicsKey);
  } catch {
    // This visit can still opt out without durable storage.
  }
  window.dispatchEvent(new CustomEvent<boolean>(graphicsChanged,{detail:value}));
}
