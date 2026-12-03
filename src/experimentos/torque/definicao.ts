/**
 * Torque — definição declarativa do experimento (sem DOM).
 *
 * Os parâmetros descrevem as duas cenas; o estado do movimento (ângulo,
 * velocidade angular, tábua segura ou solta, porta empurrada) é do motor e não
 * viaja no link: um link abre sempre a cena parada, pronta para a experiência.
 */
import type { DefExperimento, Extras, Observavel, Predefinicao } from '../../nucleo/experimento';
import type { EspecParam, Valores } from '../../nucleo/parametros';
import { grausParaRad } from '../../nucleo/formato';
import {
  PHI_MAX_G, INERCIA_PORTA, PORTA, alfaPorta, bracoPorta, estadoInicial, inerciaGangorra, passoGangorra,
  sentidoGangorra, tempoAbrirPorta, torquePorta, torquesGangorra,
  type ParamGangorra, type ParamPorta,
} from './modelo';

/** passo fixo do integrador (s); o relógio físico avança em múltiplos inteiros dele */
export const DT = 0.001;

export type NomeCena = 'gangorra' | 'porta';

export const parametros: EspecParam[] = [
  { tipo: 'opcao', id: 'cena', rotulo: 'Exemplo', opcoes: [{ valor: 'gangorra', rotulo: 'Gangorra' }, { valor: 'porta', rotulo: 'Porta' }],
    padrao: 'gangorra', classe: 'fisico', grupo: 'Cena' },
  // gangorra
  { tipo: 'numero', id: 'm1', rotulo: 'Carga da esquerda', simbolo: 'm_1', unidade: 'kg', min: 5, max: 80, passo: 5, padrao: 30, casas: 0, classe: 'fisico', grupo: 'Gangorra' },
  { tipo: 'numero', id: 'd1', rotulo: 'Distância ao apoio', simbolo: 'd_1', unidade: 'm', min: 0.1, max: 2, passo: 0.05, padrao: 1, casas: 2, classe: 'fisico', grupo: 'Gangorra',
    descricao: 'Medida ao longo da tábua, do apoio até o centro da carga.' },
  { tipo: 'numero', id: 'm2', rotulo: 'Carga da direita', simbolo: 'm_2', unidade: 'kg', min: 5, max: 80, passo: 5, padrao: 20, casas: 0, classe: 'fisico', grupo: 'Gangorra' },
  { tipo: 'numero', id: 'd2', rotulo: 'Distância ao apoio', simbolo: 'd_2', unidade: 'm', min: 0.1, max: 2, passo: 0.05, padrao: 2, casas: 2, classe: 'fisico', grupo: 'Gangorra' },
  // porta
  { tipo: 'numero', id: 'F', rotulo: 'Força', simbolo: 'F', unidade: 'N', min: 0, max: 40, passo: 0.5, padrao: 10, casas: 1, classe: 'fisico', grupo: 'Porta' },
  { tipo: 'numero', id: 'r', rotulo: 'Distância à dobradiça', simbolo: 'r', unidade: 'm', min: 0.05, max: PORTA.W, passo: 0.01, padrao: 0.85, casas: 2, classe: 'fisico', grupo: 'Porta',
    descricao: 'Do eixo da dobradiça até o ponto onde a força é aplicada. A maçaneta fica a 0,85 m.' },
  { tipo: 'numero', id: 'theta', rotulo: 'Ângulo com a porta', simbolo: '\\theta', unidade: '°', min: 0, max: 180, passo: 1, padrao: 90, casas: 0, classe: 'fisico', grupo: 'Porta',
    descricao: '90° empurra de frente; 0° puxa a porta para longe da dobradiça; 180° empurra em direção a ela.' },
  { tipo: 'logico', id: 'componentes', rotulo: 'Mostrar as partes da força', padrao: true, classe: 'visual', grupo: 'Desenho',
    descricao: 'Separa a força em uma parte perpendicular à porta (que gira) e uma parte ao longo dela (que não gira).' },
];

export const extrasPadrao: Extras = {};

export function paramGangorra(v: Valores): ParamGangorra {
  return { m1: v.m1 as number, d1: v.d1 as number, m2: v.m2 as number, d2: v.d2 as number };
}

export function paramPorta(v: Valores): ParamPorta {
  return { F: v.F as number, r: v.r as number, theta: grausParaRad(v.theta as number) };
}

/**
 * Tempo para a gangorra, solta em repouso na horizontal, tocar o chão.
 * Integra com o mesmo passo do motor; null se os torques se equilibram.
 */
export function tempoAteOChao(p: ParamGangorra, dt = DT): number | null {
  if (sentidoGangorra(p) === 0) return null;
  const e = estadoInicial();
  const limite = Math.round(600 / dt);
  while (e.batente === 0 && e.n < limite) passoGangorra(e, p, dt);
  return e.batente === 0 ? null : e.n * dt;
}

export interface SolucaoTorque {
  cena: NomeCena;
  g: ParamGangorra;
  p: ParamPorta;
  /** torques com a tábua na horizontal */
  tg: ReturnType<typeof torquesGangorra>;
  Ig: number;
  sentido: -1 | 0 | 1;
  /** tempo até a ponta tocar o chão (calculado sob demanda) */
  tChao(): number | null;
  tauPorta: number;
  bracoPorta: number;
  alfaPorta: number;
  tAbrir: number;
}

