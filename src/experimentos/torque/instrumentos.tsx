/**
 * Torque — instrumento: a balança de torques.
 *
 * Uma barra só, dividida no eixo: os torques anti-horários (↺) crescem para a
 * esquerda e os horários (↻) para a direita, em escala fixa por cena. Barras
 * iguais = soma zero = nada começa a girar. Ao lado, as leituras do instante.
 */
import { fmtFixo } from '../../nucleo/formato';
import { Medida, useTamanho } from '../../ui/componentes';
import { cores } from '../../ui/tema';
import type { MotorTorque, Tentativa } from './motor';
import { paramGangorra, paramPorta } from './definicao';
import { PORTA, bracoPorta, normalChao, torquePorta, torquesGangorra } from './modelo';
import { COR_CARGA, COR_FORCA, COR_NORMAL, COR_TORQUE_PORTA, INDICE, fundoGangorra } from './cena';

/** meia barra (↺ ou ↻) em N·m na porta: o maior torque possível; na gangorra, ver fundoGangorra */
const FUNDO_P = 40 * PORTA.W;

type Segmento = { valor: number; cor: string; nome: string; contorno?: boolean };

const fmtTau = (x: number) => fmtFixo(Math.abs(x), Math.abs(x) >= 100 ? 0 : 1);

function Balanca({ anti, horario, fundo, legenda }: {
  anti: Segmento[];
  horario: Segmento[];
  fundo: number;
  legenda: string;
}) {
  const [ref, t] = useTamanho<HTMLDivElement>();
  const w = Math.max(120, t.w);
  const meio = w / 2;
  const meia = meio - 10;
  const yb = 30;
  const hb = 24;
  const k = meia / fundo;
  const pintar = (segs: Segmento[], sentido: -1 | 1) => {
    let acc = 0;
    return segs.map((s) => {
      const L = Math.abs(s.valor) * k;
      const x0 = meio + sentido * acc * k;
      acc += Math.abs(s.valor);
      const x = sentido > 0 ? x0 : x0 - L;
      return s.contorno ? (
        <rect x={x} y={yb + 0.5} width={Math.max(0, L)} height={hb - 1} fill="none" stroke={s.cor} stroke-dasharray="3 3" />
      ) : (
        <rect x={x} y={yb} width={Math.max(0, L)} height={hb} fill={s.cor} rx="1.5" />
      );
    });
  };
  const soma = (segs: Segmento[]) => segs.filter((s) => !s.contorno).reduce((a, s) => a + Math.abs(s.valor), 0);
  const sa = soma(anti);
  const sh = soma(horario);
  const marcas = [0.25, 0.5, 0.75, 1].map((f) => f * fundo);
  return (
    <div class="balanca" ref={ref}>
      <svg width={w} height={yb + hb + 34} role="img" aria-label={legenda}>
        <text x={4} y={14} fill={cores.texto2} font-size="12.5">↺ {w > 330 ? 'anti-horário  ' : ''}{fmtTau(sa)} N·m</text>
        <text x={w - 4} y={14} fill={cores.texto2} font-size="12.5" text-anchor="end">{fmtTau(sh)} N·m{w > 330 ? '  horário' : ''} ↻</text>
        <rect x={meio - meia} y={yb} width={2 * meia} height={hb} fill={cores.painel2} />
        {marcas.map((m) => (
          <>
            <line x1={meio - m * k} x2={meio - m * k} y1={yb + hb} y2={yb + hb + 4} stroke={cores.linhaForte} />
            <line x1={meio + m * k} x2={meio + m * k} y1={yb + hb} y2={yb + hb + 4} stroke={cores.linhaForte} />
          </>
        ))}
        {pintar(anti, -1)}
        {pintar(horario, 1)}
        <line x1={meio} x2={meio} y1={yb - 6} y2={yb + hb + 6} stroke={cores.texto} stroke-width="2" />
        <text x={meio} y={yb + hb + 18} fill={cores.texto3} font-size="12" text-anchor="middle">eixo</text>
        <text x={meio - meia} y={yb + hb + 18} fill={cores.texto3} font-size="12">{fmtFixo(fundo, 0)}</text>
        <text x={meio + meia} y={yb + hb + 18} fill={cores.texto3} font-size="12" text-anchor="end">{fmtFixo(fundo, 0)} N·m</text>
      </svg>
    </div>
  );
}

