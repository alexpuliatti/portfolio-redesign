import { motion as Motion } from 'framer-motion';

const NAV_ITEMS = [
  { id: 'Photography', label: 'Photography', href: '/photography' },
  { id: 'About', label: 'About', href: '/about' },
];

const PILL_SPRING = {
  type: 'spring',
  stiffness: 460,
  damping: 36,
};

function isUnmodifiedLeftClick(event) {
  return (
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  );
}

export function Navigation({ activeTab, onNavigate, onLogoClick }) {
  return (
    <header className="site-topbar">
      <button
        type="button"
        className="topbar-logo"
        onClick={onLogoClick}
      >
        ALEX PULIATTI
      </button>

      <nav className="topbar-nav" aria-label="Primary">
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;

          return (
            <a
              key={item.id}
              href={item.href}
              className={`nav-pill${isActive ? ' is-active' : ''}`}
              aria-current={isActive ? 'page' : undefined}
              onClick={(event) => {
                if (isUnmodifiedLeftClick(event)) {
                  event.preventDefault();
                  onNavigate(item.id);
                }
              }}
            >
              {isActive && (
                <Motion.span
                  layoutId="nav-active-pill"
                  className="nav-pill-bg"
                  transition={PILL_SPRING}
                  aria-hidden="true"
                />
              )}
              <span className="nav-pill-label">{item.label}</span>
            </a>
          );
        })}
      </nav>
    </header>
  );
}
