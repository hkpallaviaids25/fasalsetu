import React, { createContext, useContext, useState } from 'react';
import { LanguageCode } from '../types';
import { en } from './en';
import { hi } from './hi';
import { kn } from './kn';
import { mr } from './mr';
import { TranslationStrings } from './types';

const TRANSLATIONS: Record<LanguageCode, TranslationStrings> = { en, hi, kn, mr };

interface I18nContextValue {
  lang: LanguageCode;
  setLang: (lang: LanguageCode) => void;
  t: TranslationStrings;
  getCropName: (cropId: string, fallbackName: string) => string;
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'en',
  setLang: () => {},
  t: en,
  getCropName: (_id, fallback) => fallback,
});

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<LanguageCode>(() => {
    try {
      const saved = localStorage.getItem('fasalsetu_lang') as LanguageCode | null;
      return saved && TRANSLATIONS[saved] ? saved : 'en';
    } catch {
      return 'en';
    }
  });

  const setLang = (next: LanguageCode) => {
    setLangState(next);
    try {
      localStorage.setItem('fasalsetu_lang', next);
    } catch {
      // ignore
    }
  };

  const t = TRANSLATIONS[lang] || en;

  const getCropName = (cropId: string, fallbackName: string) => {
    const map = t.crops as Record<string, string>;
    return map[cropId] || fallbackName;
  };

  return (
    <I18nContext.Provider value={{ lang, setLang, t, getCropName }}>
      {children}
    </I18nContext.Provider>
  );
};

export function useI18n() {
  return useContext(I18nContext);
}
