/**
 * Gera TODAS as landing pages estáticas de SEO (cidades + sazonais + nichos),
 * a página 404 e regenera o sitemap.xml + o llms.txt com a home + todas elas.
 *
 * Roda DEPOIS do build/prerender. Para cada item, escreve dist/<slug>/index.html
 * — página estática (sem depender de JS) que HERDA A IDENTIDADE VISUAL DA HOME
 * (mesmas cores, fontes, header glass, hero escuro, pill-images, FAQ e rodapé),
 * com title/description/canonical/
 * H1 próprios, Open Graph + Twitter Card, GA4, JSON-LD (LocalBusiness provider +
 * Service + BreadcrumbList + FAQPage) e CTAs que abrem o formulário da home
 * com o contexto da landing preservado.
 *
 * FONTE ÚNICA do conteúdo (editável à mão):
 *   - src/data/cidades.json   → páginas "chef particular + cidade"
 *   - src/data/sazonais.json  → páginas por ocasião/estação (réveillon, inverno...)
 *   - src/data/nichos.json    → páginas por nicho (bodas, pousadas...)
 *   - src/data/faq.json       → FAQ reaproveitado (visível + FAQPage JSON-LD)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderCatalogo } from './catalogo-publico.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');
const SITE = 'https://paladaresdamantiqueira.com.br';
const TEL = '+5512997710040';
const IG_MARCA = 'https://www.instagram.com/paladaresdamantiqueira/';
const IG_CHEF = 'https://www.instagram.com/rafaeldjacob/';
const IG_ATELIE = 'https://www.instagram.com/fernandamarton.docesmomentos/';
const GBP_URL = 'https://www.google.com/maps/place/?q=place_id:ChIJzXUll8iJzJQR2SJ60hPQGyk';
const GA_ID = 'G-42VSMJHHFD';
const EYEBROW = 'Chef Particular · Serra da Mantiqueira';

const esc = (s) =>
  String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const stripTags = (s) => String(s ?? '').replace(/<[^>]+>/g, '');
const jl = (s) => String(s ?? '').replace(/\*/g, '').trim();
const load = (f) => JSON.parse(fs.readFileSync(path.join(root, 'src/data', f), 'utf8'));

// Normaliza cidades, sazonais e nichos para um mesmo formato de "landing".
const cidades = load('cidades.json').map((c) => ({
  slug: c.slug,
  title: c.title,
  description: c.description,
  h1: c.h1,
  lead: c.lead,
  paragrafos: c.paragrafos,
  faq: c.faq,
  experienciaTitulo: `A experiência em ${c.cidade}`,
  listaTitulo: `Ocasiões em ${c.cidade}`,
  lista: c.ocasioes,
  ctaTitulo: `Vamos planejar o seu encontro em ${c.cidade}?`,
  serviceName: `Chef particular em ${c.cidade}`,
  breadcrumb: `Chef particular em ${c.cidade}`,
  chip: c.cidade,
  areaServedName: c.cidade,
  areaServedType: 'City',
}));

// Sazonais e nichos compartilham o mesmo formato (campos já prontos);
// só recebem a área de atendimento regional (a serra).
const regionais = (file) =>
  load(file).map((s) => ({ ...s, areaServedName: 'Serra da Mantiqueira', areaServedType: 'Place' }));

const sazonais = regionais('sazonais.json');
const nichos = regionais('nichos.json');

const landings = [...cidades, ...sazonais, ...nichos];

// Toda validação acontece antes do primeiro write. Um slug inválido pode escapar
// de dist/ e slugs repetidos sobrescrevem páginas sem aviso.
const slugSeguro = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const slugsVistos = new Set();
for (const landing of landings) {
  if (!slugSeguro.test(landing.slug) || landing.slug === '404' || landing.slug === 'index') {
    throw new Error(`[gen-landings] slug inseguro ou reservado: ${JSON.stringify(landing.slug)}`);
  }
  if (slugsVistos.has(landing.slug)) {
    throw new Error(`[gen-landings] slug duplicado: ${landing.slug}`);
  }
  slugsVistos.add(landing.slug);
}

