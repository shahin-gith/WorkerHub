import React from 'react';
import { User } from 'firebase/auth';
import { Globe, LogIn, LogOut, Moon, Shield, Sun } from 'lucide-react';
import { Language } from '../../types';
import { getTranslation } from '../../services/i18n';
import { ActiveTab } from './BottomNav';

interface TopBarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  language: Language;
  onLanguageChange: (lang: Language) => void;
  theme: 'light' | 'dark';
  onThemeToggle: () => void;
  user: User | null;
  authReady: boolean;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onTabChange,
  language,
  onLanguageChange,
  theme,
  onThemeToggle,
  user,
  authReady,
  onSignIn,
  onSignOut,
}) => {
  const t = getTranslation(language);

  const primaryLinks: { id: ActiveTab; label: string }[] = [
    { id: 'dashboard', label: t.navDashboard },
    { id: 'salary', label: t.navSalary },
    { id: 'community', label: t.navCommunity },
    { id: 'marketplace', label: t.navMarketplace },
    { id: 'salat', label: t.navSalat },
  ];

  const firstName = (user?.displayName || 'User').split(' ')[0];

  return (
    <header className="no-print sticky top-0 z-30 w-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 transition-colors">
      <div className="max-w-6xl mx-auto px-3 sm:px-4 h-14 flex items-center justify-between gap-3">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onTabChange('dashboard')}
          className="flex items-center gap-2 shrink-0 whitespace-nowrap text-left focus:outline-none"
        >
          <div className="w-8 h-8 rounded-lg bg-amber-500 text-slate-950 flex items-center justify-center font-bold shadow-xs shrink-0">
            <Shield className="w-4 h-4 text-slate-950 fill-slate-950" />
          </div>
          <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
            {t.appName}
          </span>
        </button>

        {/* Zone 2: Desktop Single-Line Primary Nav Links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-5 h-full"
        >
          {primaryLinks.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`relative h-full flex items-center text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'text-slate-950 dark:text-white'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-amber-500 rounded-full" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Language, Theme & Google Account Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onLanguageChange(language === 'en' ? 'bn' : 'en')}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0"
            title="Switch Language"
          >
            <Globe className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span>{language === 'en' ? 'বাংলা' : 'EN'}</span>
          </button>

          <button
            type="button"
            onClick={onThemeToggle}
            className="p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors shrink-0"
            title={theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
            aria-label="Toggle Theme"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4" />
            )}
          </button>

          {authReady && (
            user ? (
              <div className="flex items-center gap-1.5 pl-1 border-l border-slate-200 dark:border-slate-800 shrink-0">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={firstName}
                    className="w-6 h-6 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                  />
                ) : (
                  <div className="w-6 h-6 rounded-full bg-amber-500 text-slate-950 text-[11px] font-bold flex items-center justify-center shrink-0">
                    {firstName.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <span className="hidden lg:inline text-xs font-semibold text-slate-700 dark:text-slate-200 max-w-[84px] truncate whitespace-nowrap">
                  {firstName}
                </span>
                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="p-1.5 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors shrink-0"
                  title={language === 'bn' ? 'সাইন আউট' : 'Sign out'}
                  aria-label="Sign out"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void onSignIn()}
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" />
                <span>{language === 'bn' ? 'গুগল লগইন' : 'Sign in'}</span>
              </button>
            )
          )}
        </div>
      </div>
    </header>
  );
};
