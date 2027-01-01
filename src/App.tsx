/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { WeddingsProvider, useWeddings } from './context/WeddingsContext';
import { Header } from './components/Header';
import { HomePage } from './components/HomePage';
const WeddingsList = lazy(() => import('./components/WeddingsList').then((module) => ({ default: module.WeddingsList })));
const HebrewCalendarView = lazy(() => import('./components/HebrewCalendarView').then((module) => ({ default: module.HebrewCalendarView })));
const GroomResourcesPage = lazy(() => import('./components/GroomResourcesPage').then((module) => ({ default: module.GroomResourcesPage })));
const WhatsNewPage = lazy(() => import('./components/WhatsNewPage').then((module) => ({ default: module.WhatsNewPage })));
const AdminPanel = lazy(() => import('./components/AdminPanel').then((module) => ({ default: module.AdminPanel })));
const DownloadCardModal = lazy(() => import('./components/DownloadCardModal').then((module) => ({ default: module.DownloadCardModal })));
const WeddingDetailsModal = lazy(() => import('./components/WeddingDetailsModal').then((module) => ({ default: module.WeddingDetailsModal })));
import { FeedbackModal } from './components/FeedbackModal';
import { Footer } from './components/Footer';
import { AccessibilityMenu } from './components/AccessibilityMenu';
import { LegalModal } from './components/LegalModal';
import { ConstructionNoticeModal } from './components/ConstructionNoticeModal';
import { NOTICE_LINK_NAVIGATION_KEY } from './utils/directLinks';

