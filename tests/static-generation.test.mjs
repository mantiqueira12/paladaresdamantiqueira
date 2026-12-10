import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

const projectRoot = path.resolve(import.meta.dirname, '..');

function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'paladares-static-'));
  fs.mkdirSync(path.join(root, 'scripts'), { recursive: true });
  fs.mkdirSync(path.join(root, 'src', 'data'), { recursive: true });
  fs.cpSync(path.join(projectRoot, 'src/content'), path.join(root, 'src/content'), { recursive: true });
  fs.mkdirSync(path.join(root, 'public'), { recursive: true });
  fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
  fs.copyFileSync(path.join(projectRoot, 'scripts', 'gen-landings.mjs'), path.join(root, 'scripts', 'gen-landings.mjs'));
  fs.copyFileSync(path.join(projectRoot, 'scripts', 'catalogo-publico.mjs'), path.join(root, 'scripts', 'catalogo-publico.mjs'));
  for (const name of ['cidades.json', 'sazonais.json', 'nichos.json', 'faq.json', 'tokens.json', 'experiencias.json', 'depoimentos.json']) {
    fs.copyFileSync(path.join(projectRoot, 'src', 'data', name), path.join(root, 'src', 'data', name));
  }
  fs.copyFileSync(path.join(projectRoot, 'public', 'llms.txt'), path.join(root, 'public', 'llms.txt'));
  fs.writeFileSync(
    path.join(root, 'dist', 'index.html'),
    '<!doctype html><html><body><div id="root" data-prerendered="true"><main><h1>Home pronta</h1></main></div></body></html>',
  );
  return root;
}

function runGenerator(root) {
  return spawnSync(process.execPath, [path.join(root, 'scripts', 'gen-landings.mjs')], {
    cwd: root,
    encoding: 'utf8',
  });
}

function cleanup(root) {
  fs.rmSync(root, { recursive: true, force: true });
}

test('Natal apresenta somente encomendas, preserva datas e não publica preços', () => {
  const root = fixture();
  try {
    const result = runGenerator(root);
    assert.equal(result.status, 0, result.stderr);
    const html = fs.readFileSync(path.join(root, 'dist', 'jantar-de-natal-na-serra-da-mantiqueira', 'index.html'), 'utf8');
    for (const text of ['20/12/2026', '24/12/2026', '10h às 15h', 'Entrega gratuita em Campos do Jordão', 'Seleção de frios', 'embalagens descartáveis', 'prontos para aquecer', 'id="encomendar"']) assert.ok(html.includes(text), text);
    assert.doesNotMatch(html, /R\$|Pedra de frios|noindex|retirada/i);
    assert.doesNotMatch(html, /chef-em-casa|Prefere um chef|consulte também a experiência com chef|Chef particular\/Personal chef/);
    assert.doesNotMatch(html, /ceia completa|Sobremesas não incluídas|(?:4–6|6–8|8–10) pessoas/i);
    assert.ok(html.includes('saldo pago no dia da entrega.'));
    assert.ok(html.includes('mesa posta e serviço no local, consulte disponibilidade e valores.'));
    assert.equal((html.match(/Uma sobremesa incluída/g) ?? []).length, 2);
    assert.match(html, /Duas sobremesas incluídas/);
    assert.match(html, /torta de três chocolates com avelãs pode ser encomendada à parte/i);
    assert.match(html, /porções calculadas para o seu grupo/);
    assert.match(html, /pedidos fechados até 15\/12/);
    assert.doesNotMatch(html, /\b\d+\s*(?:kg|g)\s*·|·\s*\d+\s*(?:kg|g)\b/);
    const links = [...html.matchAll(/href="(https:\/\/wa.me\/5512997710040[^\"]*)"/g)].map(m => new URL(m[1].replaceAll('&amp;', '&')).searchParams.get('text'));
    assert.equal(links.length, 1);
    assert.ok(links[0].includes('Natal') && !links[0].includes('___'));
    assert.doesNotMatch(html, /creme de limão/i);
    assert.equal((html.match(/torta de limão-siciliano com merengue/gi) ?? []).length >= 2, true);
    for (const id of ['classica', 'celebracao', 'reserva']) {
      assert.ok(html.includes(`href="#pedido" data-ceia="${id}"`), id);
      assert.ok(html.includes(`name="ceia" value="${id}"`), id);
    }
    const form = html.match(/<form class="pedido-form"[^>]*>/)?.[0];
    assert.ok(form && form.includes('data-entrega="24/12, das 10h às 15h"') && form.includes('data-festa="Natal 2026"'));
    for (const campo of ['pedido-adultos', 'pedido-criancas', 'pedido-cidade', 'pedido-nome', 'pedido-obs']) assert.ok(html.includes(`id="${campo}"`), campo);
    assert.ok(html.includes('name="principal-celebracao" value="Salmão assado com crosta de ervas e molho de limão"'));
    assert.ok(html.includes('name="sobremesa" value="Torta de limão-siciliano com merengue"'));
    assert.ok(html.includes('<script src="/natal/pedido-ceia.js" defer></script>'));
    assert.ok(html.indexOf('id="pedido"') < html.indexOf('id="duvidas"'));
    assert.ok(!html.includes('A Paladares tem um cardápio fixo de Natal?'));
  } finally { cleanup(root); }
});

