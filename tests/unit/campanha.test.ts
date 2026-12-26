import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import CampaignNotice from '../../src/components/CampaignNotice';
import campanha from '../../src/data/campanha.json';

describe('campanha editorial', () => {
  it('pode ser retirada sem deixar uma janela ou aviso vazio', () => {
    expect(renderToStaticMarkup(createElement(CampaignNotice, { campanha: { ...campanha, ativa: false } }))).toBe('');
  });
  it('avisa que o Réveillon esgotou, sem chamar para o pedido', () => {
    const html = renderToStaticMarkup(createElement(CampaignNotice));
    expect(html).toContain('Ceias de Réveillon esgotadas');
    expect(html).not.toMatch(/<a |últimas vagas|27\/12/i);
  });
});
