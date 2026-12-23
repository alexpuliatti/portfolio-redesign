import { useEffect, useId, useState } from 'react';
import photographyProjects, { getImagePath } from '../photographyData';
import {
  DEFAULT_LOOP_GRADIENT,
  getCachedPhotoLoopGradient,
  loadPhotoLoopGradient,
} from '../photoGradient';

const BIO_GRADIENT_SRC = photographyProjects[0]
  ? getImagePath(photographyProjects[0].slug, photographyProjects[0].showcaseImages[0])
  : null;
const INTERESTS_GRADIENT_SRC = photographyProjects[1]
  ? getImagePath(photographyProjects[1].slug, photographyProjects[1].showcaseImages[0])
  : null;
const CLIENTS_GRADIENT_SRC = photographyProjects[2]
  ? getImagePath(photographyProjects[2].slug, photographyProjects[2].showcaseImages[0])
  : null;

function usePhotoGradient(src) {
  const [gradient, setGradient] = useState(
    () => getCachedPhotoLoopGradient(src) || DEFAULT_LOOP_GRADIENT
  );

  useEffect(() => {
    if (!src) return undefined;

    const cached = getCachedPhotoLoopGradient(src);
    if (cached) {
      setGradient(cached);
      return undefined;
    }

    let cancelled = false;
    loadPhotoLoopGradient(src).then((extracted) => {
      if (!cancelled && extracted) {
        setGradient(extracted);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [src]);

  return gradient;
}

function GradientRail({ gradient, className = '' }) {
  return (
    <span className={`about-gradient-rail ${className}`} aria-hidden="true">
      <span className="about-gradient-rail-glow">
        <span
          className="about-gradient-rail-flow"
          style={{ backgroundImage: gradient }}
        />
      </span>
      <span className="about-gradient-rail-core">
        <span
          className="about-gradient-rail-flow"
          style={{ backgroundImage: gradient }}
        />
      </span>
    </span>
  );
}

const ARCHIVE_DATA = [
  { category: 'Personal', title: 'WIP', date: '2026' },
  { category: 'Client', title: 'The Kooples', date: '2025' },
  { category: 'Personal', title: 'Yourmirror.io', date: '2025' },
  { category: 'In-house', title: 'Signature AI', date: '2024' },
  { category: 'Talk', title: 'Apex Lab', date: '2024' },
  { category: 'Client', title: 'A-Cold-Wall', date: '2024' },
  { category: 'Talk', title: 'Royal College of Art Creative AI Lab', date: '2024' },
  { category: 'Talk', title: "King's College Lecture", date: '2024' },
  { category: 'Personal', title: 'Zurich53', date: '2024' },
  { category: 'Client', title: 'Oree NYC', date: '2023' },
  { category: 'Client', title: 'Rkomi', date: '2023' },
  { category: 'Client', title: 'Irama', date: '2023' },
  { category: 'Client', title: 'Warner Music Group', date: '2023' },
  { category: 'Client', title: 'Universal Music Group', date: '2023' },
  { category: 'Client', title: 'Black Coffee', date: '2023' },
  { category: 'Client', title: 'Peggy Gou', date: '2023' },
  { category: 'Client', title: 'The Martinez Brothers', date: '2023' },
  { category: 'Personal', title: 'Rend', date: '2023' },
  { category: 'In-house', title: 'Maison Margiela', date: '2022' },
  { category: 'In-house', title: 'Marni', date: '2022' },
  { category: 'In-house', title: 'Diesel', date: '2022' },
  { category: 'Client', title: 'Wasted Youth', date: '2020' },
  { category: 'Personal', title: 'Dropart', date: '2019' },
  { category: 'Personal', title: 'Entourage', date: '2016' },
];

const INTERESTS_DATA = [
  {
    id: 'visual-artists',
    title: 'Visual Artists',
    items: [
      { title: 'Rory Menage' },
      { title: 'Sergio Fiorentino' },
      { title: 'Rita Ackermann' },
      { title: 'Cy Twombly' },
      { title: 'Ren Hang' },
      { title: 'Emmanuel Lubezki' },
    ],
  },
  {
    id: 'sounds',
    title: 'Sounds',
    items: [
      { title: 'Jóhann Jóhannsson' },
      { title: 'Keith Jarrett' },
      { title: 'Hania Rani' },
      { title: 'Justin Vernon' },
    ],
  },
  {
    id: 'read',
    title: 'Read',
    items: [
      { title: 'On the Perfect State', author: 'Al Farabi' },
      { title: 'The Late Mattia Pascal', author: 'Pirandello' },
      { title: 'A Little Life', author: 'Yanagihara' },
      { title: 'The Aleph', author: 'Borges' },
      { title: 'The Integrated Mind', author: 'Ledoux & Gazzaniga' },
    ],
  },
];

function Disclosure({
  title,
  headingLevel = 'h2',
  isOpen,
  onToggle,
  className = '',
  accentGradient,
  children,
}) {
  const panelId = useId();
  const Heading = headingLevel;

  return (
    <div className={`disclosure ${className}${isOpen ? ' is-open' : ''}`}>
      <button
        type="button"
        className="disclosure-trigger"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={onToggle}
      >
        <Heading className="disclosure-title">{title}</Heading>
        <span className="disclosure-icon" aria-hidden="true" />
      </button>

      <div
        id={panelId}
        className="disclosure-panel"
        aria-hidden={!isOpen}
        inert={!isOpen || undefined}
      >
        <div className="disclosure-panel-inner">
          {accentGradient && (
            <GradientRail
              gradient={accentGradient}
              className="about-section-rail"
            />
          )}
          {children}
        </div>
      </div>
    </div>
  );
}

export function About() {
  const [openSection, setOpenSection] = useState(null);
  const [openInterest, setOpenInterest] = useState(null);

  const bioGradient = usePhotoGradient(BIO_GRADIENT_SRC);
  const interestsGradient = usePhotoGradient(INTERESTS_GRADIENT_SRC);
  const clientsGradient = usePhotoGradient(CLIENTS_GRADIENT_SRC);

  const toggleSection = (section) => {
    setOpenSection((current) => (current === section ? null : section));
  };

  const toggleInterest = (id) => {
    setOpenInterest((current) => (current === id ? null : id));
  };

  return (
    <main className="about-page">
      <div className="about-content">
        <section className="about-intro" aria-label="Biography and contact">
          <div className="about-bio">
            <GradientRail gradient={bioGradient} className="about-bio-rail" />
            <p>
              I’ve designed garments with some of the most culturally relevant
              brands and worked alongside defining musicians of our generation.
              Since then, I’ve taken a slightly different path and have been
              having a lot of fun with technology. Right now, I’m doing research
              in neuroscience and building something new.
            </p>
          </div>

          <div className="about-contact">
            <a href="mailto:a@puliatti.com" className="about-contact-link">
              a@puliatti.com
            </a>
            <a
              href="https://www.instagram.com/alexpuliatti"
              target="_blank"
              rel="noopener noreferrer"
              className="about-contact-link"
            >
              Instagram
            </a>
            <a
              href="https://www.are.na/a-p-8ilc0lfnvlk/channels"
              target="_blank"
              rel="noopener noreferrer"
              className="about-contact-link"
            >
              Are.na
            </a>
          </div>
        </section>

        <section className="about-sections" aria-label="Additional details">
          <Disclosure
            title="Things I like"
            headingLevel="h2"
            className="about-section"
            accentGradient={interestsGradient}
            isOpen={openSection === 'interests'}
            onToggle={() => toggleSection('interests')}
          >
            <div className="about-interests">
              {INTERESTS_DATA.map((group) => (
                <Disclosure
                  key={group.id}
                  title={group.title}
                  headingLevel="h3"
                  className="about-interest-group"
                  isOpen={openInterest === group.id}
                  onToggle={() => toggleInterest(group.id)}
                >
                  <ul className="about-interest-list">
                    {group.items.map((item) => (
                      <li key={item.title}>
                        <span>{item.title}</span>
                        {item.author && (
                          <span className="about-book-author">{item.author}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </Disclosure>
              ))}
            </div>
          </Disclosure>

          <Disclosure
            title="Clients"
            headingLevel="h2"
            className="about-section"
            accentGradient={clientsGradient}
            isOpen={openSection === 'clients'}
            onToggle={() => toggleSection('clients')}
          >
            <div className="about-clients">
              <div className="archive-table" role="table" aria-label="Selected archive">
                <div className="archive-row archive-header" role="row">
                  <span className="archive-cell archive-year" role="columnheader">
                    Year
                  </span>
                  <span className="archive-cell archive-name" role="columnheader">
                    Name
                  </span>
                  <span className="archive-cell archive-category" role="columnheader">
                    Category
                  </span>
                </div>

                {ARCHIVE_DATA.map((item) => (
                  <div
                    className="archive-row"
                    role="row"
                    key={`${item.date}-${item.title}`}
                  >
                    <span className="archive-cell archive-year" role="cell">
                      {item.date}
                    </span>
                    <span className="archive-cell archive-name" role="cell">
                      {item.title}
                    </span>
                    <span className="archive-cell archive-category" role="cell">
                      {item.category}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </Disclosure>
        </section>
      </div>
    </main>
  );
}
