export const isWebOS = () => typeof window.PalmServiceBridge !== 'undefined';
export const isTizen = () => typeof window.tizen !== 'undefined';

// Samsung's web view is Chrome 56. Its remote keys are told apart by keyCode, so they get the names the app listens for
const KEY_NAMES: Record<number, string> = {
  13: 'Enter', 37: 'ArrowLeft', 38: 'ArrowUp', 39: 'ArrowRight', 40: 'ArrowDown',
  427: 'ChannelUp', 428: 'ChannelDown', 10009: 'Escape', 10252: 'MediaPlayPause',
};
// These reach the page only after they are registered. Colour, play, pause and stop have the codes LG uses, so they need no name
const REGISTERED_KEYS = ['MediaPlayPause', 'MediaPlay', 'MediaPause', 'MediaStop', 'ColorF0Red', 'ColorF1Green', 'ColorF2Yellow', 'ColorF3Blue', 'ChannelUp', 'ChannelDown'];
const KEYBOARD_CLOSED = [65376, 65385];
// After another app was in front, input focus settles later than the page becomes visible
const REFOCUS_MS = [250, 900, 1800];

function renameKey(event: KeyboardEvent) {
  if (KEYBOARD_CLOSED.includes(event.keyCode)) {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    return;
  }
  const key = KEY_NAMES[event.keyCode];
  if (!key || event.key === key) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  (event.target || window).dispatchEvent(new KeyboardEvent(event.type, { key, repeat: event.repeat, bubbles: true, cancelable: true }));
}

export function initTizen() {
  const { tizen } = window;
  if (!tizen) return;
  REGISTERED_KEYS.forEach((name) => {
    try {
      tizen.tvinputdevice.registerKey(name);
    } catch (error) {
      console.error(`Could not register ${name}`, error);
    }
  });
  window.addEventListener('keydown', renameKey, true);
  window.close = () => tizen.application.getCurrentApplication().exit();
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) REFOCUS_MS.forEach((delay) => setTimeout(() => window.focus(), delay));
  });
}

// A Samsung TV starts its screen saver while a video plays, unless the app turns it off. The result turns it on again
export function keepScreenOn() {
  const appcommon = window.webapis?.appcommon;
  const set = (state: 'SCREEN_SAVER_OFF' | 'SCREEN_SAVER_ON') => {
    try {
      appcommon?.setScreenSaver(appcommon.AppCommonScreenSaverState[state]);
    } catch (error) {
      console.error('Could not change the screen saver', error);
    }
  };
  set('SCREEN_SAVER_OFF');
  return () => set('SCREEN_SAVER_ON');
}
