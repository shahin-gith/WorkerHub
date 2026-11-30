import React, { useState, useEffect } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { AlertCircle, X } from 'lucide-react';
import { storageService } from './services/storageService';
import {
  auth,
  signInWithGoogle,
  signOutUser,
  syncUserProfile,
  testFirestoreConnection,
} from './services/firebase';
import {
  SalarySettings,
  ManualWorkSummary,
  CompanyHistoryItem,
  SingaporeCV,
  DashboardCardConfig,
  HelpArticle,
  Language,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { TopBar } from './components/Navigation/TopBar';
import { BottomNav, ActiveTab } from './components/Navigation/BottomNav';
import { DashboardView } from './components/Dashboard/DashboardView';
import { SalaryCalculatorView } from './components/SalaryCalculator/SalaryCalculatorView';
import { CommunityView } from './components/Community/CommunityView';
import { MarketplaceView } from './components/Marketplace/MarketplaceView';
import { SalatTimeView } from './components/SalatTime/SalatTimeView';
import { ExploreSGView } from './components/ExploreSG/ExploreSGView';
import { TrainingView } from './components/Training/TrainingView';
import { CVBuilderView } from './components/CVBuilder/CVBuilderView';
import { CompanyHistoryView } from './components/CompanyHistory/CompanyHistoryView';
import { WorkerHelpView } from './components/WorkerHelp/WorkerHelpView';
import { TranslatorView } from './components/Translator/TranslatorView';

export default function App() {
  const [language, setLanguage] = useState<Language>(() => storageService.getLanguage());
  const [theme, setTheme] = useState<'light' | 'dark'>(() => storageService.getTheme());
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [showMoreDrawer, setShowMoreDrawer] = useState(false);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [salarySettings, setSalarySettings] = useState<SalarySettings>(() =>
    storageService.getSalarySettings()
  );
  const [manualWorkSummary, setManualWorkSummary] = useState<ManualWorkSummary>(() =>
    storageService.getManualWorkSummary()
  );
  const [companyHistory, setCompanyHistory] = useState<CompanyHistoryItem[]>(() =>
    storageService.getCompanyHistory()
  );
  const [cv, setCv] = useState<SingaporeCV>(() => storageService.getCV());
  const [dashboardConfig, setDashboardConfig] = useState<DashboardCardConfig>(() =>
    storageService.getDashboardConfig()
  );
  const [helpArticles, setHelpArticles] = useState<HelpArticle[]>(() =>
    storageService.getHelpArticles()
  );

  useEffect(() => {
    void testFirestoreConnection();
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (currentUser) {
        void syncUserProfile(currentUser);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    storageService.saveTheme(theme);
  }, [theme]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user') {
        return;
      }
      if (code === 'auth/unauthorized-domain') {
        setAuthError(
          'This domain is not yet added to Firebase Console -> Authentication -> Settings -> Authorized domains.'
        );
        return;
      }
      setAuthError(
        err instanceof Error ? err.message : 'Unable to sign in with Google right now.'
      );
    }
  };

  const handleSignOut = async () => {
    setAuthError(null);
    try {
      await signOutUser();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign out.');
    }
  };

  const handleLanguageChange = (lang: Language) => {
    setLanguage(lang);
    storageService.saveLanguage(lang);
  };

  const handleUpdateSalarySettings = (settings: SalarySettings) => {
    setSalarySettings(settings);
    storageService.saveSalarySettings(settings);
  };

  const handleUpdateManualWorkSummary = (summary: ManualWorkSummary) => {
    setManualWorkSummary(summary);
    storageService.saveManualWorkSummary(summary);
  };

  const handleSaveHistoryItem = (item: CompanyHistoryItem) => {
    const updated = [item, ...companyHistory.filter((h) => h.id !== item.id)];
    setCompanyHistory(updated);
    storageService.saveCompanyHistory(updated);
  };

  const handleDeleteHistoryItem = (id: string) => {
    const updated = companyHistory.filter((h) => h.id !== id);
    setCompanyHistory(updated);
    storageService.saveCompanyHistory(updated);
  };

  const handleUpdateCV = (updatedCv: SingaporeCV) => {
    setCv(updatedCv);
    storageService.saveCV(updatedCv);
  };

  const handlePostHelpArticle = (article: {
    title: string;
    category: HelpArticle['category'];
    summary: string;
    content: string;
    language: Language;
    sourceUrl?: string;
  }) => {
    const entry: HelpArticle = {
      id: `art-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: article.title,
      category: article.category,
      summary: article.summary,
      content: article.content,
      language: article.language,
      authorLabel: 'Worker Note',
      sourceUrl: article.sourceUrl,
      likesCount: 0,
      likedByMe: false,
      isOwner: true,
      createdAt: Date.now(),
    };
    const next = [entry, ...helpArticles];
    setHelpArticles(next);
    storageService.saveHelpArticles(next);
  };

  const handleLikeHelpArticle = (id: string) => {
    const next = helpArticles.map((a) => {
      if (a.id !== id) return a;
      const liked = !a.likedByMe;
      return {
        ...a,
        likedByMe: liked,
        likesCount: Math.max(0, (a.likesCount || 0) + (liked ? 1 : -1)),
      };
    });
    setHelpArticles(next);
    storageService.saveHelpArticles(next);
  };

  const handleDeleteHelpArticle = (id: string) => {
    const next = helpArticles.filter((a) => a.id !== id);
    setHelpArticles(next);
    storageService.saveHelpArticles(next);
  };

  const handleUpdateDashboardConfig = (cfg: DashboardCardConfig) => {
    setDashboardConfig(cfg);
    storageService.saveDashboardConfig(cfg);
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors overflow-x-hidden">
        <TopBar
          activeTab={activeTab}
          onTabChange={(tab) => setActiveTab(tab)}
          language={language}
          onLanguageChange={handleLanguageChange}
          theme={theme}
          onThemeToggle={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          user={user}
          authReady={authReady}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
        />

        <BottomNav
          activeTab={activeTab}
          onTabChange={(tab) => setActiveTab(tab)}
          language={language}
          showMoreDrawer={showMoreDrawer}
          setShowMoreDrawer={setShowMoreDrawer}
        />

        {authError && (
          <div className="max-w-5xl w-full mx-auto px-3 sm:px-4 pt-3">
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 flex items-start justify-between gap-2 text-xs text-rose-700 dark:text-rose-300">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
              <button
                type="button"
                onClick={() => setAuthError(null)}
                className="p-0.5 rounded hover:bg-rose-100 dark:hover:bg-rose-900/50"
                aria-label="Dismiss auth notice"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 w-full max-w-6xl mx-auto">
          {activeTab === 'dashboard' && (
            <DashboardView
              language={language}
              salarySettings={salarySettings}
              manualWorkSummary={manualWorkSummary}
              dashboardConfig={dashboardConfig}
              onUpdateDashboardConfig={handleUpdateDashboardConfig}
              onNavigate={(tab) => setActiveTab(tab)}
              user={user}
              authReady={authReady}
              onSignIn={handleSignIn}
            />
          )}

          {activeTab === 'salary' && (
            <SalaryCalculatorView
              language={language}
              salarySettings={salarySettings}
              onUpdateSalarySettings={handleUpdateSalarySettings}
              manualWorkSummary={manualWorkSummary}
              onUpdateManualWorkSummary={handleUpdateManualWorkSummary}
            />
          )}

          {activeTab === 'community' && (
            <CommunityView
              language={language}
              user={user}
              authReady={authReady}
              onSignIn={handleSignIn}
            />
          )}

          {activeTab === 'marketplace' && (
            <MarketplaceView
              language={language}
              user={user}
              authReady={authReady}
              onSignIn={handleSignIn}
            />
          )}

          {activeTab === 'salat' && <SalatTimeView language={language} />}

          {activeTab === 'explore' && <ExploreSGView language={language} />}

          {activeTab === 'training' && <TrainingView language={language} />}

          {activeTab === 'cv' && (
            <CVBuilderView
              language={language}
              cv={cv}
              onUpdateCV={handleUpdateCV}
              companyHistory={companyHistory}
            />
          )}

          {activeTab === 'history' && (
            <CompanyHistoryView
              language={language}
              history={companyHistory}
              onSaveHistoryItem={handleSaveHistoryItem}
              onDeleteHistoryItem={handleDeleteHistoryItem}
              onNavigateToCV={() => setActiveTab('cv')}
            />
          )}

          {activeTab === 'help' && (
            <WorkerHelpView
              language={language}
              articles={helpArticles}
              onPostArticle={handlePostHelpArticle}
              onLikeArticle={handleLikeHelpArticle}
              onDeleteArticle={handleDeleteHelpArticle}
            />
          )}

          {activeTab === 'translator' && <TranslatorView language={language} />}
        </main>
      </div>
    </ErrorBoundary>
  );
}
