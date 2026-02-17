function getSections() {
  return Array.from(document.querySelectorAll('[data-scrolly-section]'));
}

function getNavLinks() {
  return Array.from(document.querySelectorAll('[data-scrolly-nav-link]'));
}

function setActive(id) {
  for (const link of getNavLinks()) {
    link.classList.toggle('is-active', link.getAttribute('href') === `#${id}`);
  }
}

function initNavObserver() {
  const sections = getSections();
  if (sections.length === 0) return;

  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((e) => e.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio);

      if (visible.length === 0) return;
      const id = visible[0].target.getAttribute('id');
      if (!id) return;
      setActive(id);
      history.replaceState(null, '', `#${id}`);
    },
    { root: document.querySelector('.scrolly-main'), threshold: [0.35, 0.5, 0.65] }
  );

  for (const section of sections) {
    observer.observe(section);
  }

  const initial = window.location.hash?.replace('#', '');
  if (initial) setActive(initial);
}

function initSmoothScroll() {
  const main = document.querySelector('.scrolly-main');
  if (!main) return;

  for (const link of getNavLinks()) {
    link.addEventListener('click', (e) => {
      const href = link.getAttribute('href');
      if (!href || !href.startsWith('#')) return;
      const id = href.slice(1);
      const el = document.getElementById(id);
      if (!el) return;
      e.preventDefault();
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }
}

initNavObserver();
initSmoothScroll();
