import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion as Motion } from 'framer-motion';
import { Navigation } from './components/Navigation';
import { PhotographyGallery, PhotographyProject } from './pages/Photography';
import { About } from './pages/About';
import photographyProjects, { getImagePath } from './photographyData';

const PROJECT_BY_SLUG = new Map(
  photographyProjects.map((project) => [project.slug, project])
);

const isDesignPath = (pathname) => /^\/+design(?:\/|$)/i.test(pathname);

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function parseRouteFromLocation() {
  const { pathname, hash } = window.location;

  if (isDesignPath(pathname)) {
    return { tab: 'Photography', projectSlug: null, normalizedPath: '/photography' };
  }

  // Support legacy hash links (#Photography/:slug) and normalize them
  if (hash && /^#Photography(?:\/|$)/i.test(hash)) {
    const hashParts = hash.slice(1).split('/').filter(Boolean);
    const hashSlug = hashParts[1] ? decodeURIComponent(hashParts[1]) : null;
    if (hashSlug && PROJECT_BY_SLUG.has(hashSlug)) {
      return {
        tab: 'Photography',
        projectSlug: hashSlug,
        normalizedPath: `/photography/${hashSlug}`,
      };
    }
    return { tab: 'Photography', projectSlug: null, normalizedPath: '/photography' };
  }

  const segments = pathname.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
  const first = segments[0]?.toLowerCase();

  if (first === 'about') {
    return { tab: 'About', projectSlug: null, normalizedPath: null };
  }

  if (first === 'photography' && segments[1]) {
    const slug = decodeURIComponent(segments[1]);
    if (PROJECT_BY_SLUG.has(slug)) {
      return { tab: 'Photography', projectSlug: slug, normalizedPath: null };
    }
    return { tab: 'Photography', projectSlug: null, normalizedPath: '/photography' };
  }

  return { tab: 'Photography', projectSlug: null, normalizedPath: null };
}

function routeToPath(route) {
  if (route.tab === 'About') return '/about';
  if (route.projectSlug) return `/photography/${route.projectSlug}`;
  return '/photography';
}

const PAGE_VARIANTS = {
  initial: {
    opacity: 0,
    y: 10,
  },
  animate: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.36,
      ease: [0.22, 1, 0.36, 1],
    },
  },
  exit: {
    opacity: 0,
    y: -6,
    transition: {
      duration: 0.18,
      ease: [0.4, 0, 1, 1],
    },
  },
};

function App() {
  const [route, setRoute] = useState(() => {
    const parsed = parseRouteFromLocation();
    return { tab: parsed.tab, projectSlug: parsed.projectSlug };
  });

  const routeRef = useRef(route);
  const galleryScrollYRef = useRef(0);
  const pendingScrollRef = useRef(null);
  const selectedShowcaseMapRef = useRef(new Map());

  useEffect(() => {
    routeRef.current = route;
  }, [route]);

  // Disable browser automatic scroll restoration so transitions control scroll timing
  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
  }, []);

  // Normalize legacy hash URLs or hidden /design paths on initial mount
  useEffect(() => {
    const parsed = parseRouteFromLocation();
    if (parsed.normalizedPath) {
      window.history.replaceState(null, '', parsed.normalizedPath);
    }
  }, []);

  // Handle browser back / forward navigation
  useEffect(() => {
    const handlePopState = () => {
      const parsed = parseRouteFromLocation();
      const prev = routeRef.current;
      const next = { tab: parsed.tab, projectSlug: parsed.projectSlug };

      if (parsed.normalizedPath) {
        window.history.replaceState(null, '', parsed.normalizedPath);
      }

      if (prev.projectSlug && next.tab === 'Photography' && !next.projectSlug) {
        pendingScrollRef.current = galleryScrollYRef.current;
      } else {
        pendingScrollRef.current = 0;
      }

      setRoute(next);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const activeProject = useMemo(
    () => (route.projectSlug ? PROJECT_BY_SLUG.get(route.projectSlug) ?? null : null),
    [route.projectSlug]
  );

  // Keep document title synchronized with current route
  useEffect(() => {
    if (activeProject) {
      document.title = `Alex Puliatti — ${activeProject.title}`;
    } else if (route.tab === 'About') {
      document.title = 'Alex Puliatti — About';
    } else {
      document.title = 'Alex Puliatti';
    }
  }, [activeProject, route.tab]);

  const handleExitComplete = useCallback(() => {
    if (pendingScrollRef.current !== null) {
      const targetY = pendingScrollRef.current;
      pendingScrollRef.current = null;
      window.scrollTo({ top: targetY, left: 0, behavior: 'instant' });
    }
  }, []);

  const navigateToTab = useCallback((tab) => {
    const current = routeRef.current;
    const isSameRootView =
      (tab === 'Photography' && current.tab === 'Photography' && !current.projectSlug) ||
      (tab === 'About' && current.tab === 'About');

    if (isSameRootView) {
      window.scrollTo({
        top: 0,
        left: 0,
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      });
      return;
    }

    const next = { tab, projectSlug: null };
    const nextPath = routeToPath(next);
    pendingScrollRef.current = 0;

    if (window.location.pathname !== nextPath || window.location.hash) {
      window.history.pushState(null, '', nextPath);
    }
    setRoute(next);
  }, []);

  const openProject = useCallback((project, showcaseSrc) => {
    galleryScrollYRef.current = window.scrollY;
    selectedShowcaseMapRef.current.set(project.slug, showcaseSrc);
    pendingScrollRef.current = 0;

    window.history.pushState({ fromGallery: true }, '', `/photography/${project.slug}`);
    setRoute({ tab: 'Photography', projectSlug: project.slug });
  }, []);

  const closeProject = useCallback(() => {
    pendingScrollRef.current = galleryScrollYRef.current;

    if (window.history.state?.fromGallery) {
      window.history.back();
    } else {
      window.history.pushState(null, '', '/photography');
      setRoute({ tab: 'Photography', projectSlug: null });
    }
  }, []);

  const viewKey = activeProject ? `project-${activeProject.slug}` : route.tab.toLowerCase();

  const activeShowcaseSrc = activeProject
    ? selectedShowcaseMapRef.current.get(activeProject.slug) ??
      getImagePath(activeProject.slug, activeProject.showcaseImages[0])
    : null;

  return (
    <MotionConfig reducedMotion="user">
      <div className="portfolio-shell">
        <Navigation
          activeTab={route.tab}
          onNavigate={navigateToTab}
          onLogoClick={() => navigateToTab('Photography')}
        />

        <div className="page-stage">
          <AnimatePresence mode="wait" onExitComplete={handleExitComplete}>
            <Motion.div
              key={viewKey}
              className="page-transition-shell"
              variants={PAGE_VARIANTS}
              initial="initial"
              animate="animate"
              exit="exit"
            >
              {activeProject ? (
                <PhotographyProject
                  project={activeProject}
                  showcaseSrc={activeShowcaseSrc}
                  onClose={closeProject}
                />
              ) : route.tab === 'About' ? (
                <About />
              ) : (
                <PhotographyGallery onSelectProject={openProject} />
              )}
            </Motion.div>
          </AnimatePresence>
        </div>
      </div>
    </MotionConfig>
  );
}

export default App;