function Chave({ cor, texto, contorno }: { cor: string; texto: string; contorno?: boolean }) {
  return <span><i style={contorno ? `border:1px dashed ${cor};height:8px;width:12px` : `background:${cor};height:8px;width:12px;border:0`} />{texto}</span>;
}

function InstrGangorra({ motor }: { motor: MotorTorque }) {
  void motor.versao.value;
  const v = motor.sessao.valores.value;
  const p = paramGangorra(v);
  const e = motor.gangorra;
  const t = torquesGangorra(p, e.phi);
  const fundo = fundoGangorra(torquesGangorra(p, 0));
  const nc = normalChao(p, e.phi);
  const duas = p.cargas.length === 2;
  const nomes = p.cargas.map((q, i) => (duas ? (i === 0 ? 'peso da esquerda' : 'peso da direita') : `P${INDICE[i]} · ${fmtFixo(q.m, 0)} kg`));
  const anti: Segmento[] = [];
  const hor: Segmento[] = [];
  t.porCarga.forEach((tau, i) => {
    if (tau !== 0) (tau > 0 ? anti : hor).push({ valor: tau, cor: COR_CARGA[i], nome: nomes[i] });
  });
  if (nc.N > 0) (nc.torque > 0 ? anti : hor).push({ valor: nc.torque, cor: COR_NORMAL, nome: 'normal do chão' });
  const somaTotal = t.soma + nc.torque;
  const presa = motor.presa.value;
  let frase: string;
  if (presa) frase = 'Tábua presa pelos calços. Compare as barras e toque em Soltar.';
  else if (nc.N > 0) frase = 'Ponta no chão: a força do chão completa o equilíbrio e a soma dos torques volta a zero.';
  else if (somaTotal === 0) frase = e.omega === 0 ? 'Soma zero: os torques se anulam e a gangorra não começa a girar.' : 'Soma zero: a gangorra mantém o giro que já tinha.';
  else frase = `Soma ${fmtTau(somaTotal)} N·m ${somaTotal > 0 ? '↺' : '↻'}: a gangorra gira e o lado ${somaTotal > 0 ? 'esquerdo' : 'direito'} desce.`;
  return (
    <div class="corpo">
      <div class="balanca-area">
        <Balanca anti={anti} horario={hor} fundo={fundo} legenda={`Torques: ${fmtTau(t.anti)} anti-horário, ${fmtTau(t.horario)} horário`} />
        <div class="legenda">
          {nomes.map((n, i) => <Chave cor={COR_CARGA[i]} texto={n} />)}
          {nc.N > 0 && <Chave cor={COR_NORMAL} texto="normal do chão" />}
        </div>
        <p class="frase" data-frase>{frase}</p>
      </div>
      <div class="lateral">
        <div class="medidas">
          {duas ? (
            <>
              <Medida simbolo="\tau_1" nome="esquerda" valor={fmtFixo(t.porCarga[0], 0)} unidade="N·m" />
              <Medida simbolo="\tau_2" nome="direita" valor={fmtFixo(t.porCarga[1], 0)} unidade="N·m" />
            </>
          ) : (
            <>
              <Medida simbolo="\tau_{\circlearrowleft}" nome="anti-horários" valor={fmtFixo(t.anti, 0)} unidade="N·m" />
              <Medida simbolo="\tau_{\circlearrowright}" nome="horários" valor={fmtFixo(t.horario, 0)} unidade="N·m" />
            </>
          )}
          <Medida simbolo="\Sigma\tau" nome="soma" valor={fmtFixo(somaTotal, 0)} unidade="N·m" destaque />
          <Medida simbolo="\varphi" nome="inclinação" valor={fmtFixo((e.phi * 180) / Math.PI, 1)} unidade="°" />
        </div>
      </div>
    </div>
  );
}

