import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import { ArrowLeft, ChevronLeft, ChevronRight, X } from 'lucide-react';
import photographyProjects, { getImagePath } from '../photographyData';
import { ResponsivePhoto } from '../components/ResponsivePhoto';
import { getPhoto } from '../photographyImages';
import {
  DEFAULT_LINE_GRADIENT,
  getCachedPhotoGradient,
  loadPhotoGradient,
} from '../photoGradient';

// ─── Batched scroll manager for visible connecting lines ───
// Reads all layout geometry first, then writes transforms in a single rAF pass.
const lineEntries = new Set();
let scrollListenerActive = false;
let scrollTicking = false;

function flushLineTransforms() {
  const viewportHeight = window.innerHeight;
  const measurements = [];

  lineEntries.forEach((entry) => {
    const el = entry.lineRef.current;
    const wrapper = el?.parentElement;
    if (!el || !wrapper) return;

    const rect = wrapper.getBoundingClientRect();
    let scale = 1;

    if (entry.isTopLine) {
      const initialBottom = Math.max(1, viewportHeight * 0.28);
      const progress = Math.max(0, initialBottom - rect.bottom) / initialBottom;
      scale = Math.max(0, Math.min(1, 1 - progress * 1.25));
    } else {
      const gapSize = Math.max(96, Math.min(240, viewportHeight * 0.24));
      const distFromBottom = viewportHeight - rect.bottom;
      const progress = distFromBottom / (gapSize + viewportHeight * 0.75);
      scale = Math.max(0, Math.min(1, 1 - Math.max(0, progress - 0.35) * 1.65));
    }

    measurements.push({ el, scale });
  });

  for (let i = 0; i < measurements.length; i += 1) {
    const { el, scale } = measurements[i];
    el.style.transform = `translate3d(-50%, 0, 0) scaleY(${scale.toFixed(4)})`;
  }
}

function handleSharedScroll() {
  if (scrollTicking) return;
  scrollTicking = true;
  window.requestAnimationFrame(() => {
    flushLineTransforms();
    scrollTicking = false;
  });
}

function registerLine(entry) {
  lineEntries.add(entry);
  if (!scrollListenerActive) {
    window.addEventListener('scroll', handleSharedScroll, { passive: true });
    scrollListenerActive = true;
  }
  handleSharedScroll();
}

function unregisterLine(entry) {
  lineEntries.delete(entry);
  if (lineEntries.size === 0 && scrollListenerActive) {
    window.removeEventListener('scroll', handleSharedScroll);
    scrollListenerActive = false;
  }
}