const homePath = path.join(dist, 'index.html');
if (!fs.existsSync(homePath) || !/<div\s+id=["']root["'][^>]*\bdata-prerendered=["']true["']/.test(fs.readFileSync(homePath, 'utf8'))) {
  throw new Error('[gen-landings] home não está pré-renderizada em dist/index.html; abortei antes de escrever as landings.');
}

// Prova social real: selo do Perfil Google (nota e total conferidos, com data) e
// trechos de avaliações reproduzidos somente com autorização registrada do autor.
// Nenhum Review/aggregateRating vai para o JSON-LD (avaliações da própria empresa
// não são elegíveis a estrelas no Google).
const DEPOIMENTOS = load('depoimentos.json');
const depoimentosAutorizados = (slug) =>
  (DEPOIMENTOS.depoimentos ?? []).filter(
    (d) => d.trecho && d.nome && d.autorizadoEm && (!d.paginas?.length || d.paginas.includes(slug)),
  );
const mesConferido = (iso) => {
  const [ano, mes] = iso.split('-');
  return `${['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][Number(mes) - 1]}/${ano}`;
};
function depoimentosHtml(n) {
  const { perfil } = DEPOIMENTOS;
  const lista = depoimentosAutorizados(n.slug);
  const cartoes = lista.length
    ? `<ul class="depo-list">${lista
        .map(
          (d) =>
            `<li><blockquote><p>“${esc(d.trecho)}”</p></blockquote><p class="depo-autor">${esc(d.nome)}${[d.ocasiao, d.cidade, d.mes].filter(Boolean).map((t) => ` · ${esc(t)}`).join('')}</p></li>`,
        )
        .join('')}</ul>`
    : '';
  return `      <section class="block cream" id="avaliacoes">
        <div class="wrap review-cta">
          <span class="eyebrow-dark">Avaliações</span>
          <h2>O que dizem no Google</h2>
          <p class="depo-selo"><span aria-hidden="true">★</span> <strong>${esc(perfil.nota)}</strong> no Google · ${perfil.total} avaliações <small>(conferido em ${mesConferido(perfil.conferidoEm)})</small></p>
          ${cartoes}
          ${lista.length ? '<p class="depo-nota">Trechos reproduzidos com autorização dos autores.</p>' : ''}
          <div class="depo-acoes">
            <a class="btn" href="${esc(perfil.url)}" target="_blank" rel="noopener">Ver as avaliações no Google</a>
            <a class="depo-link" href="${esc(perfil.avaliarUrl)}" target="_blank" rel="noopener">Já viveu uma experiência? Deixe a sua avaliação</a>
          </div>
        </div>
      </section>`;
}

// FAQ geral reaproveitado da home — subconjunto que faz sentido em toda landing.
// O MESMO conjunto é exibido na página E emitido como FAQPage JSON-LD (o Google
// exige que o conteúdo do schema esteja visível na página).
const FAQ_TODAS = load('faq.json');
const FAQ_LANDING = [FAQ_TODAS[0], FAQ_TODAS[1], FAQ_TODAS[2], FAQ_TODAS[4], FAQ_TODAS[6]].filter(Boolean);
// Páginas de ceia usam apenas as próprias perguntas: as gerais falam do chef em casa.
const faqDaLanding = (landing) =>
  landing.encomendasNatal || landing.encomendasReveillon
    ? (landing.faq ?? [])
    : [...FAQ_LANDING, ...(landing.faq ?? [])];

/* ------------------------------------------------------------------ ícones SVG */
const ICO = {
  phone:
    '<svg class="ico" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg>',
  instagram:
    '<svg class="ico" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>',
  message:
    '<svg class="ico" viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>',
  arrow:
    '<svg class="ico" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>',
  pin: '<svg class="ico" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>',
};
/* -------------------------------------------------------- formulário + tracking */
function ocasiaoDaLanding(n) {
  if (n.slug.includes('casamento') || n.slug.includes('mini-wedding') || n.slug.includes('bodas')) {
    return 'Bodas / casamento';
  }
  if (n.slug.includes('aniversario')) return 'Aniversário';
  if (n.slug.includes('reveillon')) return 'Réveillon na serra';
  if (n.slug.includes('natal')) return 'Natal na serra';
  return '';
}

function contextoLanding(n) {
  const params = new URLSearchParams({ pagina: n.slug });
  if (n.areaServedType === 'City') params.set('cidade', n.areaServedName);
  const ocasiao = ocasiaoDaLanding(n);
  if (ocasiao) params.set('ocasiao', ocasiao);
  return params;
}

function pedidoLink(n, ponto) {
  const params = contextoLanding(n);
  params.set('pedido', '1');
  params.set('ponto', ponto);
  return `/?${params.toString()}`;
}

function navegacaoLink(n, destino) {
  if (n.slug === '404') return `/#${destino}`;
  return `/?${contextoLanding(n).toString()}#${destino}`;
}

// Mede o início do pedido separadamente. A conversão `solicitar_orcamento`
// continua reservada ao clique final que realmente abre o WhatsApp.
const trackFormulario = (n, origem) =>
  `onclick="window.gtag&amp;&amp;gtag('event','abrir_formulario',{origem:'landing_${origem}',pagina:'${n.slug}'})"`;

/* ----------------------------------------------------------------- JSON-LD */
// Provider completo emitido NA PRÓPRIA landing, para o @id resolver sem depender
// da home (robustez de entidade/E-E-A-T quando o Google/IA lê a página isolada).
function jsonld(n) {
  const encomendas = n.encomendasNatal || n.encomendasReveillon;
  const festa = n.encomendasReveillon ? 'Réveillon' : 'Natal';
  const website = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE}/#website`,
    url: `${SITE}/`,
    name: 'Paladares da Mantiqueira',
    alternateName: 'Chef Rafael Jacob',
    inLanguage: 'pt-BR',
    publisher: { '@id': `${SITE}/#business` },
  };
  const provider = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    '@id': `${SITE}/#business`,
    name: 'Paladares da Mantiqueira',
    alternateName: 'Chef Rafael Jacob - Chef Particular',
    url: `${SITE}/`,
    image: `${SITE}/portfolio/origens-da-serra/origens-da-serra-tabua-queijos.webp`,
    telephone: TEL,
    areaServed: [
      'Campos do Jordão',
      'Santo Antônio do Pinhal',
      'São Bento do Sapucaí',
      'Serra da Mantiqueira',
      'São José dos Campos',
      'Monte Verde',
      'Gonçalves',
    ].map((name) => ({ '@type': 'Place', name })),
    founder: { '@id': `${SITE}/#rafael-jacob` },
    sameAs: [IG_MARCA, GBP_URL],
  };
  const person = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    '@id': `${SITE}/#rafael-jacob`,
    name: 'Rafael Jacob',
    jobTitle: 'Chef Particular',
    url: `${SITE}/`,
    image: `${SITE}/chef-rafael.webp`,
    worksFor: { '@id': `${SITE}/#business` },
    alumniOf: { '@type': 'EducationalOrganization', name: 'Senac Campos do Jordão' },
    sameAs: [IG_CHEF],
  };
  const service = {
    '@context': 'https://schema.org',
    '@type': 'Service',
    serviceType: n.serviceType ?? 'Chef particular / Personal chef',
    name: n.serviceName,
    description: stripTags(n.description),
    provider: { '@id': `${SITE}/#business` },
    areaServed: encomendas
      ? { '@type': 'City', name: 'Campos do Jordão' }
      : { '@type': n.areaServedType, name: n.areaServedName },
    url: `${SITE}/${n.slug}/`,
    ...(encomendas
      ? {
          hasOfferCatalog: {
            '@type': 'OfferCatalog',
            name: `Ceias de ${festa} por encomenda`,
            itemListElement: ['Clássica', 'Celebração', 'Reserva da Mantiqueira'].map((menu) => ({
              '@type': 'Offer',
              availability: n.esgotada ? 'https://schema.org/SoldOut' : 'https://schema.org/LimitedAvailability',
              itemOffered: { '@type': 'Service', name: `Ceia de ${festa} ${menu}` },
            })),
          },
        }
      : {}),
  };
  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Início', item: `${SITE}/` },
      { '@type': 'ListItem', position: 2, name: n.breadcrumb, item: `${SITE}/${n.slug}/` },
    ],
  };
  const faq = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqDaLanding(n).map((f) => ({
      '@type': 'Question',
      name: jl(f.pergunta),
      acceptedAnswer: { '@type': 'Answer', text: jl(f.resposta) },
    })),
  };
  // Ceias só emitem FAQPage quando têm perguntas próprias visíveis (nunca FAQ só em schema).
  const faqVisivel = faqDaLanding(n).length > 0;
  return [website, provider, person, service, breadcrumb, ...(faqVisivel ? [faq] : [])]
    .map((d) => `<script type="application/ld+json">\n${JSON.stringify(d, null, 2).replace(/</g, '\\u003c')}\n</script>`)
    .join('\n    ');
}

