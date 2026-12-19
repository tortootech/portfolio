import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { about, chapters, contact, experience, hero, intro, projects, site, toolkit } from './src/content.ts';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Renders the intro screen straight into index.html (from content.ts), so the first
 * thing a visitor sees paints before any JavaScript runs. React takes it over afterwards.
 */
function bootIntro(): Plugin {
  return {
    name: 'boot-intro',
    transformIndexHtml(html) {
      const chars = [...intro.hello]
        .map((c, i) => `<span class="boot-ch" style="--i:${i}">${c === ' ' ? '&nbsp;' : esc(c)}</span>`)
        .join('');
      const markup = `<div id="boot" aria-hidden="true"><div class="boot-text" data-text><p class="boot-hello">${chars}</p><p class="boot-sub" data-sub>${esc(intro.sub)}</p></div></div>`;
      return html.replace('<!--BOOT-->', markup);
    },
  };
}


/** A short fingerprint of the resume PDF: it goes on every resume link, so a new PDF gets a new address
 * and no browser (or email app) can keep showing an old saved copy. */
const RESUME_V = createHash('sha256').update(readFileSync(new URL(`./public/${contact.resume}`, import.meta.url))).digest('hex').slice(0, 10);
const resumeHref = `${contact.resume}?v=${RESUME_V}`;

const abs = (path: string) => new URL(path, site.url).href;

/**
 * Search engines: the title, description, one canonical address, share cards and
 * schema.org data (who she is, where her profiles are), all from content.ts.
 */
function seoHead(): Plugin {
  const person = {
    '@type': 'Person',
    '@id': `${site.url}#vartika`,
    name: site.name,
    givenName: 'Vartika',
    familyName: 'Yadav',
    jobTitle: 'Business Analyst',
    description: site.description,
    url: site.url,
    email: `mailto:${contact.email}`,
    address: { '@type': 'PostalAddress', addressLocality: 'Jaipur', addressRegion: 'Rajasthan', addressCountry: 'IN' },
    alumniOf: { '@type': 'CollegeOrUniversity', name: 'JECRC University', address: 'Jaipur, Rajasthan, India' },
    hasCredential: { '@type': 'EducationalOccupationalCredential', name: 'Microsoft Business Analyst Professional Certificate (Coursera)' },
    knowsAbout: toolkit.groups.flatMap((g) => g.tools.map((t) => t.name)),
    sameAs: [contact.linkedin, contact.github],
  };
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'ProfilePage', '@id': `${site.url}#page`, url: site.url, name: site.title, inLanguage: 'en', mainEntity: { '@id': person['@id'] } },
      { '@type': 'WebSite', '@id': `${site.url}#site`, url: site.url, name: site.name, inLanguage: 'en', author: { '@id': person['@id'] } },
      person,
    ],
  };
  const head = [
    `<title>${esc(site.title)}</title>`,
    `<meta name="description" content="${esc(site.description)}" />`,
    `<meta name="author" content="${esc(site.name)}" />`,
    `<meta name="robots" content="index, follow, max-image-preview:large" />`,
    `<link rel="canonical" href="${site.url}" />`,
    `<meta property="og:type" content="profile" />`,
    `<meta property="profile:first_name" content="Vartika" />`,
    `<meta property="profile:last_name" content="Yadav" />`,
    `<meta property="og:title" content="${esc(site.title)}" />`,
    `<meta property="og:description" content="${esc(site.tagline)}" />`,
    `<meta property="og:site_name" content="${esc(site.name)}" />`,
    `<meta property="og:url" content="${site.url}" />`,
    `<meta property="og:locale" content="en_IN" />`,
    `<meta name="twitter:card" content="summary" />`,
    `<meta name="twitter:title" content="${esc(site.title)}" />`,
    `<meta name="twitter:description" content="${esc(site.tagline)}" />`,
    // the old GitHub Pages copy hands visitors (and search engines) over to the real address
    `<script>if (location.hostname.endsWith('github.io')) location.replace(${JSON.stringify(site.url)} + location.hash);</script>`,
    `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`,
  ].join('\n    ');
  return { name: 'seo-head', transformIndexHtml: (html) => html.replace(/<!--SEO:[^>]*-->/, head) };
}

/**
 * The whole portfolio as plain HTML inside #root: what search engines (and anyone
 * without JavaScript) read. React replaces it on its first render, under the boot screen.
 */
function staticContent(): Plugin {
  const li = (xs: string[]) => xs.map((x) => `<li>${esc(x)}</li>`).join('');
  const html = [
    '<main class="static">',
    `<h1>${esc(site.name)}: Business Analyst</h1>`,
    `<p>${esc(hero.lead.join(' '))}</p>`,
    `<p>${esc(site.description)}</p>`,
    '<h2>Technical toolkit</h2>',
    toolkit.groups.map((g) => `<h3>${esc(g.label)}</h3><ul>${g.tools.map((t) => `<li>${esc(t.name)}: ${esc(t.detail)}</li>`).join('')}</ul>`).join(''),
    '<h2>Case studies</h2>',
    chapters.map((c) => `<article><h3>${esc(c.question)}</h3><p>${esc(c.thesis)}</p><ul>${li(c.points.filter((x) => !x.startsWith('TODO')))}</ul><p>Built: ${esc(c.built.join(', '))}.</p>${c.links.filter((l) => l.href.startsWith('http')).map((l) => `<a href="${l.href}">${esc(l.label)}</a>`).join(' ')}</article>`).join(''),
    '<h2>Projects</h2>',
    projects.map((p) => `<article><h3>${esc(p.title)}</h3><p>${esc(p.summary)}</p><p>${esc(p.outcome)}</p>${p.link.startsWith('http') ? `<a href="${p.link}">View on GitHub</a>` : ''}</article>`).join(''),
    '<h2>Experience and education</h2>',
    experience.map((e) => `<article><h3>${esc(e.role)}, ${esc(e.org)}</h3><p>${esc(e.dates)}</p><ul>${li(e.points)}</ul></article>`).join(''),
    '<h2>About</h2>',
    about.beats.map((b) => `<p>${esc(b.text)}</p>`).join(''),
    '<h2>Contact</h2>',
    `<p>${esc(contact.location)}. Email: <a href="mailto:${contact.email}">${esc(contact.email)}</a>. <a href="${contact.linkedin}">LinkedIn</a> · <a href="${contact.github}">GitHub</a> · <a href="${abs(resumeHref)}">Resume (PDF)</a></p>`,
    '</main>',
  ].join('');
  return { name: 'static-content', transformIndexHtml: (h) => h.replace('<!--STATIC-->', html) };
}

export default defineConfig({
  define: { __RESUME_HREF__: JSON.stringify(resumeHref) },
  // relative asset paths, so the build works at any address (e.g. https://tortootech.github.io/vartika/)
  base: './',
  // GitHub Pages serves this branch's /docs folder
  build: { outDir: 'docs', emptyOutDir: true },
  plugins: [react(), bootIntro(), seoHead(), staticContent()],
});
