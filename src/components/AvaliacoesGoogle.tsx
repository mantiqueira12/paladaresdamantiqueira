import { Star } from 'lucide-react';
import DEPOIMENTOS from '../data/depoimentos.json';

type Depoimento = {
  trecho?: string;
  nome?: string;
  ocasiao?: string;
  cidade?: string;
  mes?: string;
  autorizadoEm?: string;
  paginas?: string[];
};

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

const mesConferido = (iso: string) => {
  const [ano, mes] = iso.split('-');
  return `${MESES[Number(mes) - 1]}/${ano}`;
};

// Prova social real: selo do Perfil Google (nota e total conferidos, com data) e
// trechos reproduzidos somente com autorização registrada do autor. Sem schema
// Review/aggregateRating: avaliações da própria empresa não geram estrelas no Google.
export default function AvaliacoesGoogle() {
  const { perfil } = DEPOIMENTOS;
  const lista = (DEPOIMENTOS.depoimentos as Depoimento[]).filter(
    (d) => d.trecho && d.nome && d.autorizadoEm && !d.paginas?.length,
  );

  return (
    <section id="avaliacoes" className="py-20 px-6 md:py-28 section-border-top bg-brand-cream">
      <div className="max-w-3xl mx-auto text-center">
        <span className="text-xs uppercase tracking-[0.3em] text-brand-moss font-bold mb-4 block">Avaliações</span>
        <h2 className="serif text-4xl md:text-5xl font-bold leading-tight tracking-tight mb-6">O que dizem no Google</h2>
        <p className="text-lg text-brand-charcoal mb-10">
          <Star size={18} aria-hidden="true" className="inline -mt-1 mr-1 text-brand-terracotta fill-current" />
          <strong>{perfil.nota}</strong> no Google · {perfil.total} avaliações
          <small className="block text-xs text-brand-charcoal/70 mt-1">(conferido em {mesConferido(perfil.conferidoEm)})</small>
        </p>
        {lista.length > 0 && (
          <>
            <ul className="grid gap-5 text-left mb-6">
              {lista.map((d) => (
                <li key={`${d.nome}-${d.mes}`} className="bg-white border border-brand-line rounded-2xl p-6">
                  <blockquote className="serif text-lg italic mb-3">“{d.trecho}”</blockquote>
                  <p className="text-sm text-brand-charcoal/75">
                    {[d.nome, d.ocasiao, d.cidade, d.mes].filter(Boolean).join(' · ')}
                  </p>
                </li>
              ))}
            </ul>
            <p className="text-xs text-brand-charcoal/70 mb-8">Trechos reproduzidos com autorização dos autores.</p>
          </>
        )}
        <div className="flex flex-col items-center gap-4">
          <a href={perfil.url} target="_blank" rel="noopener noreferrer" className="inline-flex justify-center items-center gap-3 bg-brand-terracotta text-white px-8 py-4 text-xs uppercase tracking-[0.2em] font-bold btn-hover rounded-full">
            Ver as avaliações no Google
          </a>
          <a
            href={perfil.avaliarUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm underline underline-offset-4 min-h-11 inline-flex items-center"
          >
            Já viveu uma experiência? Deixe a sua avaliação
          </a>
        </div>
      </div>
    </section>
  );
}