/* --------------------------------------------------------------------- CSS */
// Espelha o design system da home (src/index.css + App.tsx): mesmos tokens,
// fontes, header glass, hero escuro, pill-images, cards com hover, FAQ e rodapé.
// As CORES vêm de src/data/tokens.json (fonte única, compartilhada com o
// @theme do index.css — mudou lá, mude no JSON).
const T = load('tokens.json');
const CSS = `
  @font-face{font-family:'Inter';font-style:normal;font-weight:100 900;font-display:swap;src:url('/fonts/inter-400.woff2') format('woff2')}
  @font-face{font-family:'Playfair Display';font-style:normal;font-weight:400 900;font-display:swap;src:url('/fonts/playfair-display-700.woff2') format('woff2')}
  @font-face{font-family:'Playfair Display';font-style:italic;font-weight:400;font-display:swap;src:url('/fonts/playfair-display-400-italic.woff2') format('woff2')}
  :root{--cream:${T.cream};--charcoal:${T.charcoal};--terracotta:${T.terracotta};--terracotta-light:${T.terracottaLight};--moss:${T.moss};--line:${T.line}}
  *{box-sizing:border-box;margin:0;padding:0}
  html{scroll-behavior:smooth;scroll-padding-top:80px}
  body{font-family:'Inter',system-ui,sans-serif;color:var(--charcoal);background:var(--cream);line-height:1.65;-webkit-font-smoothing:antialiased}
  :focus-visible{outline:3px solid var(--terracotta);outline-offset:4px}
  #conteudo{scroll-margin-top:80px}
  .skip-link{position:fixed;z-index:100;top:10px;left:12px;padding:12px 18px;background:#fff;color:var(--charcoal);border:2px solid var(--terracotta);border-radius:8px;font-weight:700;text-decoration:none;transform:translateY(-160%)}
  .skip-link:focus{transform:translateY(0)}
  .serif{font-family:'Playfair Display',Georgia,serif}
  a{color:inherit}
  img{display:block;max-width:100%}
  .ico{fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
  .inner{max-width:1200px;margin:0 auto;padding:0 24px}
  .wrap{max-width:960px;margin:0 auto;padding:0 24px}

  /* HEADER (glass, igual à home) */
  header{position:fixed;top:0;left:0;right:0;z-index:50;height:80px;background:rgba(253,251,247,.8);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border-bottom:1px solid var(--line)}
  header .inner{display:flex;align-items:center;justify-content:space-between;height:80px}
  .brand{display:flex;align-items:center;gap:12px;text-decoration:none}
  .brand img{height:42px;width:auto}
  .brand-txt{display:flex;flex-direction:column;line-height:1}
  .brand-txt b{font-family:'Playfair Display',serif;font-size:20px;color:var(--moss);font-weight:700;letter-spacing:-.5px}
  .brand-txt small{font-size:9px;text-transform:uppercase;letter-spacing:.3em;opacity:.72;font-weight:600;margin-top:5px}
  .nav{display:none;gap:36px}
  .nav a{font-size:10px;text-transform:uppercase;letter-spacing:.2em;font-weight:600;text-decoration:none;transition:color .2s}
  .nav a:hover{color:var(--terracotta)}
  .actions{display:flex;align-items:center;gap:12px}
  .icon-btn{display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;border:1px solid var(--line);border-radius:999px;color:var(--charcoal);text-decoration:none;transition:.25s}
  .icon-btn:hover{background:var(--charcoal);color:#fff;border-color:var(--charcoal)}
  .icon-btn.tel{display:none}
  .btn{display:inline-flex;align-items:center;gap:10px;background:var(--terracotta);color:#fff;text-decoration:none;font-weight:600;font-size:13px;letter-spacing:.08em;text-transform:uppercase;padding:16px 32px;border-radius:999px;transition:.3s;border:1px solid var(--terracotta)}
  .btn:hover{background:#fff;color:var(--charcoal);border-color:#fff;transform:translateY(-2px)}
  .btn .ico{transition:transform .3s}
  .btn:hover .ico{transform:translateX(3px)}
  .btn.sm{padding:11px 22px;font-size:11px}
  .btn.dark{background:var(--charcoal);border-color:var(--charcoal);color:#fff}
  .btn.dark:hover{background:var(--terracotta);border-color:var(--terracotta);color:#fff}
  .btn.ghost-light{background:transparent;color:var(--cream);border:1px solid rgba(253,251,247,.3)}
  .btn.ghost-light:hover{background:rgba(253,251,247,.1);color:var(--cream);transform:none}

  /* HERO (escuro e imersivo, igual à home) */
  .hero{position:relative;background:var(--charcoal);color:var(--cream);overflow:hidden;padding:160px 0 96px}
  .hero-bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center;opacity:.22}
  .hero:after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,var(--charcoal) 10%,rgba(45,45,45,.5) 60%,transparent)}
  .hero-inner{position:relative;z-index:2;max-width:1200px;margin:0 auto;padding:0 24px}
  .crumb{font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:rgba(253,251,247,.76);margin-bottom:28px}
  .crumb a{text-decoration:none;color:rgba(253,251,247,.85)}
  .crumb span{margin:0 8px;opacity:.85}
  .eyebrow{display:flex;align-items:center;gap:16px;margin-bottom:26px}
  .eyebrow .rule{width:48px;height:1px;background:var(--terracotta)}
  .eyebrow span:last-child{font-size:11px;text-transform:uppercase;letter-spacing:.35em;font-weight:600;color:var(--terracotta-light)}
  .hero h1{font-family:'Playfair Display',serif;font-size:clamp(2.3rem,6vw,4.2rem);line-height:1.08;font-weight:700;color:var(--cream);max-width:18ch;margin-bottom:26px}
  .hero .lead{font-size:clamp(1.1rem,2.2vw,1.4rem);font-weight:300;color:rgba(253,251,247,.84);max-width:52ch;margin-bottom:40px}
  .cta-row{display:flex;flex-wrap:wrap;gap:14px}
  .cta-row .btn{width:100%;justify-content:center}
  @media(min-width:640px){.cta-row .btn{width:auto}}
  .cta-note{margin-top:16px;font-size:12px;letter-spacing:.04em;color:rgba(253,251,247,.82)}

  /* Header compacto em telas pequenas: o emblema segura a marca sozinho
     (nome + tagline colidiam com o botão Solicitar) */
  @media(max-width:639px){
    .brand-txt{display:none}
    .brand img{height:34px}
    .btn.sm{padding:12px 16px;font-size:10px}
    header .inner{padding:0 16px}
  }

  /* SEÇÕES claras */
  section.block{padding:72px 0;border-top:1px solid var(--line);background:#fff}
  section.block.cream{background:var(--cream)}
  .eyebrow-dark{font-size:11px;text-transform:uppercase;letter-spacing:.35em;font-weight:600;color:var(--moss);margin-bottom:14px;display:block}
  h2{font-family:'Playfair Display',serif;font-size:clamp(1.7rem,4vw,2.6rem);line-height:1.15;margin-bottom:22px;font-weight:700}
  p.body{font-size:1.08rem;color:rgba(45,45,45,.8);margin-bottom:18px}
  p.body:last-child{margin-bottom:0}

  /* split texto + imagem (pill) */
  .split{display:grid;gap:40px;align-items:center}
  @media(min-width:768px){.split{grid-template-columns:1.15fr .85fr}}
  .pill{height:440px;border-radius:9999px;overflow:hidden;box-shadow:0 0 0 8px var(--cream),0 30px 60px rgba(0,0,0,.14)}
  .pill img{width:100%;height:100%;object-fit:cover;transition:.7s}
  @media(hover:hover){.pill img{filter:grayscale(35%)}.pill:hover img{filter:grayscale(0);transform:scale(1.04)}}

  /* lista de ocasiões */
  ul.list{list-style:none;display:grid;gap:14px;margin-top:8px}
  @media(min-width:680px){ul.list{grid-template-columns:1fr 1fr}}
  ul.list li{padding-left:28px;position:relative;color:rgba(45,45,45,.85);font-size:1.05rem}
  ul.list li:before{content:"";position:absolute;left:0;top:10px;width:9px;height:9px;border-radius:999px;background:var(--terracotta)}

  /* passos */
  .steps{display:grid;gap:20px;list-style:none;margin:0;padding:0}
  @media(min-width:768px){.steps{grid-template-columns:repeat(3,1fr)}}
  .step{border:1px solid var(--line);border-radius:16px;padding:32px;background:#fff;transition:transform .4s,box-shadow .4s}
  .step:hover{transform:translateY(-6px);box-shadow:0 24px 48px rgba(0,0,0,.08)}
  .step .num{font-family:'Playfair Display',serif;font-size:13px;font-weight:700;color:var(--terracotta);letter-spacing:.1em;display:block;margin-bottom:14px}
  .step b{display:block;font-family:'Playfair Display',serif;font-size:1.3rem;font-weight:700;margin-bottom:10px}
  .step p{font-size:.97rem;color:rgba(45,45,45,.78);font-weight:300}

  /* seção do chef (escura) */
  .chef{background:var(--charcoal);color:var(--cream);border-top:1px solid var(--line)}
  .chef .split{padding:80px 0}
  .chef .photo{aspect-ratio:4/5;border-radius:80px 0 80px 0;overflow:hidden;border:1px solid rgba(253,251,247,.1)}
  .chef .photo img{width:100%;height:100%;object-fit:cover}
  .chef h2{color:var(--cream)}
  .chef .eyebrow-dark{color:var(--terracotta-light)}
  .chef p{color:rgba(253,251,247,.84);font-weight:300;font-size:1.08rem;margin-bottom:18px}
  .chef .quote{border-left:2px solid var(--terracotta);padding-left:22px;font-style:italic;color:rgba(253,251,247,.92)}

  /* avaliações reais: selo do Perfil Google + trechos autorizados */
  .depo-selo{font-size:1.05rem;color:var(--charcoal)!important;font-weight:400!important}
  .depo-selo span{color:var(--terracotta)}
  .depo-selo small{display:block;font-size:.78rem;color:rgba(45,45,45,.72);margin-top:4px}
  .depo-list{list-style:none;padding:0;margin:0 0 28px;display:grid;gap:18px;text-align:left}
  .depo-list li{background:#fff;border:1px solid var(--line);border-radius:18px;padding:22px 24px}
  .depo-list blockquote{margin:0}
  .depo-list blockquote p{font-family:'Playfair Display',serif;font-size:1.1rem;font-style:italic;margin:0 0 10px;color:var(--charcoal)}
  .depo-autor{font-size:.82rem;margin:0!important;color:rgba(45,45,45,.78)}
  .depo-nota{font-size:.78rem!important}
  .depo-acoes{display:flex;flex-direction:column;align-items:center;gap:14px}
  .depo-link{font-size:.9rem;color:var(--charcoal);text-underline-offset:4px;min-height:44px;display:inline-flex;align-items:center}
  /* convite para avaliação — sem nota ou depoimento ilustrativo */
  .review-cta{text-align:center;max-width:760px;margin:0 auto}
  .review-cta p{color:rgba(45,45,45,.82);font-weight:300;margin:0 auto 28px;max-width:54ch}

  /* FAQ (details/summary, sem JS) */
  .faq{display:grid;gap:14px;max-width:780px;margin:0 auto}
  details{border:1px solid var(--line);border-radius:16px;background:#fff;overflow:hidden}
  summary{cursor:pointer;list-style:none;padding:22px 28px;font-family:'Playfair Display',serif;font-size:1.1rem;font-weight:700;display:flex;justify-content:space-between;align-items:center;gap:16px}
  summary::-webkit-details-marker{display:none}
  .faq-indicator{display:inline-grid;place-items:center;flex:none;color:var(--terracotta);font-size:1.5rem;font-weight:400;line-height:1}
  .faq-indicator-closed,.faq-indicator-open{grid-area:1/1}
  .faq-indicator-open{display:none}
  details[open] .faq-indicator-closed{display:none}
  details[open] .faq-indicator-open{display:inline}
  details .ans{padding:0 28px 24px;color:rgba(45,45,45,.82);font-size:.98rem;font-style:italic;line-height:1.7}

  /* faixa CTA */
  .cta-band{text-align:center;background:var(--charcoal);color:var(--cream);border-radius:24px;padding:64px 28px;margin:8px 16px;max-width:1100px}
  @media(min-width:1148px){.cta-band{margin:8px auto}}
  .cta-band h2{color:var(--cream)}
  .cta-band p{opacity:.72;font-weight:300;margin:0 auto 30px;max-width:46ch;font-style:italic}

  /* veja também */
  .others{display:flex;flex-wrap:wrap;gap:12px;margin-top:8px}
  .others a{text-decoration:none;border:1px solid var(--line);border-radius:999px;padding:11px 20px;font-size:14px;transition:.2s}
  .others a:hover{border-color:var(--terracotta);color:var(--terracotta)}

  /* rodapé rico (3 colunas + borda terracotta, igual à home) */
  footer{background:#fff;border-top:1px solid var(--line);border-bottom:8px solid var(--terracotta);padding:72px 0 40px}
  .fgrid{display:grid;gap:48px;margin-bottom:56px}
  @media(min-width:680px){.fgrid{grid-template-columns:1fr 1fr}}
  @media(min-width:980px){.fgrid{grid-template-columns:1.4fr 1fr 1fr 1fr}}
  .fcol h3{font-size:10px;text-transform:uppercase;letter-spacing:.3em;font-weight:700;color:var(--moss);opacity:.82;margin-bottom:24px}
  .fbrand b{font-family:'Playfair Display',serif;font-size:22px;color:var(--moss);font-weight:700;display:block;margin-bottom:18px}
  .fbrand p{font-size:13px;color:rgba(45,45,45,.76);line-height:1.7;max-width:34ch}
  .flist{list-style:none;display:grid;gap:14px}
  .flist a,.flist span{display:flex;gap:8px;align-items:flex-start;font-size:13px;color:rgba(45,45,45,.8);text-decoration:none;transition:color .2s}
  .flist a:hover{color:var(--terracotta)}
  .flist .ico{color:var(--terracotta);flex-shrink:0;margin-top:2px}
  .fsoc{display:flex;gap:14px;margin-bottom:18px}
  .fbar{border-top:1px solid var(--line);padding-top:28px;display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px;font-size:10px;text-transform:uppercase;letter-spacing:.18em;font-weight:700;opacity:.68}
  .fbar a{text-decoration:none}

  @media(min-width:1024px){.nav{display:flex}.icon-btn.tel{display:inline-flex}}
  @media(prefers-reduced-motion:reduce){
    html{scroll-behavior:auto}
    *,*:before,*:after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;scroll-behavior:auto!important}
    .pill img,.btn,.btn .ico,.step,.others a,.icon-btn{transform:none!important}
  }
`;