export function resolver(v: Valores, _x: Extras): SolucaoTorque {
  const g = paramGangorra(v);
  const p = paramPorta(v);
  const tg = torquesGangorra(g, 0);
  let cache: number | null | undefined;
  return {
    cena: v.cena as NomeCena,
    g,
    p,
    tg,
    Ig: inerciaGangorra(g),
    sentido: sentidoGangorra(g),
    tChao() {
      if (cache === undefined) cache = tempoAteOChao(g);
      return cache;
    },
    tauPorta: torquePorta(p),
    bracoPorta: bracoPorta(p),
    alfaPorta: alfaPorta(p),
    tAbrir: tempoAbrirPorta(p),
  };
}

const predefinicoes: Predefinicao[] = [
  {
    id: 'leve-longe',
    titulo: 'A carga leve pode vencer a pesada?',
    convite: 'À esquerda, 30 kg perto do apoio; à direita, 20 kg na ponta. Preveja o lado que desce e toque em Soltar.',
    valores: { cena: 'gangorra', m1: 30, d1: 1, m2: 20, d2: 2 },
  },
  {
    id: 'equilibrar',
    titulo: 'Equilibre a gangorra',
    convite: 'Arraste a carga da direita pela tábua até a gangorra ficar parada ao ser solta. Compare as duas setas curvas.',
    valores: { cena: 'gangorra', m1: 40, d1: 1.2, m2: 20, d2: 1.6 },
  },
  {
    id: 'macaneta',
    titulo: 'Por que a maçaneta fica longe da dobradiça?',
    convite: 'Empurre na maçaneta e anote o tempo de abertura. Depois empurre no meio da porta com a mesma força.',
    valores: { cena: 'porta', F: 10, r: 0.85, theta: 90 },
  },
  {
    id: 'angulo',
    titulo: 'A direção da força',
    convite: 'Mesma força, mesmo ponto. Gire a seta laranja: em que direção a porta nem se mexe?',
    valores: { cena: 'porta', F: 10, r: 0.85, theta: 30 },
  },
  {
    id: 'dobradica',
    titulo: 'Empurrar perto da dobradiça',
    convite: 'Que força faz a porta abrir, perto da dobradiça, tão rápido quanto 10 N na maçaneta?',
    valores: { cena: 'porta', F: 10, r: 0.2, theta: 90 },
  },
];

const observaveis: Observavel<SolucaoTorque>[] = [
  { id: 'tau1', rotulo: 'Torque do peso da esquerda', simbolo: '\\tau_1', unidade: 'N·m',
    definicao: 'τ₁ = m₁·g·d₁ com a tábua na horizontal; positivo = anti-horário.', calcular: (s) => s.tg.t1 },
  { id: 'tau2', rotulo: 'Torque do peso da direita', simbolo: '\\tau_2', unidade: 'N·m',
    definicao: 'τ₂ = −m₂·g·d₂ com a tábua na horizontal; negativo = horário.', calcular: (s) => s.tg.t2 },
  { id: 'soma_g', rotulo: 'Torque resultante na gangorra', simbolo: '\\Sigma\\tau', unidade: 'N·m',
    definicao: 'τ₁ + τ₂ com a tábua na horizontal. Zero: a gangorra solta fica parada.', calcular: (s) => s.tg.soma },
  { id: 'I_g', rotulo: 'Momento de inércia da gangorra', simbolo: 'I', unidade: 'kg·m²',
    definicao: 'M·L²/12 + m₁d₁² + m₂d₂².', calcular: (s) => s.Ig },
  { id: 'alfa_g', rotulo: 'Aceleração angular ao soltar', simbolo: '\\alpha_0', unidade: 'rad/s²',
    definicao: 'Στ / I no instante em que a tábua é solta na horizontal.', calcular: (s) => s.tg.soma / s.Ig },
  { id: 't_chao', rotulo: 'Tempo até a ponta tocar o chão', simbolo: 't_c', unidade: 's',
    definicao: `Da tábua solta em repouso na horizontal até |φ| = ${(PHI_MAX_G * 180 / Math.PI).toFixed(1)}° (integração de Verlet, Δt = 1 ms).`,
    calcular: (s) => s.tChao() },
  { id: 'tau_porta', rotulo: 'Torque na porta', simbolo: '\\tau', unidade: 'N·m',
    definicao: 'τ = r·F·sen θ.', calcular: (s) => s.tauPorta },
  { id: 'braco', rotulo: 'Braço de alavanca', simbolo: 'd', unidade: 'm',
    definicao: 'Distância da dobradiça à linha de ação da força: d = r·sen θ.', calcular: (s) => s.bracoPorta },
  { id: 'alfa_porta', rotulo: 'Aceleração angular da porta', simbolo: '\\alpha', unidade: 'rad/s²',
    definicao: `α = τ/I, com I = M·W²/3 = ${INERCIA_PORTA.toFixed(2)} kg·m².`, calcular: (s) => s.alfaPorta },
  { id: 't_abrir', rotulo: 'Tempo para abrir 90°', simbolo: 't_{90}', unidade: 's',
    definicao: 't = √(2·(π/2)/α), partindo da porta fechada em repouso.', calcular: (s) => (Number.isFinite(s.tAbrir) ? s.tAbrir : null) },
];

export const torque: DefExperimento<SolucaoTorque> = {
  id: 'torque',
  versao: 1,
  titulo: 'Torque',
  tituloCurto: 'Torque',
  resumo: 'O que faz um corpo girar: força, distância ao eixo e direção, numa gangorra e numa porta.',
  parametros,
  extrasPadrao,
  predefinicoes,
  observaveis,
  resolver,
};
