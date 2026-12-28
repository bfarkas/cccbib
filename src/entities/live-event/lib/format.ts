import { LANGUAGE_NAMES, LANG_CODE_MAP } from '@/shared/config';

// The times of an event belong to its place, not to the zone the TV is set to
const ZONE = 'Europe/Berlin';
const TIME = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit', timeZone: ZONE });

export const formatTime = (time: number) => TIME.format(time);
export const formatDay = (time: number, locale: string) => new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: ZONE }).format(time);
export const formatDate = (time: number, locale: string) => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: ZONE }).format(time);

// The schedule has codes such as de or pt-BR, the app names languages by codes such as deu
export function languageName(code: string) {
  const known = Object.keys(LANG_CODE_MAP).find((key) => LANG_CODE_MAP[key] === code.split('-')[0]);
  return known ? LANGUAGE_NAMES[known] : code;
}