/* -------------------------------------------------------------- template HTML */
function head(n, { title, description, url, canonical }) {
  return `    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(stripTags(description))}" />
    ${canonical ? `<link rel="canonical" href="${canonical}" />` : ''}
    <link rel="icon" href="/favicon.ico" sizes="any" />
    <link rel="icon" type="image/png" sizes="192x192" href="/favicon-192.png?v=2" />
    <link rel="icon" type="image/png" sizes="96x96" href="/favicon-96.png?v=2" />
    <link rel="icon" type="image/png" href="/favicon.png?v=2" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png?v=2" />
    <meta property="og:type" content="website" />
    <meta property="og:locale" content="pt_BR" />
    <meta property="og:site_name" content="Paladares da Mantiqueira" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(stripTags(description))}" />
    <meta property="og:url" content="${url}" />
    <meta property="og:image" content="${SITE}/social/paladares-mantiqueira.jpg" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:type" content="image/jpeg" />
    <meta property="og:image:alt" content="Paladares da Mantiqueira, Chef Rafael Jacob. Tábua de queijos de Origens da Serra." />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${esc(title)}" />
    <meta name="twitter:description" content="${esc(stripTags(description))}" />
    <meta name="twitter:image" content="${SITE}/social/paladares-mantiqueira.jpg" />
    <meta name="twitter:image:alt" content="Paladares da Mantiqueira, Chef Rafael Jacob. Tábua de queijos de Origens da Serra." />
    <link rel="preload" as="font" type="font/woff2" href="/fonts/playfair-display-700.woff2" crossorigin />
    <link rel="preload" as="font" type="font/woff2" href="/fonts/inter-400.woff2" crossorigin />
    <link rel="preload" as="image" href="/hero-poster.webp" imagesrcset="/hero-poster-720.webp 720w, /hero-poster.webp 1440w" imagesizes="100vw" fetchpriority="high" />
    <script>(()=>{const l=window.location;if(['localhost','127.0.0.1','::1'].includes(l.hostname))return;window.dataLayer=window.dataLayer||[];window.gtag=function(){window.dataLayer.push(arguments)};const s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id=${GA_ID}';document.head.append(s);window.gtag('js',new Date());window.gtag('config','${GA_ID}',{page_location:l.origin+l.pathname});})();</script>
    <style>${CSS}</style>`;
}