function MainAppContent() {
  const [splashAnimationComplete, setSplashAnimationComplete] = useState(false);
  const [isConstructionNoticeOpen, setIsConstructionNoticeOpen] = useState(false);
  const [skipConstructionNoticeOnce] = useState(() => {
    try {
      const shouldSkip = sessionStorage.getItem(NOTICE_LINK_NAVIGATION_KEY) === 'true';
      sessionStorage.removeItem(NOTICE_LINK_NAVIGATION_KEY);
      return shouldSkip;
    } catch (error) {
      console.error('Failed to read entrance notice navigation state:', error);
      return false;
    }
  });
  const [directWeddingRoute] = useState(() => {
    const parameters = new URLSearchParams(window.location.search);
    return {
      weddingId: parameters.get('wedding'),
      action: parameters.get('open'),
    };
  });
  const directWeddingHandled = useRef(false);
  const {
    activeTab,
    weddings,
    weddingsLoadStatus,
    archivedWeddings,
    downloadCardWedding,
    selectedWedding,
    setDownloadCardWedding,
    legalModalType,
    setLegalModalType,
    setIsFeedbackModalOpen,
    showConstructionNotice,
    generalConfigLoadStatus,
    constructionNoticeText,
    constructionNoticeActions,
    setActiveTab,
  } = useWeddings();
  const showStartupSplash = !splashAnimationComplete
    || weddingsLoadStatus === 'loading'
    || generalConfigLoadStatus === 'loading';
  const shouldShowConstructionNotice = generalConfigLoadStatus === 'ready' && showConstructionNotice;

  useEffect(() => {
    const pageMetadata = {
      home: {
        title: 'חתונות רנה של תורה | כרמיאל',
        description: 'לוח החתונות והשמחות של ישיבת רנה של תורה בכרמיאל. צפו בחתונות הקרובות, בפרטי השמחות ובלוח השנה העברי.',
      },
      list: {
        title: 'כל החתונות והשמחות | ישיבת רנה של תורה – כרמיאל',
        description: 'צפו ברשימת החתונות והשמחות של ישיבת רנה של תורה בכרמיאל, חפשו לפי שם או תאריך ועיינו בפרטי האירועים.',
      },
      calendar: {
        title: 'לוח שנה עברי לחתונות | ישיבת רנה של תורה – כרמיאל',
        description: 'לוח שנה עברי של חתונות ושמחות ישיבת רנה של תורה בכרמיאל, עם מועדי החתונות, חגים וימים פנויים.',
      },
      grooms: {
        title: 'אזור חתנים – קישורים ומסמכים | ישיבת רנה של תורה – כרמיאל',
        description: 'אזור החתנים של ישיבת רנה של תורה בכרמיאל: קישורים, מסמכים וקבצים שימושיים לחתנים.',
      },
      news: {
        title: 'מה חדש? | ישיבת רנה של תורה – כרמיאל',
        description: 'עדכונים והודעות באתר שמחות הישיבה.',
      },
      admin: {
        title: 'ניהול | לוח שמחות ישיבת רנה של תורה',
        description: 'ממשק ניהול לוח השמחות של ישיבת רנה של תורה.',
      },
      add: {
        title: 'ניהול | לוח שמחות ישיבת רנה של תורה',
        description: 'ממשק ניהול לוח השמחות של ישיבת רנה של תורה.',
      },
    }[activeTab];
    const isAdminPage = activeTab === 'admin' || activeTab === 'add';
    const canonicalUrl = new URL('/', window.location.origin);
    if (activeTab === 'list' || activeTab === 'calendar' || activeTab === 'grooms' || activeTab === 'news') {
      canonicalUrl.searchParams.set('tab', activeTab);
    }

    document.title = pageMetadata.title;
    document.querySelector<HTMLMetaElement>('meta[name="description"]')?.setAttribute('content', pageMetadata.description);
    document.querySelector<HTMLMetaElement>('meta[name="robots"]')?.setAttribute(
      'content',
      isAdminPage ? 'noindex,nofollow' : 'index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1'
    );
    document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.setAttribute('href', canonicalUrl.toString());
    document.querySelector<HTMLMetaElement>('meta[property="og:url"]')?.setAttribute('content', canonicalUrl.toString());
    document.querySelector<HTMLMetaElement>('meta[property="og:title"]')?.setAttribute('content', pageMetadata.title);
    document.querySelector<HTMLMetaElement>('meta[property="og:description"]')?.setAttribute('content', pageMetadata.description);
    document.querySelector<HTMLMetaElement>('meta[name="twitter:title"]')?.setAttribute('content', pageMetadata.title);
    document.querySelector<HTMLMetaElement>('meta[name="twitter:description"]')?.setAttribute('content', pageMetadata.description);
  }, [activeTab]);

  useEffect(() => {
    const startupSplash = document.getElementById('startup-splash');
    const wineSplash = startupSplash?.querySelector<SVGElement>('.startup-wine-rise');
    const animation = wineSplash?.getAnimations()[0];

    if (!wineSplash || !animation || animation.playState === 'finished') {
      setSplashAnimationComplete(true);
      return;
    }

    const finishAnimation = () => setSplashAnimationComplete(true);
    wineSplash.addEventListener('animationend', finishAnimation, { once: true });
    const timeoutId = window.setTimeout(finishAnimation, 1500);

    return () => {
      wineSplash.removeEventListener('animationend', finishAnimation);
      window.clearTimeout(timeoutId);
    };
  }, []);

  useEffect(() => {
    if (!showStartupSplash) {
      document.getElementById('startup-splash')?.remove();
      document.getElementById('seo-wedding-snapshot')?.remove();
    }
  }, [showStartupSplash]);

  useEffect(() => {
    setIsConstructionNoticeOpen(false);
    if (!shouldShowConstructionNotice || skipConstructionNoticeOnce) return;

    const timeoutId = window.setTimeout(() => setIsConstructionNoticeOpen(true), 1000);
    return () => window.clearTimeout(timeoutId);
  }, [shouldShowConstructionNotice, skipConstructionNoticeOnce]);

  useEffect(() => {
    if (!directWeddingRoute.weddingId || directWeddingHandled.current) return;
    const wedding = [...weddings, ...archivedWeddings].find(
      (item) => item.id === directWeddingRoute.weddingId
    );
    if (!wedding) return;

    setActiveTab('list');
    if (directWeddingRoute.action === 'download') {
      setDownloadCardWedding(wedding);
    }
    directWeddingHandled.current = true;
  }, [
    directWeddingRoute,
    weddings,
    archivedWeddings,
    setActiveTab,
    setDownloadCardWedding,
  ]);

  return (
    <>
      <div className="min-h-screen flex flex-col bg-stone-50/50 dark:bg-[#0c0a09] text-stone-900 dark:text-stone-100 selection:bg-amber-100 dark:selection:bg-amber-900/60 selection:text-amber-950 dark:selection:text-amber-100 transition-colors duration-200">
        <Header />

        <main className="flex-1">
          {activeTab === 'home' && <HomePage />}
          <Suspense fallback={<div className="min-h-48" role="status" aria-label="התוכן נטען" />}>
            {activeTab === 'list' && <WeddingsList />}
            {activeTab === 'calendar' && <HebrewCalendarView />}
            {activeTab === 'grooms' && <GroomResourcesPage />}
            {activeTab === 'news' && <WhatsNewPage />}
            {(activeTab === 'admin' || activeTab === 'add') && <AdminPanel />}
          </Suspense>
        </main>

        {/* Download Placard Card Modal (PDF / PNG image) */}
        {downloadCardWedding && (
          <Suspense fallback={null}>
            <DownloadCardModal />
          </Suspense>
        )}
        {selectedWedding && (
          <Suspense fallback={null}>
            <WeddingDetailsModal />
          </Suspense>
        )}

        {/* Feedback / Contact Modal */}
        <FeedbackModal />

        {/* Privacy Policy & Terms of Use Modal */}
        <LegalModal
          isOpen={Boolean(legalModalType)}
          initialType={legalModalType || 'privacy'}
          onClose={() => setLegalModalType(null)}
          onOpenFeedback={() => setIsFeedbackModalOpen(true)}
        />

        {isConstructionNoticeOpen && (
          <ConstructionNoticeModal
            message={constructionNoticeText}
            actions={constructionNoticeActions}
            onClose={() => setIsConstructionNoticeOpen(false)}
          />
        )}

        <Footer />

        {/* Floating Bottom Accessibility Menu */}
        <AccessibilityMenu />
      </div>
    </>
  );
}

export default function App() {
  return (
    <WeddingsProvider>
      <MainAppContent />
    </WeddingsProvider>
  );
}