// ─── Vertical Connecting Thread ───
const ConnectingLine = memo(function ConnectingLine({
  nextImageSrc,
  className = '',
  isTopLine = false,
}) {
  const lineRef = useRef(null);
  const [gradient, setGradient] = useState(
    () => getCachedPhotoGradient(nextImageSrc) || DEFAULT_LINE_GRADIENT
  );
  const [revealed, setRevealed] = useState(isTopLine);
  const [shouldExtract, setShouldExtract] = useState(isTopLine);

  // Reveal line and trigger thumbnail color sampling when near viewport
  useEffect(() => {
    const el = lineRef.current;
    if (!el) return undefined;

    const sampleObserver = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShouldExtract(true);
          sampleObserver.disconnect();
        }
      },
      { rootMargin: '500px 0px' }
    );

    const revealObserver = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setRevealed(true);
          revealObserver.disconnect();
        }
      },
      { rootMargin: '0px 0px -5% 0px' }
    );

    sampleObserver.observe(el);
    if (!isTopLine) {
      revealObserver.observe(el);
    }

    return () => {
      sampleObserver.disconnect();
      revealObserver.disconnect();
    };
  }, [isTopLine]);

  // Sample vertical palette from tiny prepared thumbnail once near viewport
  useEffect(() => {
    if (!shouldExtract || !nextImageSrc) return undefined;

    const cached = getCachedPhotoGradient(nextImageSrc);
    if (cached) {
      setGradient(cached);
      return undefined;
    }

    let cancelled = false;
    loadPhotoGradient(nextImageSrc).then((extracted) => {
      if (!cancelled && extracted) {
        setGradient(extracted);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [shouldExtract, nextImageSrc]);

  // Only register with scroll manager while within viewport buffer
  useEffect(() => {
    const el = lineRef.current;
    if (!el) return undefined;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      el.style.transform = 'translate3d(-50%, 0, 0) scaleY(1)';
      return undefined;
    }

    const entry = { lineRef, isTopLine };
    let registered = false;

    const visibilityObserver = new IntersectionObserver(
      ([intersection]) => {
        if (intersection.isIntersecting && !registered) {
          registered = true;
          registerLine(entry);
        } else if (!intersection.isIntersecting && registered) {
          registered = false;
          unregisterLine(entry);
        }
      },
      { rootMargin: '150px 0px' }
    );

    visibilityObserver.observe(el);

    return () => {
      visibilityObserver.disconnect();
      if (registered) {
        unregisterLine(entry);
      }
    };
  }, [isTopLine]);

  return (
    <div
      ref={lineRef}
      className={`connecting-line ${className}${revealed ? ' is-revealed' : ''}`}
      style={{ background: gradient }}
      aria-hidden="true"
    />
  );
});

// ─── Build flat showcase feed across all projects ───
const GALLERY_ITEMS = (() => {
  const items = [];
  photographyProjects.forEach((project) => {
    project.showcaseImages.forEach((img, idx) => {
      items.push({
        id: `${project.id}-showcase-${idx}`,
        project,
        title: project.title,
        src: getImagePath(project.slug, img),
        originalSrc: getImagePath(project.slug, img),
        order: project.order,
        showcaseIdx: idx,
      });
    });
  });
  items.sort((a, b) => a.order - b.order || a.showcaseIdx - b.showcaseIdx);
  return items;
})();

const ShowcaseItem = memo(function ShowcaseItem({ item, index, onSelect }) {
  const [imageLoaded, setImageLoaded] = useState(false);
  const thumbSrc = getPhoto(item.src).thumb;
  const eager = index < 2;

  return (
    <figure className="gallery-figure">
      <button
        type="button"
        className="gallery-trigger"
        onClick={() => onSelect(item.project, item.originalSrc)}
        aria-label={`Open ${item.title} series`}
      >
        <div className="lqip-container">
          <img
            src={`${import.meta.env.BASE_URL}${thumbSrc}`}
            alt=""
            className={`lqip-thumb${imageLoaded ? ' is-hidden' : ''}`}
            aria-hidden="true"
          />
          <ResponsivePhoto
            src={item.src}
            usage="gallery"
            alt={item.title}
            loading={eager ? 'eager' : 'lazy'}
            fetchPriority={index === 0 ? 'high' : undefined}
            className={`lqip-full${imageLoaded ? ' is-visible' : ''}`}
            onLoad={() => setImageLoaded(true)}
            onContextMenu={(event) => event.preventDefault()}
          />
        </div>
      </button>
    </figure>
  );
});

export function PhotographyGallery({ onSelectProject }) {
  return (
    <main className="photography-page">
      <div className="intro-divider-wrapper">
        {GALLERY_ITEMS.length > 0 && (
          <ConnectingLine
            className="top-line"
            nextImageSrc={GALLERY_ITEMS[0].src}
            isTopLine
          />
        )}
      </div>

      <div className="image-list">
        {GALLERY_ITEMS.map((item, idx) => {
          const isLast = idx === GALLERY_ITEMS.length - 1;
          const nextImageSrc = !isLast ? GALLERY_ITEMS[idx + 1].src : null;

          return (
            <div key={item.id} className="image-wrapper">
              <ShowcaseItem
                item={item}
                index={idx}
                onSelect={onSelectProject}
              />
              {!isLast && <ConnectingLine nextImageSrc={nextImageSrc} />}
            </div>
          );
        })}
      </div>
    </main>
  );
}

// ─── Detail Grid Item with LQIP blur-free opacity crossfade ───
const DetailGridItem = memo(function DetailGridItem({
  src,
  projectTitle,
  index,
  onOpenLightbox,
}) {
  const containerRef = useRef(null);
  const [visible, setVisible] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);

  const thumbSrc = getPhoto(src).thumb;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '250px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="project-detail-item" ref={containerRef}>
      <button
        type="button"
        className="detail-trigger"
        onClick={() => onOpenLightbox(src)}
        aria-label={`View photograph ${index + 1} of ${projectTitle}`}
      >
        <div className="lqip-container">
          <img
            src={`${import.meta.env.BASE_URL}${thumbSrc}`}
            alt=""
            className={`lqip-thumb${imageLoaded ? ' is-hidden' : ''}`}
            aria-hidden="true"
          />
          {visible && (
            <ResponsivePhoto
              src={src}
              usage="detail"
              alt={`${projectTitle} — photograph ${index + 1}`}
              className={`lqip-full${imageLoaded ? ' is-visible' : ''}`}
              onLoad={() => setImageLoaded(true)}
            />
          )}
        </div>
      </button>
    </div>
  );
});

function useIsSingleColumn() {
  const [isSingle, setIsSingle] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(max-width: 900px)').matches
      : false
  );

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 900px)');
    const handleChange = (event) => setIsSingle(event.matches);
    setIsSingle(mediaQuery.matches);
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  return isSingle;
}