function headerHtml(n) {
  return `    <header>
      <div class="inner">
        <a class="brand" href="/" aria-label="Paladares da Mantiqueira — Concierge Gastronômico">
          <img src="/logo-emblema.png" alt="" width="320" height="98" />
          <span class="brand-txt"><b>Paladares da Mantiqueira</b> <small>Concierge Gastronômico</small></span>
        </a>
        <nav class="nav" aria-label="Navegação principal">
          <a href="${esc(navegacaoLink(n, 'conceito'))}">Conceito</a>
          <a href="${esc(navegacaoLink(n, 'experiencias'))}">Experiências</a>
          <a href="${esc(navegacaoLink(n, 'como-funciona'))}">Como funciona</a>
          <a href="${esc(navegacaoLink(n, 'chef'))}">O Chef</a>
        </nav>
        <div class="actions">
          <a class="icon-btn tel" href="tel:${TEL}" title="Ligar agora" aria-label="Ligar agora">${ICO.phone}</a>
          <a class="btn sm dark" href="${esc(pedidoLink(n, 'header'))}" ${trackFormulario(n, 'header')}>${ICO.message} Solicitar</a>
        </div>
      </div>
    </header>`;
}

function footerHtml(n = { slug: '404', h1: 'Página não encontrada' }) {
  const linkCidade = (c) =>
    `<li><a href="/${c.slug}/">${ICO.pin}<span>Chef particular em ${esc(c.chip)}</span></a></li>`;
  const linkOcasiao = (o) => `<li><a href="/${o.slug}/">${ICO.pin}<span>${esc(o.chip)}</span></a></li>`;
  return `    <footer>
      <div class="inner">
        <div class="fgrid">
          <div class="fcol fbrand">
            <b>Paladares da Mantiqueira</b>
            <p>Concierge Gastronômico e Personal Chef na Serra da Mantiqueira. Experiências de mesa para os seus momentos de celebração — em Campos do Jordão, Santo Antônio do Pinhal, São Bento do Sapucaí e toda a serra até São José dos Campos.</p>
            <p><a href="${esc(n.slug === '404' ? '/cardapios/' : `/cardapios/?${new URLSearchParams({ pagina: n.slug })}`)}">Ver cardápios</a></p>
          </div>
          <div class="fcol">
            <h3>Área de Atendimento</h3>
            <ul class="flist">
              ${cidades.map(linkCidade).join('\n              ')}
              <li><span>${ICO.pin}<span>Vale do Paraíba até São José dos Campos</span></span></li>
            </ul>
          </div>
          <div class="fcol">
            <h3>Ocasiões</h3>
            <ul class="flist">
              ${[...sazonais, ...nichos].map(linkOcasiao).join('\n              ')}
            </ul>
          </div>
          <div class="fcol">
            <h3>Conecte-se</h3>
            <div class="fsoc">
              <a class="icon-btn" href="${IG_MARCA}" target="_blank" rel="noopener" aria-label="Instagram">${ICO.instagram}</a>
              <a class="icon-btn" href="${esc(pedidoLink(n, 'footer'))}" aria-label="Iniciar pedido" ${trackFormulario(n, 'footer')}>${ICO.message}</a>
            </div>
            <p style="font-size:10px;text-transform:uppercase;letter-spacing:.15em;font-weight:700;color:rgba(45,45,45,.72)"><a href="tel:${TEL}">+55 12 99771-0040</a> · @paladaresdamantiqueira</p>
          </div>
        </div>
        <div class="fbar">
          <span>© 2026 Rafael Jacob · Chef Particular na Serra da Mantiqueira</span>
          <a href="/privacidade/">Política de privacidade</a>
          <a href="${IG_ATELIE}" target="_blank" rel="noopener">Doces pela Fernanda Marton Ateliê</a>
        </div>
      </div>
    </footer>`;
}

function encomendasPage(n) {
  const url = `${SITE}/${n.slug}/`;
  const reveillon = Boolean(n.encomendasReveillon);
  const hero = reveillon ? '/reveillon/assets/reveillon-editorial-1200.webp' : '/natal/assets/natal-editorial-1200.webp';
  const imageAlt = reveillon ? 'Ilustração da ceia de Réveillon da Paladares da Mantiqueira.' : 'Ceia de Natal da Paladares da Mantiqueira.';
  const metadata = head(n, { title: n.title, description: n.description, url, canonical: url })
    .replace(/<style>[\s\S]*?<\/style>/, '<link rel="stylesheet" href="/natal/style.css" />')
    .replaceAll(`${SITE}/social/paladares-mantiqueira.jpg`, `${SITE}${hero}`)
    .replace('property="og:image:height" content="630"', `property="og:image:height" content="${reveillon ? 900 : 675}"`)
    .replace('property="og:image:type" content="image/jpeg"', 'property="og:image:type" content="image/webp"')
    .replace('Paladares da Mantiqueira, Chef Rafael Jacob. Tábua de queijos de Origens da Serra.', imageAlt)
    .replace(/<link rel="preload" as="(?:image|font)"[^>]*>/g, '');
  const content = fs.readFileSync(path.join(root, `src/content/${reveillon ? 'reveillon' : 'natal'}.html`), 'utf8');
  const duvidas = faqCeia(n);
  // O formulário de pedido fecha o <main>; as dúvidas entram antes do rodapé.
  const comPedido = n.esgotada ? content : content.replace('</main>', `${pedidoCeia(n, content, reveillon)}</main>`);
  if (!n.esgotada && comPedido === content) throw new Error(`[gen-landings] </main> não encontrado em ${n.slug}`);
  const corpo = duvidas ? comPedido.replace('<footer>', `${duvidas}<footer>`) : comPedido;
  if (duvidas && corpo === content) throw new Error(`[gen-landings] rodapé não encontrado em ${n.slug}`);
  return `<!doctype html><html lang="pt-BR"><head>${metadata}${jsonld(n)}</head><body>${corpo}${n.esgotada ? '' : trackCeiaWhatsApp(n)}</body></html>`;
}