test('Natal preserva identidade, campanha e arquivos LLM idênticos', () => {
  const root = fixture();
  try {
    const result = runGenerator(root);
    assert.equal(result.status, 0, result.stderr);
    const html = fs.readFileSync(path.join(root, 'dist', 'jantar-de-natal-na-serra-da-mantiqueira', 'index.html'), 'utf8');
    assert.match(html, /Ceias de Natal por encomenda em Campos do Jordão/);
    assert.doesNotMatch(html, /Imagem conceitual/);
    assert.doesNotMatch(html, /chef-em-casa|Registro real de Origens da Serra/);
    assert.equal(fs.readFileSync(path.join(root, 'dist', 'llm.txt'), 'utf8'), fs.readFileSync(path.join(root, 'dist', 'llms.txt'), 'utf8'));
    assert.match(fs.readFileSync(path.join(root, 'dist', 'llms.txt'), 'utf8'), /Ceias de Natal 2026 por encomenda/);
    assert.match(fs.readFileSync(path.join(root, 'dist', 'sitemap.xml'), 'utf8'), /jantar-de-natal-na-serra-da-mantiqueira/);
  } finally {
    cleanup(root);
  }
});

test('Réveillon oferece as ceias confirmadas, com porções sob medida e sobremesas incluídas', () => {
  const root = fixture();
  try {
    const result = runGenerator(root);
    assert.equal(result.status, 0, result.stderr);
    const html = fs.readFileSync(path.join(root, 'dist', 'jantar-de-reveillon-na-serra-da-mantiqueira', 'index.html'), 'utf8');
    for (const text of ['27/12/2026', '31/12/2026', '10h às 15h', 'Entrega gratuita em Campos do Jordão', 'id="encomendar"', 'Costelinha assada ao barbecue de romã', 'açafrão em pistilos', 'panko', 'Waldorf', 'pistache e mel trufado', 'Bacalhau confitado', 'porções calculadas para o seu grupo', 'Cortesia especial para pedidos de Réveillon fechados até 15/12']) assert.ok(html.includes(text), text);
    assert.doesNotMatch(html, /R\$|4–6 pessoas|6–8 pessoas|8–10 pessoas|24\/12|20\/12|chef-em-casa|cardápio não é fechado/i);
    assert.doesNotMatch(html, /Trifle|Floresta Negra|três chocolates|Sobremesas à parte|750 g de cada|1 kg de cada/i);
    assert.match(html, /Pudim de leite condensado com baunilha/);
    assert.equal((html.match(/Uma sobremesa incluída/g) ?? []).length, 2);
    assert.match(html, /Duas sobremesas incluídas/);
    assert.ok(html.includes('saldo pago no dia da entrega.'));
    assert.ok(html.includes('mesa posta e serviço no local'));
    assert.ok(html.includes('Pavlova com creme, manga, maracujá e frutas frescas'));
    const menus = ['classica', 'celebracao', 'reserva'].map(id => html.match(new RegExp(`<article class="menu" id="${id}">([\\s\\S]*?)</article>`))?.[1]);
    assert.ok(menus.every(Boolean));
    for (const menu of menus.slice(1)) assert.ok(menu.includes('Burrata com pêssegos, presunto de Parma e tomatinhos confitados'));
    const links = [...html.matchAll(/href="(https:\/\/wa.me\/5512997710040[^\"]*)"/g)].map(m => new URL(m[1].replaceAll('&amp;', '&')).searchParams.get('text'));
    assert.ok(links.length === 1 && links[0].includes('Réveillon') && !links[0].includes('___'));
    for (const name of ['Clássica', 'Celebração', 'Reserva da Mantiqueira']) assert.ok(html.includes(`data-nome="${name}"`), name);
    assert.ok(html.includes('data-entrega="31/12/2026, das 10h às 15h"'));
    assert.doesNotMatch(html, /creme de limão/i);
    assert.ok(html.includes('<li>Mousse de chocolate</li><li>Torta de limão-siciliano com merengue</li>'));
    assert.match(html, /Ceias de Réveillon.*Campos do Jordão/);
    const schema = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));
    assert.equal(schema.find(s => s['@type'] === 'Service').serviceType, 'Ceias de Réveillon por encomenda');
    const llms = fs.readFileSync(path.join(root, 'dist', 'llms.txt'), 'utf8');
    assert.match(llms, /Ceias de Réveillon 2026–2027 por encomenda/);
    assert.equal(llms, fs.readFileSync(path.join(root, 'dist', 'llm.txt'), 'utf8'));
  } finally { cleanup(root); }
});

