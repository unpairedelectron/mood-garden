// The thin layer between the game and the phone it runs on. In a browser every
// call falls back to what the web offers; inside the app it uses the system.

import { Capacitor } from '@capacitor/core';

export const isApp = Capacitor.isNativePlatform();
export const platform = Capacitor.getPlatform();

let buzzOn = true;
export const setBuzz = (on: boolean) => void (buzzOn = on);
/** A light tap in the hand. */
export function buzz(kind: 'tick' | 'soft' | 'firm' | 'good' = 'tick') {
  if (!buzzOn) return;
  if (!isApp) {
    navigator.vibrate?.({ tick: 6, soft: 12, firm: 20, good: [14, 60, 24] }[kind]);
    return;
  }
  void import('@capacitor/haptics').then(({ Haptics, ImpactStyle, NotificationType }) => {
    if (kind === 'tick') return Haptics.selectionChanged();
    if (kind === 'good') return Haptics.notification({ type: NotificationType.Success });
    return Haptics.impact({ style: kind === 'soft' ? ImpactStyle.Light : ImpactStyle.Medium });
  }).catch(() => {});
}

// ---- the save is mirrored into the system's own store, which outlives web storage
let mirrorIn = 0;
export function mirror(key: string, text: string) {
  if (!isApp) return;
  window.clearTimeout(mirrorIn);
  const go = () => void import('@capacitor/preferences').then(({ Preferences }) => (text ? Preferences.set({ key, value: text }) : Preferences.remove({ key }))).catch(() => {});
  if (!text || document.hidden) go();
  else mirrorIn = window.setTimeout(go, 1500);
}
/** Before the game reads its save: put it back if the web copy was cleared by the system. */
export async function restore(key: string) {
  if (!isApp) return;
  try {
    if (localStorage.getItem(key)) return;
    const { Preferences } = await import('@capacitor/preferences');
    // Never let a silent system keep the game from starting.
    const { value } = await Promise.race([Preferences.get({ key }), new Promise<{ value: null }>((r) => window.setTimeout(() => r({ value: null }), 4000))]);
    if (value) localStorage.setItem(key, value);
  } catch {
    /* start with what there is */
  }
}

const b64 = (blob: Blob) => new Promise<string>((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(String(r.result).split(',')[1] ?? '');
  r.onerror = () => rej(r.error);
  r.readAsDataURL(blob);
});
export const canShare = (file: File) => isApp || !!navigator.canShare?.({ files: [file] });
/** Open the system share sheet, which also offers "Save image". Resolves quietly if dismissed. */
export async function share(file: File) {
  try {
    if (!isApp) return await navigator.share({ files: [file] });
    const [{ Filesystem, Directory }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')]);
    const { uri } = await Filesystem.writeFile({ path: file.name, data: await b64(file), directory: Directory.Cache });
    await Share.share({ files: [uri] });
  } catch {
    /* dismissed */
  }
}
/** Hand a file to the player: share sheet in the app, a download in a browser. */
export async function give(file: File) {
  if (isApp) return share(file);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 20000);
}

/** Android's back button closes what is open, then leaves. `back` returns true if it closed something. */
export function shell(back: () => boolean) {
  if (!isApp) return;
  void import('@capacitor/app').then(({ App }) => App.addListener('backButton', () => { if (!back()) void App.minimizeApp(); })).catch(() => {});
  void import('@capacitor/status-bar').then(({ StatusBar }) => StatusBar.hide()).catch(() => {});
}
export function ready() {
  if (isApp) void import('@capacitor/splash-screen').then(({ SplashScreen }) => SplashScreen.hide({ fadeOutDuration: 500 })).catch(() => {});
}