// Formulário "Monte seu pedido" das ceias. Principais e sobremesas saem do próprio
// cardápio da página (uma fonte só); o script monta a mensagem completa do WhatsApp.
const listaDe = (html) => [...html.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => m[1].replace(/<[^>]+>/g, '').trim());
function pedidoCeia(n, content, reveillon) {
  const menus = ['classica', 'celebracao', 'reserva'].map((id) => {
    const art = content.match(new RegExp(`<article class="menu" id="${id}">([\\s\\S]*?)</article>`))?.[1];
    if (!art) throw new Error(`[gen-landings] cardápio ${id} não encontrado em ${n.slug}`);
    const nome = art.match(/<span class="menu-name">([^<]+)<\/span>/)?.[1];
    const ul = art.match(/Escolha dois principais<\/h3><ul>([\s\S]*?)<\/ul>/)?.[1];
    return { id, nome, principais: ul ? listaDe(ul) : [] };
  });
  const docesUl = content.match(/<section class="desserts" id="doces">[\s\S]*?<ul>([\s\S]*?)<\/ul>/)?.[1];
  const entrega = content.match(/Entrega gratuita em Campos do Jordão em <strong>([^<]+)<\/strong>/)?.[1];
  if (!docesUl || !entrega) throw new Error(`[gen-landings] sobremesas ou entrega não encontradas em ${n.slug}`);
  const doces = listaDe(docesUl);
  // Regra exibida na página: Clássica escolhe 1 entre as três primeiras; Celebração 1; Reserva 2.
  const regras = { classica: { doces: 1, opcoes: 3 }, celebracao: { doces: 1, opcoes: doces.length }, reserva: { doces: 2, opcoes: doces.length } };
  const festa = reveillon ? 'Réveillon 2026–2027' : 'Natal 2026';
  const pagina = reveillon ? 'Réveillon' : 'Natal';
  const check = (name, valor, i) =>
    `<label class="opcao"><input type="checkbox" name="${name}" value="${esc(valor)}" data-i="${i}"><span>${esc(valor)}</span></label>`;
  const ceias = menus
    .map((m) => `<label class="opcao"><input type="radio" name="ceia" value="${m.id}" data-nome="${esc(m.nome)}" required><span>${esc(m.nome)}</span></label>`)
    .join('');
  const principais = menus
    .filter((m) => m.principais.length)
    .map((m) => `<fieldset class="campo escolhas" data-para="${m.id}" hidden><legend>Escolha 2 principais <span class="regra">(${esc(m.nome)})</span></legend>${m.principais.map((p, i) => check(`principal-${m.id}`, p, i)).join('')}<p class="erro" hidden></p></fieldset>`)
    .join('');
  return `<section class="pedido" id="pedido" aria-labelledby="pedido-titulo"><div><h2 id="pedido-titulo">Monte seu pedido</h2><p>Preencha em um minuto. Ao enviar, o WhatsApp abre com a mensagem pronta para o Rafael — você ainda pode revisar antes de mandar.</p><p class="small">Nada é enviado ou guardado pelo site: a mensagem só sai quando você tocar em enviar no WhatsApp.</p></div>
<form class="pedido-form" novalidate data-festa="${esc(festa)}" data-pagina-nome="${esc(pagina)}" data-entrega="${esc(entrega)}" data-slug="${esc(n.slug)}" data-regras='${JSON.stringify(regras)}'>
<fieldset class="campo"><legend>Qual ceia?</legend><div class="opcoes-linha">${ceias}<label class="opcao"><input type="radio" name="ceia" value="indeciso" data-nome="Ainda estou decidindo"><span>Ainda estou decidindo</span></label></div><p class="erro" hidden></p></fieldset>
<div class="campo-grupo"><div class="campo"><label for="pedido-adultos">Adultos</label><input id="pedido-adultos" name="adultos" type="number" inputmode="numeric" min="1" max="200" required><p class="erro" hidden></p></div><div class="campo"><label for="pedido-criancas">Crianças <span class="opcional">(opcional)</span></label><input id="pedido-criancas" name="criancas" type="number" inputmode="numeric" min="0" max="100"></div></div>
<div class="campo-grupo"><div class="campo"><label for="pedido-cidade">Cidade da entrega</label><input id="pedido-cidade" name="cidade" type="text" list="pedido-cidades" autocomplete="address-level2" required><datalist id="pedido-cidades"><option value="Campos do Jordão"><option value="Santo Antônio do Pinhal"><option value="São Bento do Sapucaí"><option value="São José dos Campos"></datalist><p class="erro" hidden></p></div><div class="campo"><label for="pedido-bairro">Bairro ou condomínio <span class="opcional">(opcional)</span></label><input id="pedido-bairro" name="bairro" type="text" autocomplete="address-level3"></div></div>
${principais}
<fieldset class="campo escolhas" data-doces hidden><legend>Sobremesa <span class="regra"></span></legend>${doces.map((d, i) => check('sobremesa', d, i)).join('')}<p class="erro" hidden></p></fieldset>
<div class="campo"><label for="pedido-obs">Restrições, alergias ou observações <span class="opcional">(opcional)</span></label><textarea id="pedido-obs" name="obs" rows="3"></textarea></div>
<div class="campo"><label for="pedido-nome">Seu nome</label><input id="pedido-nome" name="nome" type="text" autocomplete="name" required><p class="erro" hidden></p></div>
<div class="previa" aria-live="polite"><p class="previa-titulo">Sua mensagem</p><pre class="previa-texto"></pre></div>
<p class="erro-geral" role="alert" hidden></p>
<button class="button" type="submit">Enviar pedido pelo WhatsApp</button>
</form></section><script src="/natal/pedido-ceia.js" defer></script>`;
}

// Mesma fonte do FAQPage: o texto visível e o schema não podem divergir.
function faqCeia(n) {
  const itens = faqDaLanding(n);
  if (!itens.length) return '';
  return `<section class="faq-ceia" id="duvidas" aria-labelledby="duvidas-titulo"><h2 id="duvidas-titulo">Dúvidas comuns</h2><div>${itens
    .map(
      (f) =>
        `<details><summary>${esc(f.pergunta)}<span class="faq-indicator" aria-hidden="true">+</span></summary><p>${esc(f.resposta)}</p></details>`,
    )
    .join('')}</div></section>`;
}

// Conversão das ceias: o clique que abre o WhatsApp vira `solicitar_orcamento`,
// o mesmo evento-chave da home e das landings. Só categorias fixas (menu e página);
// o texto da mensagem não é enviado ao GA4.
function trackCeiaWhatsApp(n) {
  return `<script>document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[href^="https://wa.me/"]');if(!a||typeof window.gtag!=='function')return;const m=a.closest('article.menu');try{window.gtag('event','solicitar_orcamento',{origem:'landing_ceia',experiencia:m&&['classica','celebracao','reserva'].includes(m.id)?m.id:'(nao_informada)',pagina:'${n.slug}'})}catch{}});</script>`;
}