test('FAQs próprias aparecem somente na página correspondente e no mesmo FAQPage', () => {
  const root = fixture();
  try {
    for (const name of ['cidades', 'nichos']) {
      const file = path.join(root, 'src', 'data', `${name}.json`);
      const values = JSON.parse(fs.readFileSync(file, 'utf8'));
      values[0].faq = [{ pergunta: `Pergunta exclusiva ${name}?`, resposta: `Resposta exclusiva ${name}.` }];
      fs.writeFileSync(file, JSON.stringify(values));
    }
    const result = runGenerator(root);
    assert.equal(result.status, 0, result.stderr);
    for (const [slug, name] of [
      ['chef-particular-em-campos-do-jordao', 'cidades'],
      ['jantar-de-bodas-e-pedido-de-casamento-na-serra-da-mantiqueira', 'nichos'],
    ]) {
      const html = fs.readFileSync(path.join(root, 'dist', slug, 'index.html'), 'utf8');
      assert.ok(html.includes(`<summary>Pergunta exclusiva ${name}?`));
      const schemas = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(match => JSON.parse(match[1]));
      const faq = schemas.find(schema => schema['@type'] === 'FAQPage');
      assert.deepEqual(faq.mainEntity.at(-1), {
        '@type': 'Question', name: `Pergunta exclusiva ${name}?`,
        acceptedAnswer: { '@type': 'Answer', text: `Resposta exclusiva ${name}.` },
      });
    }
    const other = fs.readFileSync(path.join(root, 'dist', 'chef-particular-em-goncalves', 'index.html'), 'utf8');
    assert.ok(!other.includes('Pergunta exclusiva'));
  } finally {
    cleanup(root);
  }
});

test('ceias mostram dúvidas próprias visíveis, iguais ao FAQPage, sem perguntas gerais do chef', () => {
  const root = fixture();
  try {
    const result = runGenerator(root);
    assert.equal(result.status, 0, result.stderr);
    const sazonais = JSON.parse(fs.readFileSync(path.join(root, 'src', 'data', 'sazonais.json'), 'utf8'));
    for (const landing of sazonais.filter(n => n.encomendasNatal || n.encomendasReveillon)) {
      assert.ok(landing.faq.length >= 5, landing.slug);
      const html = fs.readFileSync(path.join(root, 'dist', landing.slug, 'index.html'), 'utf8');
      const secao = html.match(/<section class="faq-ceia" id="duvidas"[\s\S]*?<\/section>/)?.[0];
      assert.ok(secao, landing.slug);
      assert.ok(html.indexOf('id="encomendar"') < html.indexOf('id="duvidas"'));
      const visiveis = [...secao.matchAll(/<summary>([^<]*)</g)].map(m => m[1]);
      const schemas = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));
      const faq = schemas.find(s => s['@type'] === 'FAQPage');
      assert.deepEqual(faq.mainEntity.map(q => q.name), landing.faq.map(f => f.pergunta));
      assert.equal(visiveis.length, landing.faq.length);
      assert.doesNotMatch(secao, /R\$|wa\.me|porç/i);
    }
  } finally { cleanup(root); }
});

