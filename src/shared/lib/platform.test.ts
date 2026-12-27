import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { initTizen, isTizen } from './platform';

const registerKey = vi.fn();
const exit = vi.fn();
const listeners: [EventTarget, string, EventListenerOrEventListenerObject, boolean | AddEventListenerOptions | undefined][] = [];

beforeEach(() => {
  vi.useFakeTimers();
  const remember = (target: EventTarget) => {
    const add = target.addEventListener.bind(target);
    vi.spyOn(target, 'addEventListener').mockImplementation((type, listener, options) => { listeners.push([target, type, listener!, options]); add(type, listener!, options); });
  };
  remember(window); remember(document);
});
afterEach(() => { listeners.splice(0).forEach(([target, type, listener, options]) => target.removeEventListener(type, listener, options)); });

test('outside of a Samsung TV nothing is registered', () => {
  expect(isTizen()).toBe(false);
  initTizen();
  expect(listeners).toEqual([]);
});

test('the keys of a Samsung remote reach the app under the names it listens for', () => {
  registerKey.mockImplementationOnce(() => { throw new Error('no such key'); });
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubGlobal('tizen', { tvinputdevice: { registerKey }, application: { getCurrentApplication: () => ({ exit }) } });
  const { close } = window;
  initTizen();
  expect(registerKey).toHaveBeenCalledWith('ChannelDown');

  const seen: string[] = [];
  const listen = (event: KeyboardEvent) => seen.push(event.key);
  window.addEventListener('keydown', listen);
  const press = (keyCode: number, key = '') => {
    const event = new KeyboardEvent('keydown', { keyCode, key, bubbles: true, cancelable: true });
    document.body.dispatchEvent(event);
  };
  press(10009, 'XF86Back'); press(10252); press(427); press(428); press(37, 'ArrowLeft'); press(65, 'a');
  expect(seen).toEqual(['Escape', 'MediaPlayPause', 'ChannelUp', 'ChannelDown', 'ArrowLeft', 'a']);
  window.dispatchEvent(new KeyboardEvent('keydown', { keyCode: 13 }));
  expect(seen[6]).toBe('Enter');

  const input = document.body.appendChild(document.createElement('input'));
  input.focus();
  press(65376);
  expect(document.activeElement).not.toBe(input);
  press(65385);
  input.remove();

  window.close();
  expect(exit).toHaveBeenCalled();
  window.close = close;
  const focus = vi.spyOn(window, 'focus').mockImplementation(() => {});
  document.dispatchEvent(new Event('visibilitychange'));
  vi.runAllTimers();
  expect(focus).toHaveBeenCalledTimes(3);
});