function Tentativas({ lista }: { lista: Tentativa[] }) {
  if (!lista.length) return <p class="dica-lateral">Cada abertura completa entra aqui, para comparar.</p>;
  return (
    <table class="tentativas" data-tentativas>
      <thead><tr><th>r</th><th>θ</th><th>F</th><th>tempo</th></tr></thead>
      <tbody>
        {lista.map((x) => (
          <tr><td>{fmtFixo(x.r, 2)}</td><td>{fmtFixo(x.theta, 0)}°</td><td>{fmtFixo(x.F, 1)}</td><td>{fmtFixo(x.t, 2)} s</td></tr>
        ))}
      </tbody>
    </table>
  );
}

function InstrPorta({ motor }: { motor: MotorTorque }) {
  void motor.versao.value;
  const v = motor.sessao.valores.value;
  const p = paramPorta(v);
  const tau = torquePorta(p);
  const d = bracoPorta(p);
  const e = motor.porta;
  const empurrando = motor.empurrando.value;
  const tAbriu = motor.tAbriu.value;
  const alterada = motor.alterada.value;
  const anti: Segmento[] = [
    { valor: tau, cor: COR_TORQUE_PORTA, nome: 'torque da força' },
    { valor: Math.max(0, p.F * PORTA.W - tau), cor: COR_FORCA, nome: 'o que falta para o máximo', contorno: true },
  ];
  let frase: string;
  if (tAbriu !== null) frase = alterada ? `Abriu em ${fmtFixo(tAbriu, 2)} s, mas a força mudou no meio: não entra na tabela.` : `Abriu em ${fmtFixo(tAbriu, 2)} s. Reinicie e mude r, θ ou F para comparar.`;
  else if (empurrando && tau === 0) frase = 'A força aponta para a linha da dobradiça: braço zero, torque zero. A porta não gira.';
  else if (empurrando) frase = `Empurrando… t = ${fmtFixo(e.n * 0.001, 2)} s`;
  else frase = 'Toque em Empurrar. A mão acompanha a porta, com a mesma força.';
  return (
    <div class="corpo">
      <div class="balanca-area">
        <Balanca anti={anti} horario={[]} fundo={FUNDO_P} legenda={`Torque ${fmtTau(tau)} N·m anti-horário`} />
        <div class="legenda">
          <span class="conta" data-conta>τ = F × d = {fmtFixo(p.F, 1)} N × {fmtFixo(d, 2)} m = <b>{fmtFixo(tau, 2)} N·m</b></span>
          <Chave cor={COR_FORCA} contorno texto="máximo com esta força" />
        </div>
        <p class="frase" data-frase>{frase}</p>
      </div>
      <div class="lateral">
        <div class="medidas">
          <Medida simbolo="\varphi" nome="abertura" valor={fmtFixo((e.phi * 180) / Math.PI, 0)} unidade="°" />
        </div>
        <Tentativas lista={motor.tentativas.value} />
      </div>
    </div>
  );
}

export function Instrumentos({ motor }: { motor: MotorTorque }) {
  const cena = motor.sessao.valores.value.cena;
  return (
    <section class="instr instr-torque" aria-label="Balança de torques">
      <div class="abas" role="presentation">
        <span class="titulo-instr">Balança de torques</span>
        <span class="espaco" />
        <span class="sub-instr">{cena === 'porta' ? 'porta: o torque da força em torno da dobradiça' : 'gangorra: torques em torno do apoio'}</span>
      </div>
      {cena === 'porta' ? <InstrPorta motor={motor} /> : <InstrGangorra motor={motor} />}
    </section>
  );
}