export function PhotographyProject({ project, showcaseSrc, onClose }) {
  const [enlargedImage, setEnlargedImage] = useState(null);
  const isSingleColumn = useIsSingleColumn();

  const detailColumns = useMemo(() => {
    const items = (project.detailImages ?? []).map((img, idx) => {
      const src = getImagePath(project.slug, img);
      const photo = getPhoto(src);
      return {
        img,
        src,
        index: idx + 1,
        ratio: photo.height / photo.width,
      };
    });

    if (isSingleColumn || items.length <= 1) {
      return [items];
    }

    const left = [];
    const right = [];
    let leftHeight = 0;
    let rightHeight = 0;
    const gapWeight = 0.12;

    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (leftHeight <= rightHeight) {
        left.push(item);
        leftHeight += item.ratio + gapWeight;
      } else {
        right.push(item);
        rightHeight += item.ratio + gapWeight;
      }
    }

    return [left, right];
  }, [isSingleColumn, project]);

  const projectImages = useMemo(() => {
    const images = [showcaseSrc];
    if (project.detailImages?.length) {
      images.push(
        ...project.detailImages.map((img) => getImagePath(project.slug, img))
      );
    }
    return images;
  }, [project, showcaseSrc]);

  const enlargedIndex = enlargedImage ? projectImages.indexOf(enlargedImage) : -1;

  const stepLightbox = useCallback(
    (delta) => {
      if (projectImages.length <= 1 || enlargedIndex === -1) return;
      const nextIndex = (enlargedIndex + delta + projectImages.length) % projectImages.length;
      setEnlargedImage(projectImages[nextIndex]);
    },
    [enlargedIndex, projectImages]
  );

  // Lock page scroll while lightbox dialog is open
  useEffect(() => {
    if (!enlargedImage) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [enlargedImage]);

  // Keyboard navigation for project view and lightbox
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        if (enlargedImage) {
          setEnlargedImage(null);
        } else {
          onClose();
        }
      } else if (enlargedImage && event.key === 'ArrowRight') {
        stepLightbox(1);
      } else if (enlargedImage && event.key === 'ArrowLeft') {
        stepLightbox(-1);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enlargedImage, onClose, stepLightbox]);

  return (
    <main className="project-expanded">
      <div className="project-expanded-layout">
        <aside className="project-showcase-side">
          <div className="project-showcase-sticky">
            <button
              type="button"
              className="project-back-link"
              onClick={onClose}
            >
              <ArrowLeft size={14} strokeWidth={1.5} aria-hidden="true" />
              <span>Photography</span>
            </button>

            <button
              type="button"
              className="project-showcase-trigger"
              onClick={() => setEnlargedImage(showcaseSrc)}
              aria-label={`View lead photograph of ${project.title} fullscreen`}
            >
              <ResponsivePhoto
                src={showcaseSrc}
                usage="project"
                loading="eager"
                fetchPriority="high"
                alt={project.title}
                className="project-showcase-image"
              />
            </button>

            <h1 className="project-showcase-title">{project.title}</h1>
          </div>
        </aside>

        <section
          className="project-detail-side"
          aria-label={`${project.title} photographs`}
        >
          <div
            className={`project-detail-columns${detailColumns.length === 1 ? ' is-single' : ''}`}
          >
            {detailColumns.map((column, columnIdx) => (
              <div className="project-detail-column" key={columnIdx}>
                {column.map((item) => (
                  <DetailGridItem
                    key={item.img}
                    src={item.src}
                    projectTitle={project.title}
                    index={item.index}
                    onOpenLightbox={setEnlargedImage}
                  />
                ))}
              </div>
            ))}
          </div>
        </section>
      </div>

      {createPortal(
        <AnimatePresence>
          {enlargedImage && (
            <Motion.div
              key="lightbox"
              role="dialog"
              aria-modal="true"
              aria-label={`${project.title} photograph viewer`}
              className="fullscreen-overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1] } }}
              exit={{ opacity: 0, transition: { duration: 0.16, ease: [0.4, 0, 1, 1] } }}
              onClick={() => setEnlargedImage(null)}
            >
              <button
                type="button"
                className="lightbox-btn lightbox-close"
                aria-label="Close lightbox"
                onClick={(event) => {
                  event.stopPropagation();
                  setEnlargedImage(null);
                }}
              >
                <X size={20} strokeWidth={1.5} aria-hidden="true" />
              </button>

              {projectImages.length > 1 && (
                <>
                  <button
                    type="button"
                    className="lightbox-btn lightbox-prev"
                    aria-label="Previous photograph"
                    onClick={(event) => {
                      event.stopPropagation();
                      stepLightbox(-1);
                    }}
                  >
                    <ChevronLeft size={22} strokeWidth={1.5} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="lightbox-btn lightbox-next"
                    aria-label="Next photograph"
                    onClick={(event) => {
                      event.stopPropagation();
                      stepLightbox(1);
                    }}
                  >
                    <ChevronRight size={22} strokeWidth={1.5} aria-hidden="true" />
                  </button>
                </>
              )}

              <Motion.div
                key={enlargedImage}
                className="lightbox-media"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{
                  opacity: 1,
                  scale: 1,
                  transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1] },
                }}
                exit={{
                  opacity: 0,
                  scale: 0.98,
                  transition: { duration: 0.14, ease: [0.4, 0, 1, 1] },
                }}
                onClick={(event) => event.stopPropagation()}
              >
                <ResponsivePhoto
                  src={enlargedImage}
                  usage="fullscreen"
                  loading="eager"
                  alt={`${project.title} — photograph ${enlargedIndex + 1}`}
                  className="lightbox-image"
                />
              </Motion.div>
            </Motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </main>
  );
}