function page(n) {
  if (n.encomendasNatal || n.encomendasReveillon) return encomendasPage(n);
  const url = `${SITE}/${n.slug}/`;
  const grupoAtual = cidades.includes(n) ? cidades : sazonais.includes(n) ? sazonais : nichos;
  const complementares = cidades.includes(n) ? nichos : cidades;
  const outras = [
    ...grupoAtual.filter((o) => o.slug !== n.slug),
    ...complementares.filter((o) => o.slug !== n.slug),
  ].slice(0, 5);
  return `<!doctype html>
<html lang="pt-BR">
  <head>
${head(n, { title: n.title, description: n.description, url, canonical: url })}
    ${jsonld(n)}
  </head>
  <body>
    <a class="skip-link" href="#conteudo">Pular para o conteúdo</a>
${headerHtml(n)}

    <main id="conteudo" tabindex="-1">
    <section class="hero">
      <img class="hero-bg" src="/hero-poster.webp" srcset="/hero-poster-720.webp 720w, /hero-poster.webp 1440w" sizes="100vw" alt="" aria-hidden="true" />
      <div class="hero-inner">
        <p class="crumb"><a href="/">Início</a><span>/</span>${esc(n.breadcrumb)}</p>
        <div class="eyebrow"><span class="rule"></span><span>${EYEBROW}</span></div>
        <h1>${esc(n.h1)}</h1>
        <p class="lead">${n.lead}</p>
        <div class="cta-row">
          <a class="btn" href="${esc(pedidoLink(n, 'hero'))}" ${trackFormulario(n, 'hero')}>Solicitar minha experiência ${ICO.arrow}</a>
          <a class="btn ghost-light" href="${esc(navegacaoLink(n, 'experiencias'))}">Ver as experiências</a>
        </div>
        <p class="cta-note">Orçamento sem compromisso · resposta no WhatsApp no mesmo dia</p>
      </div>
    </section>

      <section class="block">
        <div class="wrap split">
          <div>
            <span class="eyebrow-dark">A experiência</span>
            <h2>${esc(n.experienciaTitulo)}</h2>
            ${n.paragrafos.map((p) => `<p class="body">${p}</p>`).join('\n            ')}
          </div>
          <div class="pill"><img src="/portfolio/origens-da-serra.webp" srcset="/portfolio/origens-da-serra-400.webp 400w, /portfolio/origens-da-serra.webp 800w" sizes="(min-width:900px) 50vw, 100vw" alt="Mesa posta em uma experiência real do Paladares da Mantiqueira" loading="lazy" decoding="async" width="800" height="1067" /></div>
        </div>
      </section>

      ${n.provaReal ? `<section class="block cream">
        <div class="wrap split">
          <div>
            <h2>Uma experiência real da nossa cozinha</h2>
            <p class="body">Tábua de queijos, ravióli artesanal e cheesecake foram registrados durante uma realização de Origens da Serra. São exemplos do trabalho da Paladares para ajudar você a conhecer nossa cozinha antes de combinar a sua celebração.</p>
            <p class="body">A foto é de Origens da Serra: não é um registro de ceia de Natal ou Réveillon. O cardápio da sua data será combinado na proposta.</p>
            <a class="btn" href="/#portfolio-real">Conhecer o registro completo</a>
          </div>
          <figure><div class="pill"><img src="/portfolio/origens-da-serra/origens-da-serra-cheesecake.webp" alt="Cheesecakes com morango em uma realização de Origens da Serra" loading="lazy" decoding="async" width="1086" height="1448" /></div><figcaption>Registro real de Origens da Serra — cheesecake com morango.</figcaption></figure>
        </div>
      </section>` : ''}

      <section class="block cream">
        <div class="wrap">
          <span class="eyebrow-dark">Ocasiões</span>
          <h2>${esc(n.listaTitulo)}</h2>
          <ul class="list">
            ${n.lista.map((o) => `<li>${esc(o)}</li>`).join('\n            ')}
          </ul>
        </div>
      </section>

      <section class="block">
        <div class="wrap">
          <span class="eyebrow-dark">O Processo</span>
          <h2>Simples como deve ser</h2>
          <ol class="steps">
            <li class="step"><span class="num" aria-hidden="true">01</span><b>Você faz o pedido</b><p>Escolhe a experiência (ou conta o que deseja) e informa a data, o horário e o número de convidados, se já souber. O WhatsApp abre com o pedido preparado para você revisar e enviar.</p></li>
            <li class="step"><span class="num" aria-hidden="true">02</span><b>Confirmamos a data</b><p>Monto o seu orçamento sob medida e reservo o dia com um sinal de 50%. A data passa a ser sua.</p></li>
            <li class="step"><span class="num" aria-hidden="true">03</span><b>A experiência acontece</b><p>Eu orquestro a cozinha de forma invisível. Você aproveita os abraços, a conversa e os sabores.</p></li>
          </ol>
        </div>
      </section>

      <section class="chef">
        <div class="wrap split">
          <div class="photo"><img src="/chef-rafael.webp" srcset="/chef-rafael-500.webp 500w, /chef-rafael.webp 1000w" sizes="(min-width:900px) 50vw, 100vw" alt="Chef Rafael Jacob na cozinha" loading="lazy" decoding="async" width="800" height="1000" /></div>
          <div>
            <span class="eyebrow-dark">O Anfitrião</span>
            <h2>A arte de receber bem</h2>
            <p>Sou <strong>Rafael Jacob</strong>, chef da Paladares da Mantiqueira. Estudei gastronomia no Senac Campos do Jordão em 2010 e trabalho na área desde então. Hoje preparo experiências à mesa em casas de campo e hospedagens da Serra da Mantiqueira. Nas experiências completas, cuido do cardápio, das compras, do preparo e do serviço. Minha esposa, Fernanda Marton, assina a confeitaria pelo Fernanda Marton Ateliê.</p>
            <p>É um projeto de família: nas experiências completas, a confeitaria artesanal é assinada pela <strong>Fernanda Marton Ateliê</strong>. Na modalidade Só o Serviço, a contratação é de mão de obra; ingredientes e estrutura ficam com o cliente.</p>
            <p class="quote">"Minha cozinha é sobre hospitalidade."</p>
          </div>
        </div>
      </section>

${depoimentosHtml(n)}

      <section class="block">
        <div class="wrap">
          <div style="text-align:center;margin-bottom:40px">
            <span class="eyebrow-dark">Perguntas Frequentes</span>
            <h2>Dúvidas comuns</h2>
          </div>
          <div class="faq">
            ${faqDaLanding(n).map(
              (f) =>
                `<details><summary>${esc(f.pergunta)}<span class="faq-indicator" aria-hidden="true"><span class="faq-indicator-closed">+</span><span class="faq-indicator-open">–</span></span></summary><div class="ans">${esc(f.resposta)}</div></details>`,
            ).join('\n            ')}
          </div>
        </div>
      </section>

      <section class="block cream">
        <div class="cta-band">
          <h2>${esc(n.ctaTitulo)}</h2>
          <p>Orçamento sob medida, sem compromisso. Você recebe os abraços — eu assumo o fogão.</p>
          <a class="btn" href="${esc(pedidoLink(n, 'band'))}" ${trackFormulario(n, 'band')}>${ICO.message} Começar meu pedido</a>
        </div>
      </section>

      <section class="block">
        <div class="wrap">
          <span class="eyebrow-dark">Veja também</span>
          <h2>Outras experiências e regiões</h2>
          <div class="others">
            ${outras.map((o) => `<a href="/${o.slug}/">${esc(o.serviceName)}</a>`).join('\n            ')}
            <a href="${esc(navegacaoLink(n, 'experiencias'))}">Ver todas as experiências</a>
          </div>
        </div>
      </section>
    </main>

${footerHtml(n)}

  </body>
</html>
`;
}

/* ------------------------------------------------------------------- página 404 */
function page404() {
  return `<!doctype html>
<html lang="pt-BR">
  <head>
${head(null, {
    title: 'Página não encontrada | Paladares da Mantiqueira',
    description: 'A página que você procura não existe. Conheça o chef particular na Serra da Mantiqueira.',
    url: `${SITE}/404`,
    canonical: null,
  })}
    <meta name="robots" content="noindex" />
  </head>
  <body>
    <a class="skip-link" href="#conteudo">Pular para o conteúdo</a>
${headerHtml({ slug: '404', h1: 'Página não encontrada' })}
    <main id="conteudo" tabindex="-1">
    <section class="hero">
      <img class="hero-bg" src="/hero-poster.webp" srcset="/hero-poster-720.webp 720w, /hero-poster.webp 1440w" sizes="100vw" alt="" aria-hidden="true" />
      <div class="hero-inner" style="text-align:center">
        <div class="eyebrow" style="justify-content:center"><span class="rule"></span><span>${EYEBROW}</span><span class="rule"></span></div>
        <h1 style="margin:0 auto 26px">Esta página saiu da mesa</h1>
        <p class="lead" style="margin:0 auto 40px">A página que você procura não existe ou foi movida. Mas a experiência continua à sua espera.</p>
        <div class="cta-row" style="justify-content:center">
          <a class="btn" href="/">Voltar ao início ${ICO.arrow}</a>
          <a class="btn ghost-light" href="/#experiencias">Ver as experiências</a>
        </div>
      </div>
    </section>
    </main>
${footerHtml()}
  </body>
</html>
`;
}


