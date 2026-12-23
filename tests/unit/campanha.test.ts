import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import CampaignNotice from '../../src/components/CampaignNotice';
import campanha from '../../src/data/campanha.json';

describe('campanha editorial', () => {
  it('pode ser retirada sem deixar uma janela ou aviso vazio', () => {
    expect(renderToStaticMarkup(createElement(CampaignNotice, { campanha: { ...campanha, ativa: false } }))).toBe('');
  });
  it('avisa o Natal esgotado e leva ao Réveillon', () => {
    const html = renderToStaticMarkup(createElement(CampaignNotice));
    expect(html).toContain('Ceias de Natal esgotadas');
    expect(html).not.toContain('Ver ceias de Natal');
    expect(html).toContain('/jantar-de-reveillon-na-serra-da-mantiqueira/#menus');
    expect(html).toContain('27/12');
  });
});
