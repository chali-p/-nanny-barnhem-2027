import { createContext, useContext, useState, type ReactNode } from 'react';
import type { AppLanguage } from '../types';
import { loadLanguage, saveLanguage } from './storage';

interface LanguageContextValue {
  lang: AppLanguage;
  setLang: (next: AppLanguage) => void;
  toggleLang: () => void;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'th',
  setLang: () => {},
  toggleLang: () => {},
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<AppLanguage>(() => loadLanguage());

  const setLang = (next: AppLanguage) => {
    setLangState(next);
    saveLanguage(next);
  };

  const toggleLang = () => {
    setLang(lang === 'th' ? 'en' : 'th');
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}
