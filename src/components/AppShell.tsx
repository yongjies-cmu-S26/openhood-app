import { useEffect, useRef } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { getFinding } from '../data/findings';
import { getTerm } from '../data/glossary';
import { VISIT } from '../data/visit';
import { Icon, type IconName } from './Icon';
import { OpenHoodLogo } from './OpenHoodLogo';

type TabId = 'car' | 'inspection' | 'help';
const TABS: { id: TabId; to: string; label: string; icon: IconName }[] = [
  { id: 'car', to: '/', label: 'My car', icon: 'home' },
  { id: 'inspection', to: '/inspect', label: 'Inspection', icon: 'car' },
  { id: 'help', to: '/help', label: 'Help', icon: 'help' },
];

export function activeTab(pathname: string): TabId {
  if (pathname.startsWith('/inspect') || pathname.startsWith('/findings')) return 'inspection';
  if (pathname.startsWith('/help')) return 'help';
  return 'car';
}

export function routeTitle(pathname: string): string {
  if (pathname === '/') return 'Your visit · OpenHood';
  if (pathname === '/inspect') return 'Explore your vehicle · OpenHood';
  if (pathname === '/findings') return 'Your findings · OpenHood';
  if (pathname === '/summary') return 'Inspection summary · OpenHood';
  if (pathname === '/ask') return 'Ask your technician · OpenHood';
  if (pathname === '/live') return 'Watch repair live · OpenHood';
  if (pathname === '/review') return 'Review repairs · OpenHood';
  if (pathname === '/done') return 'Decision summary · OpenHood';
  if (pathname === '/help') return 'Help · OpenHood';

  const evidenceMatch = pathname.match(/^\/findings\/([^/]+)\/evidence$/);
  if (evidenceMatch) {
    const finding = getFinding(evidenceMatch[1]);
    return finding ? `Evidence: ${finding.title} · OpenHood` : 'Page not found · OpenHood';
  }
  const findingMatch = pathname.match(/^\/findings\/([^/]+)$/);
  if (findingMatch) {
    const finding = getFinding(findingMatch[1]);
    return finding ? `${finding.title} · OpenHood` : 'Page not found · OpenHood';
  }
  const waitMatch = pathname.match(/^\/wait\/([^/]+)$/);
  if (waitMatch) {
    const finding = getFinding(waitMatch[1]);
    return finding ? `Can ${finding.title.toLowerCase()} wait? · OpenHood` : 'Page not found · OpenHood';
  }
  const reviewMatch = pathname.match(/^\/review\/([^/]+)$/);
  if (reviewMatch) {
    const finding = getFinding(reviewMatch[1]);
    return finding ? `Review this repair: ${finding.title} · OpenHood` : 'Page not found · OpenHood';
  }
  const helpMatch = pathname.match(/^\/help\/([^/]+)$/);
  if (helpMatch) {
    const term = getTerm(helpMatch[1]);
    return term ? `${term.title} · Help · OpenHood` : 'Page not found · OpenHood';
  }
  return 'Page not found · OpenHood';
}

export function AppShell() {
  const { pathname } = useLocation();
  const tab = activeTab(pathname);
  const mainRef = useRef<HTMLElement>(null);
  const mounted = useRef(false);

  useEffect(() => {
    document.title = routeTitle(pathname);
    if (!navigator.userAgent.includes('jsdom')) window.scrollTo(0, 0);
    if (mounted.current) {
      const heading = mainRef.current?.querySelector<HTMLElement>('h1');
      if (heading) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      }
    } else {
      mounted.current = true;
    }
  }, [pathname]);

  return (
    <div className="app oh-app">
      <header className="app-top oh-topbar">
        <OpenHoodLogo />
        <span className="oh-topbar__end">
          <span className="oh-tag oh-tag--navy">{VISIT.ro}</span>
        </span>
      </header>
      <main ref={mainRef} className="app-main">
        <Outlet />
      </main>
      <nav className="app-tabs oh-tabbar" aria-label="Main">
        {TABS.map((t) => (
          <Link key={t.id} to={t.to} aria-current={tab === t.id ? 'page' : undefined}>
            <Icon name={t.icon} />
            {t.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