test('avaliações mostram só o selo do Perfil Google e trechos autorizados, sem schema de Review', () => {
  const root = fixture();
  try {
    const file = path.join(root, 'src', 'data', 'depoimentos.json');
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    data.depoimentos = [
      { trecho: 'Trecho autorizado geral', nome: 'Ana', mes: 'ago/2026', autorizadoEm: '2026-12-01' },
      { trecho: 'Trecho sem autorização', nome: 'Bia', mes: 'set/2026' },
      { trecho: 'Trecho só de Campos', nome: 'Caio', autorizadoEm: '2026-12-01', paginas: ['chef-particular-em-campos-do-jordao'] },
    ];
    fs.writeFileSync(file, JSON.stringify(data));
    const result = runGenerator(root);
    assert.equal(result.status, 0, result.stderr);
    const campos = fs.readFileSync(path.join(root, 'dist', 'chef-particular-em-campos-do-jordao', 'index.html'), 'utf8');
    const goncalves = fs.readFileSync(path.join(root, 'dist', 'chef-particular-em-goncalves', 'index.html'), 'utf8');
    for (const html of [campos, goncalves]) {
      assert.match(html, /<strong>5,0<\/strong> no Google · 3 avaliações/);
      assert.match(html, /conferido em nov\/2026/);
      assert.ok(html.includes('Trecho autorizado geral'));
      assert.ok(!html.includes('Trecho sem autorização'));
      assert.doesNotMatch(html, /aggregateRating|"@type": "Review"/);
    }
    assert.ok(campos.includes('Trecho só de Campos'));
    assert.ok(!goncalves.includes('Trecho só de Campos'));
    const natal = fs.readFileSync(path.join(root, 'dist', 'jantar-de-natal-na-serra-da-mantiqueira', 'index.html'), 'utf8');
    assert.ok(!natal.includes('Trecho autorizado geral'));
  } finally { cleanup(root); }
});

