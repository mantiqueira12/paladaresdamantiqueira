// Monte seu pedido (ceias de Natal/Réveillon): valida as escolhas e abre o
// WhatsApp com a mensagem completa. Nada é enviado ao servidor; o GA4 recebe
// só categorias fixas (ceia e página), nunca o texto da mensagem.
(() => {
  const form = document.querySelector('.pedido-form');
  if (!form) return;
  const WHATS = 'https://wa.me/5512997710040?text=';
  const regras = JSON.parse(form.dataset.regras);
  const $ = (s) => form.querySelector(s);
  const $$ = (s) => [...form.querySelectorAll(s)];
  const doces = $('[data-doces]');
  const previa = $('.previa-texto');
  const erroGeral = $('.erro-geral');
  let tentou = false;

  const ceiaEl = () => $('input[name="ceia"]:checked');
  const marcados = (name) => $$(`input[name="${name}"]:checked`).map((i) => i.value);
  const lista = (itens) => (itens.length < 2 ? itens.join('') : `${itens.slice(0, -1).join(', ')} e ${itens.at(-1)}`);
  const num = (v) => { const n = parseInt(v, 10); return Number.isFinite(n) && n > 0 ? n : 0; };

  function limitar(grupo, max, opcoes) {
    const caixas = [...grupo.querySelectorAll('input[type="checkbox"]')];
    caixas.forEach((c) => {
      const fora = Number(c.dataset.i) >= opcoes;
      c.closest('.opcao').hidden = fora;
      if (fora) c.checked = false;
    });
    const visiveis = caixas.filter((c) => !c.closest('.opcao').hidden);
    const cheio = visiveis.filter((c) => c.checked).length >= max;
    visiveis.forEach((c) => { c.disabled = cheio && !c.checked; });
  }

  function atualizar() {
    const ceia = ceiaEl()?.value;
    $$('[data-para]').forEach((f) => {
      const ativo = f.dataset.para === ceia;
      f.hidden = !ativo;
      if (!ativo) f.querySelectorAll('input').forEach((i) => { i.checked = false; i.disabled = false; });
      else limitar(f, 2, Infinity);
    });
    const r = regras[ceia];
    doces.hidden = !r;
    if (r) {
      doces.querySelector('.regra').textContent = r.doces === 2 ? '(escolha 2)' : '(escolha 1)';
      doces.querySelector('legend').firstChild.textContent = r.doces === 2 ? 'Sobremesas ' : 'Sobremesa ';
      limitar(doces, r.doces, r.opcoes);
    }
    previa.textContent = mensagem();
    if (tentou) validar();
  }

  function mensagem() {
    const el = ceiaEl();
    const ceia = el?.value;
    const adultos = num($('#pedido-adultos').value);
    const criancas = num($('#pedido-criancas').value);
    const cidade = $('#pedido-cidade').value.trim();
    const bairro = $('#pedido-bairro').value.trim();
    const nome = $('#pedido-nome').value.trim();
    const obs = $('#pedido-obs').value.trim();
    const pessoas = adultos
      ? `${adultos} ${adultos === 1 ? 'adulto' : 'adultos'}${criancas ? ` e ${criancas} ${criancas === 1 ? 'criança' : 'crianças'}` : ''}`
      : '___';
    const linhas = [
      `Olá, Rafael! Quero encomendar a ceia de ${form.dataset.festa}, com entrega em ${form.dataset.entrega}.`,
      '',
      `• Nome: ${nome || '___'}`,
      `• Ceia: ${ceia === 'indeciso' ? 'ainda estou decidindo, gostaria de uma sugestão' : el ? el.dataset.nome : '___'}`,
      `• Convidados: ${pessoas}`,
      `• Cidade da entrega: ${cidade || '___'}${bairro ? ` (${bairro})` : ''}`,
    ];
    if (regras[ceia] && $(`[data-para="${ceia}"]`)) {
      const p = marcados(`principal-${ceia}`);
      linhas.push(`• Principais: ${p.length ? lista(p) : '___'}`);
    }
    if (regras[ceia]) {
      const d = marcados('sobremesa');
      linhas.push(`• ${regras[ceia].doces === 2 ? 'Sobremesas' : 'Sobremesa'}: ${d.length ? lista(d) : '___'}`);
    }
    if (obs) linhas.push(`• Observações: ${obs}`);
    linhas.push('', `Vi a página de ${form.dataset.paginaNome} da Paladares.`);
    return linhas.join('\n');
  }

  function marcar(alvo, texto) {
    const campo = alvo.closest('.campo');
    const erro = campo.querySelector('.erro');
    erro.textContent = texto || '';
    erro.hidden = !texto;
    campo.classList.toggle('invalido', Boolean(texto));
    const input = alvo.matches('input,textarea') ? alvo : null;
    if (input) input.setAttribute('aria-invalid', texto ? 'true' : 'false');
    return texto ? alvo : null;
  }

  function validar() {
    const problemas = [];
    const ceia = ceiaEl()?.value;
    problemas.push(marcar($('input[name="ceia"]'), ceia ? '' : 'Escolha uma ceia, ou “Ainda estou decidindo”.'));
    problemas.push(marcar($('#pedido-adultos'), num($('#pedido-adultos').value) ? '' : 'Informe quantos adultos.'));
    problemas.push(marcar($('#pedido-cidade'), $('#pedido-cidade').value.trim() ? '' : 'Informe a cidade da entrega.'));
    const grupoP = $(`[data-para="${ceia}"]`);
    if (grupoP) {
      const n = marcados(`principal-${ceia}`).length;
      problemas.push(marcar(grupoP.querySelector('input'), n === 2 ? '' : 'Escolha 2 principais.'));
    }
    if (regras[ceia]) {
      const n = marcados('sobremesa').length;
      const max = regras[ceia].doces;
      problemas.push(marcar(doces.querySelector('input'), n === max ? '' : max === 2 ? 'Escolha 2 sobremesas.' : 'Escolha 1 sobremesa.'));
    }
    problemas.push(marcar($('#pedido-nome'), $('#pedido-nome').value.trim() ? '' : 'Informe seu nome.'));
    return problemas.filter(Boolean);
  }

  form.addEventListener('input', atualizar);
  form.addEventListener('change', atualizar);

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    tentou = true;
    const faltando = validar();
    if (faltando.length) {
      erroGeral.textContent = faltando.length === 1 ? 'Falta 1 informação no pedido.' : `Faltam ${faltando.length} informações no pedido.`;
      erroGeral.hidden = false;
      faltando[0].focus();
      return;
    }
    erroGeral.hidden = true;
    const ceia = ceiaEl().value;
    try {
      if (typeof window.gtag === 'function') {
        window.gtag('event', 'solicitar_orcamento', { origem: 'landing_ceia_formulario', experiencia: regras[ceia] ? ceia : '(nao_informada)', pagina: form.dataset.slug });
      }
    } catch {}
    const url = WHATS + encodeURIComponent(mensagem());
    const janela = window.open(url, '_blank');
    if (janela) janela.opener = null;
    else window.location.href = url;
  });

  // Botões "Pedir a Clássica" etc. já deixam a ceia marcada no formulário.
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[data-ceia]');
    if (!a) return;
    const radio = $(`input[name="ceia"][value="${a.dataset.ceia}"]`);
    if (radio) { radio.checked = true; atualizar(); }
  });

  atualizar();
})();
