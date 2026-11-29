import { useSyncExternalStore } from 'react';

type Language = 'es' | 'en';
declare global {
  interface Window {
    NomadLanguage?: { readonly language: Language; setLanguage(value: Language): void; translate(value: string): string };
  }
}
export function getLanguage(): Language {
  try { return localStorage.getItem('viths-language') === 'en' ? 'en' : 'es'; } catch { return 'es'; }
}
export function getLocale() { return getLanguage() === 'en' ? 'en-US' : 'es-EC'; }
function subscribe(listener: () => void) {
  document.addEventListener('nomad:languagechange', listener);
  return () => document.removeEventListener('nomad:languagechange', listener);
}
export function useLanguage() { return useSyncExternalStore(subscribe, getLanguage, () => 'es' as const); }
export function translateText(value: string) { return window.NomadLanguage?.translate(value) ?? value; }