test('ceias medem o clique no WhatsApp como solicitar_orcamento, sem enviar o texto da mensagem', () => {
  const root = fixture();
  try {
    const result = runGenerator(root);
    assert.equal(result.status, 0, result.stderr);
    for (const slug of ['jantar-de-natal-na-serra-da-mantiqueira', 'jantar-de-reveillon-na-serra-da-mantiqueira']) {
      const html = fs.readFileSync(path.join(root, 'dist', slug, 'index.html'), 'utf8');
      const script = html.match(/<script>(document\.addEventListener\('click'[\s\S]*?)<\/script>/)?.[1];
      assert.ok(script, slug);
      assert.match(script, /'solicitar_orcamento'/);
      assert.ok(script.includes(`pagina:'${slug}'`));
      assert.doesNotMatch(script, /text|href:/);
    }
  } finally { cleanup(root); }
});

test('gen-landings aborta antes de escrever quando um slug está duplicado', () => {
  const root = fixture();
  try {
    const cidadesPath = path.join(root, 'src', 'data', 'cidades.json');
    const nichosPath = path.join(root, 'src', 'data', 'nichos.json');
    const cidades = JSON.parse(fs.readFileSync(cidadesPath, 'utf8'));
    const nichos = JSON.parse(fs.readFileSync(nichosPath, 'utf8'));
    nichos[0].slug = cidades[0].slug;
    fs.writeFileSync(nichosPath, JSON.stringify(nichos));

    const result = runGenerator(root);

    assert.notEqual(result.status, 0, result.stdout);
    assert.match(result.stderr, /slug.+duplicado/i);
    assert.equal(fs.existsSync(path.join(root, 'dist', cidades[0].slug)), false);
  } finally {
    cleanup(root);
  }
});

test('gen-landings recusa home que ainda não foi pré-renderizada', () => {
  const root = fixture();
  try {
    fs.writeFileSync(path.join(root, 'dist', 'index.html'), '<!doctype html><div id="root"></div>');

    const result = runGenerator(root);

    assert.notEqual(result.status, 0, result.stdout);
    assert.match(result.stderr, /home.+pré-renderizada/i);
    assert.equal(fs.existsSync(path.join(root, 'dist', 'chef-particular-em-campos-do-jordao')), false);
  } finally {
    cleanup(root);
  }
});

test('gen-landings rejeita slug que poderia escapar do diretório dist', () => {
  const root = fixture();
  try {
    const cidadesPath = path.join(root, 'src', 'data', 'cidades.json');
    const cidades = JSON.parse(fs.readFileSync(cidadesPath, 'utf8'));
    cidades[0].slug = '../escape';
    fs.writeFileSync(cidadesPath, JSON.stringify(cidades));

    const result = runGenerator(root);

    assert.notEqual(result.status, 0, result.stdout);
    assert.match(result.stderr, /slug.+inseguro/i);
    assert.equal(fs.existsSync(path.join(root, 'escape')), false);
  } finally {
    cleanup(root);
  }
});

test('landings geradas oferecem navegação por teclado, movimento reduzido e analytics sem localhost', () => {
  const root = fixture();
  try {
    const result = runGenerator(root);
    assert.equal(result.status, 0, result.stderr);
    const html = fs.readFileSync(path.join(root, 'dist', 'chef-particular-em-campos-do-jordao', 'index.html'), 'utf8');

    assert.match(html, /href="#conteudo"[^>]*>Pular para o conteúdo/);
    assert.match(html, /<main id="conteudo" tabindex="-1">/);
    assert.match(html, /<a class="brand" href="\/" aria-label="Paladares da Mantiqueira — Concierge Gastronômico">[\s\S]*?<img src="\/logo-emblema\.png" alt=""/);
    assert.match(html, /<b>Paladares da Mantiqueira<\/b> <small>Concierge Gastronômico/);
    const notFoundHtml = fs.readFileSync(path.join(root, 'dist', '404.html'), 'utf8');
    assert.match(notFoundHtml, /<main id="conteudo" tabindex="-1">/);
    assert.match(html, /:focus-visible/);
    assert.match(html, /prefers-reduced-motion:\s*reduce/);
    const person = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
      .map((match) => JSON.parse(match[1])).find((schema) => schema['@type'] === 'Person');
    assert.equal(person.image, 'https://paladaresdamantiqueira.com.br/chef-rafael.webp');
    assert.doesNotMatch(html, /<script async src="https:\/\/www\.googletagmanager\.com/);

    const analyticsScript = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
      .map((match) => match[1])
      .find((source) => source.includes('G-42VSMJHHFD'));
    assert.ok(analyticsScript, 'script do GA4 não encontrado');

    const appended = [];
    vm.runInNewContext(analyticsScript, {
      window: { location: { hostname: 'localhost', origin: 'http://localhost:3000', pathname: '/', search: '?mensagem=privada' } },
      document: { createElement: () => ({}), head: { append: (node) => appended.push(node) } },
    });
    assert.deepEqual(appended, []);

    const production = {
      window: {
        location: {
          hostname: 'paladaresdamantiqueira.com.br',
          origin: 'https://paladaresdamantiqueira.com.br',
          pathname: '/chef-particular-em-campos-do-jordao/',
          search: '?mensagem=privada',
        },
      },
      document: { createElement: () => ({}), head: { append() {} } },
    };
    vm.runInNewContext(analyticsScript, production);
    const config = Array.from(production.window.dataLayer[1]);
    assert.equal(config[2].page_location, 'https://paladaresdamantiqueira.com.br/chef-particular-em-campos-do-jordao/');
  } finally {
    cleanup(root);
  }
});

test('404 gerada é noindex e não declara a home como canonical', () => {
  const root = fixture();
  try {
    const result = runGenerator(root);
    assert.equal(result.status, 0, result.stderr);
    const html = fs.readFileSync(path.join(root, 'dist', '404.html'), 'utf8');
    assert.match(html, /<meta name="robots" content="noindex"/);
    assert.doesNotMatch(html, /rel="canonical"/);
  } finally {
    cleanup(root);
  }
});

test('rótulo da seção do chef usa a terracota clara com contraste sobre o fundo escuro', () => {
  const root = fixture();
  try {
    const result = runGenerator(root);
    assert.equal(result.status, 0, result.stderr);
    const html = fs.readFileSync(path.join(root, 'dist', 'chef-particular-em-campos-do-jordao', 'index.html'), 'utf8');

    assert.match(html, /\.chef \.eyebrow-dark\{color:var\(--terracotta-light\)\}/);
    assert.match(html, /<span class="eyebrow-dark">O Anfitrião<\/span>/);
    assert.doesNotMatch(html, /<span class="eyebrow-dark" style=/);
  } finally {
    cleanup(root);
  }
});

test('falha ao ler llms.txt encerra a geração com erro', () => {
  const root = fixture();
  try {
    fs.rmSync(path.join(root, 'public', 'llms.txt'));
    const result = runGenerator(root);
    assert.notEqual(result.status, 0, result.stdout);
    assert.match(result.stderr, /llms\.txt/);
  } finally {
    cleanup(root);
  }
});

test('prerender preserva sequências especiais do HTML renderizado literalmente', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'paladares-prerender-'));
  try {
    fs.mkdirSync(path.join(root, 'scripts'), { recursive: true });
    fs.mkdirSync(path.join(root, 'dist', 'server'), { recursive: true });
    fs.copyFileSync(path.join(projectRoot, 'scripts', 'prerender.mjs'), path.join(root, 'scripts', 'prerender.mjs'));
    fs.writeFileSync(
      path.join(root, 'dist', 'index.html'),
      '<!doctype html><html><body><div id="root"><p>fallback</p></div>\n</body></html>',
    );
    const literal = '$&|$1|R$100/h';
    const appHtml = `<main><h1>${literal}</h1><p>${'conteudo '.repeat(700)}</p></main>`;
    fs.writeFileSync(path.join(root, 'dist', 'server', 'entry-server.js'), `export function render(){return ${JSON.stringify(appHtml)}}`);

    execFileSync(process.execPath, [path.join(root, 'scripts', 'prerender.mjs')], { cwd: root });
    const html = fs.readFileSync(path.join(root, 'dist', 'index.html'), 'utf8');

    assert.ok(html.includes(literal));
    assert.equal((html.match(/id="root"/g) ?? []).length, 1);
    assert.equal((html.match(/<\/body>/g) ?? []).length, 1);
  } finally {
    cleanup(root);
  }
});

