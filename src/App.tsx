import { useEffect, useRef, type ReactNode } from 'react';
import { matchRoutes, useLocation, useRoutes, type Params, type RouteObject } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { ToastProvider } from './components/Toast';
import { getAdvisorVisit } from './data/advisorVisits';
import { getFinding } from './data/findings';
import { getTerm } from './data/glossary';
import { VisitProvider } from './state/VisitContext';
import Advisor from './screens/Advisor';
import NotFound from './screens/NotFound';
import Inspect from './screens/Inspect';
import Findings from './screens/Findings';
import Home from './screens/Home';
import Finding from './screens/Finding';
import Evidence from './screens/Evidence';
import Help from './screens/Help';
import Summary from './screens/Summary';
import Ask from './screens/Ask';
import Live from './screens/Live';
import Wait from './screens/Wait';
import Review from './screens/Review';
import ReviewItem from './screens/ReviewItem';
import Done from './screens/Done';
import UpdatePreview from './screens/UpdatePreview';

export function Providers({ children }: { children: ReactNode }) {
  return (
    <VisitProvider>
      <ToastProvider>{children}</ToastProvider>
    </VisitProvider>
  );
}

type PageTitle = string | ((params: Params, search: string) => string | undefined);

function findingTitle(format: (title: string) => string): PageTitle {
  return ({ id }) => {
    const finding = getFinding(id);
    return finding && format(finding.title);
  };
}

const routes: RouteObject[] = [
  { path: 'advisor/:visitId?', element: <Advisor />, handle: {
    title: ({ visitId }: Params) => {
      if (!visitId) return 'Advisor dashboard';
      const visit = getAdvisorVisit(visitId);
      return visit ? `${visit.customer} · Advisor workspace` : 'Visit not found';
    },
  } },
  { path: 'advisor/:visitId/chat', element: <Advisor chat />, handle: {
    title: ({ visitId }: Params) => {
      const visit = getAdvisorVisit(visitId);
      return visit ? `Chat with ${visit.customer}` : 'Visit not found';
    },
  } },
  { path: 'update/:visitId', element: <UpdatePreview />, handle: {
    title: ({ visitId }: Params, search: string) => {
      if (!getAdvisorVisit(visitId)) return 'Visit not found';
      return new URLSearchParams(search).get('view') === 'estimate' ? 'Repair estimate' : 'Inspection findings';
    },
  } },
  { element: <AppShell />, children: [
    { index: true, element: <Home />, handle: { title: 'Your visit' } },
    { path: 'inspect', element: <Inspect />, handle: { title: 'Explore your vehicle' } },
    { path: 'findings', element: <Findings />, handle: { title: 'Your findings' } },
    { path: 'findings/:id', element: <Finding />, handle: { title: findingTitle((title) => title) } },
    { path: 'findings/:id/evidence', element: <Evidence />, handle: { title: findingTitle((title) => `Evidence: ${title}`) } },
    { path: 'help', element: <Help />, handle: { title: 'Help' } },
    { path: 'help/:term', element: <Help />, handle: {
      title: ({ term }: Params) => {
        const entry = getTerm(term);
        return entry && `${entry.title} · Help`;
      },
    } },
    { path: 'summary', element: <Summary />, handle: { title: 'Inspection summary' } },
    { path: 'ask', element: <Ask />, handle: { title: 'Ask your technician' } },
    { path: 'live', element: <Live />, handle: { title: 'Watch repair live' } },
    { path: 'wait/:id', element: <Wait />, handle: { title: findingTitle((title) => `Can ${title.toLowerCase()} wait?`) } },
    { path: 'review', element: <Review />, handle: { title: 'Review repairs' } },
    { path: 'review/:id', element: <ReviewItem />, handle: { title: findingTitle((title) => `Review this repair: ${title}`) } },
    { path: 'done', element: <Done />, handle: { title: 'Decision summary' } },
    { path: '*', element: <NotFound />, handle: { title: 'Page not found' } },
  ] },
];

export function AppRoutes() {
  const { pathname, search } = useLocation();
  const page = useRoutes(routes);
  const match = matchRoutes(routes, pathname)?.at(-1);
  const pageTitle: PageTitle | undefined = match?.route.handle?.title;
  const title = typeof pageTitle === 'function' ? pageTitle(match?.params ?? {}, search) : pageTitle;
  const previousPage = useRef<{ pathname: string; title: string | undefined }>();

  useEffect(() => {
    document.title = `${title ?? 'Page not found'} · OpenHood`;
    const previous = previousPage.current;
    previousPage.current = { pathname, title };
    if (previous?.pathname === pathname && previous.title === title) return;
    if (!navigator.userAgent.includes('jsdom')) window.scrollTo(0, 0);
    if (!previous) return;

    const main = document.querySelector('main');
    const target = main?.querySelector('h1') ?? main;
    if (target) {
      target.tabIndex = -1;
      target.focus({ preventScroll: true });
    }
  }, [pathname, title]);

  return page;
}