/* ------------------------------------------------------- política de privacidade */
function pagePrivacidade() {
  const url = `${SITE}/privacidade/`;
  const titulo = 'Política de privacidade | Paladares da Mantiqueira';
  const descricao = 'Como o Paladares da Mantiqueira trata os dados de quem pede um orçamento e de quem visita o site, por quanto tempo os guarda e como você exerce seus direitos.';
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: titulo,
    url,
    inLanguage: 'pt-BR',
    isPartOf: { '@type': 'WebSite', name: 'Paladares da Mantiqueira', url: `${SITE}/` },
  };
  return `<!doctype html>
<html lang="pt-BR">
  <head>
${head(null, { title: titulo, description: descricao, url, canonical: url })}
    <script type="application/ld+json">${JSON.stringify(ld)}</script>
  </head>
  <body>
    <a class="skip-link" href="#conteudo">Pular para o conteúdo</a>
${headerHtml({ slug: 'privacidade', h1: 'Política de privacidade' })}
    <main id="conteudo" tabindex="-1">
      <section class="block">
        <div class="wrap" style="max-width:760px">
          <span class="eyebrow-dark">Privacidade</span>
          <h1 style="font-size:clamp(30px,5vw,44px);margin:0 0 12px">Política de privacidade</h1>
          <p><em>Atualizada em 02/12/2026.</em></p>
          <p>Esta página explica, em linguagem simples, quais dados o <strong>Paladares da Mantiqueira</strong> (Rafael Jacob, chef particular em Campos do Jordão) usa, para quê, por quanto tempo e como você pode pedir acesso, correção ou exclusão.</p>

          <h2>1. Dados que tratamos</h2>
          <ul>
            <li><strong>Pedido de orçamento:</strong> o que você nos conta pelo WhatsApp, telefone ou formulário, como nome, telefone, data, cidade, número de pessoas e preferências do menu.</li>
            <li><strong>Restrições alimentares e de saúde:</strong> só se você informar, para que o evento seja seguro. É dado sensível e é usado apenas para esse evento.</li>
            <li><strong>Contrato, proposta e recibo</strong> do serviço contratado.</li>
            <li><strong>Navegação no site:</strong> informações agregadas de acesso (páginas visitadas, cidade aproximada, tipo de aparelho e botões clicados), coletadas pelo Google Analytics. Não registramos seu nome nem seu telefone nessa medição.</li>
            <li><strong>Erros técnicos do site:</strong> usamos uma ferramenta de monitoramento de erros configurada para não guardar o seu endereço IP.</li>
          </ul>

          <h2>2. Para que usamos</h2>
          <p>Para responder ao seu pedido, elaborar propostas, preparar e realizar o evento, emitir contrato e recibo e entender, de forma agregada, quais páginas funcionam para melhorar o site.</p>

          <h2>3. Base legal</h2>
          <p>Procedimentos preliminares e execução de contrato (seu pedido de orçamento e o serviço contratado); legítimo interesse (medição agregada de acessos, sem identificar você); e consentimento, para dados de saúde que você nos informar. Você pode retirar o consentimento quando quiser.</p>

          <h2>4. Compartilhamento</h2>
          <p>Não vendemos nem cedemos seus dados. Alguns fornecedores processam dados, inclusive fora do Brasil, para o site e as conversas funcionarem: Google (Analytics e Perfil da Empresa), Meta (WhatsApp e Instagram) e a hospedagem do site. Cada um tem as próprias regras de privacidade e garantias contratuais de proteção de dados.</p>

          <h2>5. Cookies e medição</h2>
          <p>O site usa o Google Analytics para contar acessos de forma agregada. Você pode bloquear cookies e rastreadores nas configurações do navegador ou usar o complemento de desativação do Google Analytics; o site continua funcionando.</p>

          <h2>6. Por quanto tempo guardamos</h2>
          <ul>
            <li>Dados do orçamento, proposta e contrato: até 24 meses após o evento, ou o prazo exigido por lei para documentos fiscais.</li>
            <li>Restrições alimentares: eliminadas ou anonimizadas cerca de 7 dias após o evento.</li>
            <li>Dados de medição do Google Analytics: 14 meses.</li>
          </ul>

          <h2>7. Seus direitos</h2>
          <p>Você pode pedir confirmação de que tratamos seus dados, acesso, correção, anonimização, portabilidade, informação sobre compartilhamento e exclusão, além de se opor ao tratamento baseado em legítimo interesse. Para isso, fale conosco pelo WhatsApp <a href="https://wa.me/5512997710040">+55 12 99771-0040</a>. Responderemos em até 15 dias.</p>

          <h2>8. Segurança</h2>
          <p>Mantemos os dados de clientes em acesso restrito e os de saúde separados da operação comercial. Nenhum sistema é totalmente imune a incidentes; se houver risco relevante para você, avisaremos.</p>

          <h2>9. Mudanças</h2>
          <p>Podemos atualizar esta política. A data no topo mostra a versão vigente.</p>
        </div>
      </section>
    </main>
${footerHtml({ slug: 'privacidade', h1: 'Política de privacidade' })}
  </body>
</html>
`;
}

/* ------------------------------------------------------------------ geração */
for (const n of landings) {
  const dir = path.join(dist, n.slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), page(n));
}

// 404 branded (o Cloudflare Pages serve dist/404.html automaticamente como página de erro)
fs.writeFileSync(path.join(dist, '404.html'), page404());

fs.mkdirSync(path.join(dist, 'privacidade'), { recursive: true });
fs.writeFileSync(path.join(dist, 'privacidade/index.html'), pagePrivacidade());

const catalogo = renderCatalogo(load('experiencias.json'), {
  css: CSS,
  contextos: landings.map((n) => Object.fromEntries(contextoLanding(n))),
});
fs.mkdirSync(path.join(dist, 'cardapios'), { recursive: true });
fs.writeFileSync(path.join(dist, 'cardapios/index.html'), catalogo.html);
fs.writeFileSync(path.join(dist, 'cardapios.md'), catalogo.markdown);

// --- regenera o sitemap (home + todas as landings) ---
const urls = [`${SITE}/`, ...landings.map((n) => `${SITE}/${n.slug}/`), `${SITE}/cardapios/`, `${SITE}/privacidade/`];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map((url) => `  <url>\n    <loc>${url}</loc>\n  </url>`)
  .join('\n')}
</urlset>
`;
fs.writeFileSync(path.join(dist, 'sitemap.xml'), sitemap);

// --- regenera o llms.txt (público em public/) acrescentando as URLs das landings,
//     para que IAs descubram as páginas específicas e citáveis por cidade/ocasião ---
const llmsPath = path.join(root, 'public/llms.txt');
let baseLlms;
try {
  baseLlms = fs.readFileSync(llmsPath, 'utf8').trimEnd();
} catch (error) {
  throw new Error(`[gen-landings] falha ao ler ${llmsPath}: ${error.message}`, { cause: error });
}
const linhasCidades = cidades.map((c) => `- ${c.chip}: ${SITE}/${c.slug}/`).join('\n');
const linhasOcasioes = [...sazonais, ...nichos].map((o) => `- ${o.chip}: ${SITE}/${o.slug}/`).join('\n');
const extraLlms = `\n\n## Cardápios completos\n- [Fichas e cardápios](https://paladaresdamantiqueira.com.br/cardapios/): opções de cada experiência e suas modalidades.\n- [Cardápios em texto](https://paladaresdamantiqueira.com.br/cardapios.md): o mesmo conteúdo público, derivado das fichas.\n\n## Páginas por cidade\n${linhasCidades}\n\n## Páginas por ocasião e nicho\n${linhasOcasioes}\n`;
fs.writeFileSync(path.join(dist, 'llms.txt'), `${baseLlms}${extraLlms}`);
// Compatibilidade com a grafia singular; mesma fonte, sem conteúdo divergente.
fs.writeFileSync(path.join(dist, 'llm.txt'), `${baseLlms}${extraLlms}`);

console.log(
  `[gen-landings] ${landings.length} landings (${cidades.length} cidades + ${sazonais.length} sazonais + ${nichos.length} nichos) + 404 + sitemap (${urls.length} URLs) + llms.txt.`,
);
