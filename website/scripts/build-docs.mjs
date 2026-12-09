import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { Marked } from 'marked';

const root = resolve(import.meta.dirname, '../..');
const escape = value => String(value).replace(/[&<>"']/g, character => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[character]);
const pages = readdirSync(join(root, 'docs')).filter(name => name.endsWith('.md')).map(name => ({ source: `docs/${name}`, slug: name === 'index.md' ? 'overview' : name.slice(0,-3) }));
pages.push({ source: 'formats/SCI.md', slug: 'sci' }, { source: 'CONTRIBUTING.md', slug: 'contributing' }, { source: 'website/ASSETS.md', slug: 'media' });
const order = ['introduction','encoding','integration','architecture','sci','research','benchmarking','website','contributing','media','overview'];
for (const page of pages) {
  if (!/^[a-z0-9-]+$/.test(page.slug)) throw new Error(`Unsupported documentation filename: ${page.source}`);
  const tokens = new Marked().lexer(readFileSync(join(root, page.source), 'utf8'));
  const title = tokens.find(token => token.type === 'heading' && token.depth === 1);
  if (!title) throw new Error(`Documentation needs a title: ${page.source}`);
  page.title = title.text;
  page.url = page.slug === 'introduction' ? '/docs/' : `/docs/${page.slug}/`;
}
pages.sort((a,b) => (order.includes(a.slug) ? order.indexOf(a.slug) : order.length) - (order.includes(b.slug) ? order.indexOf(b.slug) : order.length) || a.title.localeCompare(b.title));
const urls = new Map(pages.map(page => [resolve(root,page.source),page.url]));

function docLink(href, source) {
  if (/^(https?:|mailto:)/i.test(href) || href.startsWith('#')) return href;
  if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('//')) throw new Error(`Unsupported documentation link: ${href}`);
  const target = new URL(href, `https://repo.invalid/${source}`);
  const path = resolve(root, '.' + decodeURIComponent(target.pathname));
  if (!path.startsWith(root + sep) || !existsSync(path)) throw new Error(`Broken documentation link in ${source}: ${href}`);
  return (urls.get(path) ?? `https://github.com/ecnivslabs/weft/blob/master/${relative(root,path).split(sep).map(encodeURIComponent).join('/')}`) + target.search + target.hash;
}

export function buildDocs(destination, assets) {
  const nav = current => pages.map(page => `<a href="${page.url}"${current.slug === page.slug ? ' aria-current="page"' : ''}>${escape(page.title)}</a>`).join('\n');
  for (const page of pages) {
    const headings = [], counts = new Map();
    const renderer = new Marked({
      gfm: true,
      walkTokens(token) { if (token.type === 'link' || token.type === 'image') token.href = docLink(token.href,page.source); },
      renderer: {
        html({ text }) { return escape(text); },
        heading({ tokens, depth, text }) {
          const base = text.toLowerCase().replace(/[`*_]/g,'').replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'') || 'section';
          const count = counts.get(base) ?? 0; counts.set(base,count+1);
          const id = count ? `${base}-${count}` : base;
          if (depth === 2) headings.push({ id, text });
          return `<h${depth} id="${escape(id)}">${this.parser.parseInline(tokens)}</h${depth}>\n`;
        },
      },
    });
    const content = renderer.parse(readFileSync(join(root,page.source),'utf8'));
    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(page.title)} | Weft documentation</title>
<meta name="description" content="Weft documentation: ${escape(page.title)}.">
<meta name="theme-color" content="#0b0a0a"><link rel="canonical" href="https://weft.ecnivs.com${page.url}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${assets['base.css']}"><link rel="stylesheet" href="${assets['site.css']}"><link rel="stylesheet" href="${assets['docs.css']}">
</head>
<body>
<a class="skip-link" href="#main">Skip to content</a>
<header class="site-header page-width"><a class="wordmark" href="/" aria-label="Ecnivs Weft home"><span class="brand-pixels" aria-hidden="true"></span><span class="brand-text"><span class="brand-parent">Ecnivs</span> Weft</span></a><nav aria-label="Main navigation"><a href="/#problem">Problem</a><a href="/#watch">Compare</a><a href="/docs/" aria-current="page">Docs</a><a class="badge" href="https://github.com/ecnivslabs/weft">GitHub ↗</a></nav></header>
<div class="docs-layout page-width">
<aside class="docs-sidebar"><nav aria-label="Documentation">${nav(page)}</nav></aside>
<main id="main" class="doc-content">
<details class="docs-menu"><summary>Documentation menu</summary><nav aria-label="Documentation">${nav(page)}</nav></details>
<p class="doc-location"><a href="/docs/">Documentation</a> / ${escape(page.title)}</p>
<article>${content}</article>
<div class="doc-source"><a href="https://github.com/ecnivslabs/weft/blob/master/${page.source}">View source on GitHub</a><a href="/">Back to Weft</a></div>
</main>
<aside class="docs-outline"><nav aria-label="On this page"><p>On this page</p>${headings.map(heading => `<a href="#${escape(heading.id)}">${escape(heading.text)}</a>`).join('\n')}</nav></aside>
</div>
<footer class="site-footer">
<div class="footer-grain" aria-hidden="true"></div>
<div class="page-width footer-inner">
<nav class="footer-grid" aria-label="Footer navigation">
<div class="footer-identity">
<a class="footer-brand" href="https://ecnivs.com/" aria-label="Ecnivs home"><svg width="24" height="24" viewBox="0 0 32 32" fill="none" aria-hidden="true"><defs><linearGradient id="ecnivs-orange" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="hsl(18,71%,53%)"/><stop offset="100%" stop-color="hsl(18,71%,63%)"/></linearGradient></defs><path d="M 4.892 8.777 A 6.5 6.5 0 0 1 17.108 13.223" stroke="#F1ECE2" stroke-width="5" stroke-linecap="round"/><path d="M 4.892 8.777 A 6.5 6.5 0 0 1 17.108 13.223" transform="rotate(180 16 16)" stroke="url(#ecnivs-orange)" stroke-width="5" stroke-linecap="round"/></svg><span>Ecnivs</span></a>
<p>Software built for efficiency.</p>
<a class="footer-email" href="mailto:hello@ecnivs.com">hello@ecnivs.com</a>
</div>
<div class="footer-column"><h2>Explore</h2><a href="https://ecnivs.com/about/">About Ecnivs</a><a href="https://ecnivs.com/dashboard">Dashboard</a><a href="https://ecnivs.com/#videos">Videos</a><a href="https://ecnivs.com/support/">Support</a></div>
<div class="footer-column"><h2>Labs</h2><a href="https://pixie.ecnivs.com" target="_blank" rel="noreferrer">Pixie <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" fill="currentColor" viewBox="0 0 256 256" aria-hidden="true"><path d="M200,64V168a8,8,0,0,1-16,0V83.31L69.66,197.66a8,8,0,0,1-11.32-11.32L172.69,72H88a8,8,0,0,1,0-16H192A8,8,0,0,1,200,64Z"></path></svg></a><a href="https://olive.ecnivs.com" target="_blank" rel="noreferrer">Olive <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" fill="currentColor" viewBox="0 0 256 256" aria-hidden="true"><path d="M200,64V168a8,8,0,0,1-16,0V83.31L69.66,197.66a8,8,0,0,1-11.32-11.32L172.69,72H88a8,8,0,0,1,0-16H192A8,8,0,0,1,200,64Z"></path></svg></a><a href="/">Weft</a></div>
<div class="footer-column"><h2>Resources</h2><a href="https://pixie.ecnivs.com/guide" target="_blank" rel="noreferrer">Pixie docs <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" fill="currentColor" viewBox="0 0 256 256" aria-hidden="true"><path d="M200,64V168a8,8,0,0,1-16,0V83.31L69.66,197.66a8,8,0,0,1-11.32-11.32L172.69,72H88a8,8,0,0,1,0-16H192A8,8,0,0,1,200,64Z"></path></svg></a><a href="https://olive.ecnivs.com/docs/" target="_blank" rel="noreferrer">Olive docs <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" fill="currentColor" viewBox="0 0 256 256" aria-hidden="true"><path d="M200,64V168a8,8,0,0,1-16,0V83.31L69.66,197.66a8,8,0,0,1-11.32-11.32L172.69,72H88a8,8,0,0,1,0-16H192A8,8,0,0,1,200,64Z"></path></svg></a><a href="/docs/">Weft docs</a></div>
<div class="footer-column"><h2>Legal</h2><a href="https://ecnivs.com/privacy/">Privacy policy</a><a href="https://ecnivs.com/terms/">Terms of service</a><a href="https://ecnivs.com/cancellation-refund/">Cancellation and refunds</a></div>
</nav>
<div class="footer-wordmark" aria-hidden="true"><span>Ecnivs</span></div>
</div>
<div class="footer-base"><div class="page-width footer-bottom"><div class="footer-community"><p>&copy; <a href="https://ecnivs.com/">Ecnivs</a>.</p><nav aria-label="Ecnivs social links"><a href="https://github.com/ecnivslabs" target="_blank" rel="noreferrer" aria-label="Ecnivs on GitHub"><svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="currentColor" viewBox="0 0 256 256" aria-hidden="true"><path d="M216,104v8a56.06,56.06,0,0,1-48.44,55.47A39.8,39.8,0,0,1,176,192v40a8,8,0,0,1-8,8H104a8,8,0,0,1-8-8V216H72a40,40,0,0,1-40-40A24,24,0,0,0,8,152a8,8,0,0,1,0-16,40,40,0,0,1,40,40,24,24,0,0,0,24,24H96v-8a39.8,39.8,0,0,1,8.44-24.53A56.06,56.06,0,0,1,56,112v-8a58.14,58.14,0,0,1,7.69-28.32A59.78,59.78,0,0,1,69.07,28,8,8,0,0,1,76,24a59.75,59.75,0,0,1,48,24h24a59.75,59.75,0,0,1,48-24,8,8,0,0,1,6.93,4,59.74,59.74,0,0,1,5.37,47.68A58,58,0,0,1,216,104Z"></path></svg></a><a href="https://www.youtube.com/@ecnivs" target="_blank" rel="noreferrer" aria-label="Ecnivs on YouTube"><svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="currentColor" viewBox="0 0 256 256" aria-hidden="true"><path d="M164.44,121.34l-48-32A8,8,0,0,0,104,96v64a8,8,0,0,0,12.44,6.66l48-32a8,8,0,0,0,0-13.32ZM120,145.05V111l25.58,17ZM234.33,69.52a24,24,0,0,0-14.49-16.4C185.56,39.88,131,40,128,40s-57.56-.12-91.84,13.12a24,24,0,0,0-14.49,16.4C19.08,79.5,16,97.74,16,128s3.08,48.5,5.67,58.48a24,24,0,0,0,14.49,16.41C69,215.56,120.4,216,127.34,216h1.32c6.94,0,58.37-.44,91.18-13.11a24,24,0,0,0,14.49-16.41c2.59-10,5.67-28.22,5.67-58.48S236.92,79.5,234.33,69.52Zm-15.49,113a8,8,0,0,1-4.77,5.49c-31.65,12.22-85.48,12-86,12H128c-.54,0-54.33.2-86-12a8,8,0,0,1-4.77-5.49C34.8,173.39,32,156.57,32,128s2.8-45.39,5.16-54.47A8,8,0,0,1,41.93,68c30.52-11.79,81.66-12,85.85-12h.27c.54,0,54.38-.18,86,12a8,8,0,0,1,4.77,5.49C221.2,82.61,224,99.43,224,128S221.2,173.39,218.84,182.47Z"></path></svg></a><a href="https://www.instagram.com/ecnivslabs/" target="_blank" rel="noreferrer" aria-label="Ecnivs on Instagram"><svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="currentColor" viewBox="0 0 256 256" aria-hidden="true"><path d="M128,80a48,48,0,1,0,48,48A48.05,48.05,0,0,0,128,80Zm0,80a32,32,0,1,1,32-32A32,32,0,0,1,128,160ZM176,24H80A56.06,56.06,0,0,0,24,80v96a56.06,56.06,0,0,0,56,56h96a56.06,56.06,0,0,0,56-56V80A56.06,56.06,0,0,0,176,24Zm40,152a40,40,0,0,1-40,40H80a40,40,0,0,1-40-40V80A40,40,0,0,1,80,40h96a40,40,0,0,1,40,40ZM192,76a12,12,0,1,1-12-12A12,12,0,0,1,192,76Z"></path></svg></a><a href="https://wa.me/919233429872" target="_blank" rel="noreferrer" aria-label="Contact Ecnivs on WhatsApp"><svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="currentColor" viewBox="0 0 256 256" aria-hidden="true"><path d="M152.58,145.23l23,11.48A24,24,0,0,1,152,176a72.08,72.08,0,0,1-72-72A24,24,0,0,1,99.29,80.46l11.48,23L101,118a8,8,0,0,0-.73,7.51,56.47,56.47,0,0,0,30.15,30.15A8,8,0,0,0,138,155ZM232,128A104,104,0,0,1,79.12,219.82L45.07,231.17a16,16,0,0,1-20.24-20.24l11.35-34.05A104,104,0,1,1,232,128Zm-40,24a8,8,0,0,0-4.42-7.16l-32-16a8,8,0,0,0-8,.5l-14.69,9.8a40.55,40.55,0,0,1-16-16l9.8-14.69a8,8,0,0,0,.5-8l-16-32A8,8,0,0,0,104,64a40,40,0,0,0-40,40,88.1,88.1,0,0,0,88,88A40,40,0,0,0,192,152Z"></path></svg></a></nav></div><a class="footer-back" href="#main" aria-label="Back to top"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="currentColor" viewBox="0 0 256 256" aria-hidden="true"><path d="M205.66,117.66a8,8,0,0,1-11.32,0L136,59.31V216a8,8,0,0,1-16,0V59.31L61.66,117.66a8,8,0,0,1-11.32-11.32l72-72a8,8,0,0,1,11.32,0l72,72A8,8,0,0,1,205.66,117.66Z"></path></svg></a></div></div>
</footer>
</body>
</html>`;
    const file = join(destination,page.url,'index.html');
    mkdirSync(dirname(file),{recursive:true}); writeFileSync(file,html);
    if (page.slug === 'introduction') { mkdirSync(join(destination,'docs/introduction'),{recursive:true}); writeFileSync(join(destination,'docs/introduction/index.html'),html); }
  }
  return pages.length;
}