test('navegação para home preserva contexto e hash sem iniciar pedido, inclusive header e Veja também', () => {
  const root = fixture();
  try {
    const result = runGenerator(root);
    assert.equal(result.status, 0, result.stderr);
    for (const [slug, cidade, ocasiao] of [
      ['chef-particular-em-campos-do-jordao', 'Campos do Jordão', null],
      ['chef-para-aniversario-na-serra-da-mantiqueira', null, 'Aniversário'],
    ]) {
      const html = fs.readFileSync(path.join(root, 'dist', slug, 'index.html'), 'utf8');
      const links = [...html.matchAll(/href="([^"]+)"/g)].map((match) => new URL(match[1].replaceAll('&amp;', '&'), 'https://example.test'));
      const navegacao = links.filter((url) => url.pathname === '/' && ['#conceito', '#experiencias', '#como-funciona', '#chef'].includes(url.hash));
      assert.equal(navegacao.length, 6);
      for (const url of navegacao) {
        assert.equal(url.searchParams.get('pedido'), null);
        assert.equal(url.searchParams.get('pagina'), slug);
        assert.equal(url.searchParams.get('cidade'), cidade);
        assert.equal(url.searchParams.get('ocasiao'), ocasiao);
      }
      assert.ok(links.some((url) => url.pathname !== '/' && url.pathname.includes('chef-')));
    }
    const notFound = fs.readFileSync(path.join(root, 'dist', '404.html'), 'utf8');
    assert.match(notFound, /href="\/#experiencias"/);
    const navegacao404 = [...notFound.matchAll(/href="([^"]+)"/g)]
      .map((match) => new URL(match[1].replaceAll('&amp;', '&'), 'https://example.test'))
      .filter((url) => url.pathname === '/' && url.hash);
    assert.ok(navegacao404.length > 0);
    for (const url of navegacao404) assert.equal(url.search, '');
  } finally { cleanup(root); }
});
