/**
 * Torque — vista (cena + balança de torques + painel).
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { PropsVista, ConjuntoDados } from '../registro';
import type { Sessao } from '../../nucleo/sessao';
import { fmtFixo } from '../../nucleo/formato';
import { Icone, Param, Secao, Segmentado } from '../../ui/componentes';
import { csv } from '../../ui/exportar';
import { CenaTorque } from './cena';
import { MotorTorque } from './motor';
import { Instrumentos } from './instrumentos';
import { Explicacao } from './explicacao';
import { paramGangorra, paramPorta, type NomeCena, type SolucaoTorque } from './definicao';
import { bracoPorta, torquePorta, torquesGangorra } from './modelo';

type S = Sessao<SolucaoTorque>;

function conjuntos(s: S, motor: MotorTorque): ConjuntoDados[] {
  return [
    {
      id: 'tentativas',
      titulo: 'Aberturas da porta registradas',
      gerar() {
        const l = [...motor.tentativas.peek()].reverse();
        return csv(
          [
            'Estúdio de simulações — Torque (porta)',
            `estado: ${location.origin + location.pathname + s.link()}`,
            'porta de 0,9 m e 25 kg, partindo fechada e em repouso; tempo até abrir 90°',
          ],
          [
            { nome: 'F', unidade: 'N', valores: Float64Array.from(l, (x) => x.F) },
            { nome: 'r', unidade: 'm', valores: Float64Array.from(l, (x) => x.r) },
            { nome: 'theta', unidade: 'grau', valores: Float64Array.from(l, (x) => x.theta) },
            { nome: 'tau', unidade: 'N·m', valores: Float64Array.from(l, (x) => x.tau) },
            { nome: 't_abrir', unidade: 's', valores: Float64Array.from(l, (x) => x.t) },
          ],
        );
      },
    },
  ];
}

/** Resumo para leitores de tela, atualizado só com o relógio parado. */
function Descricao({ motor }: { motor: MotorTorque }) {
  void motor.versao.value;
  if (motor.rodando.value) return <p class="sr-only" aria-live="polite">Movimento em andamento.</p>;
  const v = motor.sessao.valores.value;
  let txt: string;
  if (v.cena === 'porta') {
    const p = paramPorta(v);
    txt = `Porta vista de cima, aberta ${fmtFixo((motor.porta.phi * 180) / Math.PI, 0)}°. Força de ${fmtFixo(p.F, 1)} N a ${fmtFixo(p.r, 2)} m da dobradiça, a ${fmtFixo(v.theta as number, 0)}° da porta. Braço de alavanca ${fmtFixo(bracoPorta(p), 2)} m, torque ${fmtFixo(torquePorta(p), 2)} N·m.`;
  } else {
    const p = paramGangorra(v);
    const t = torquesGangorra(p, motor.gangorra.phi);
    const cargas = p.cargas.map((q, i) => {
      const onde = q.x === 0 ? 'sobre o apoio' : `a ${fmtFixo(Math.abs(q.x), 2)} m à ${q.x < 0 ? 'esquerda' : 'direita'}`;
      const giro = t.porCarga[i] > 0 ? 'anti-horário' : t.porCarga[i] < 0 ? 'horário' : '';
      return `carga ${i + 1}, ${fmtFixo(q.m, 0)} kg ${onde}, torque ${fmtFixo(Math.abs(t.porCarga[i]), 0)} N·m${giro ? ' ' + giro : ''}`;
    });
    txt = `Gangorra ${motor.presa.value ? 'presa' : 'solta'}, inclinada ${fmtFixo((motor.gangorra.phi * 180) / Math.PI, 1)}°, com ${p.cargas.length} corpos: ${cargas.join('; ')}.`;
  }
  return <p class="sr-only" aria-live="polite" id="descricao-cena-torque">{txt}</p>;
}

function Transporte({ motor }: { motor: MotorTorque }) {
  void motor.versao.value;
  const rodando = motor.rodando.value;
  const porta = motor.sessao.valores.value.cena === 'porta';
  const e = porta ? motor.porta : motor.gangorra;
  const livre = porta ? motor.empurrando.value : !motor.presa.value;
  const podeAcao = porta ? !motor.empurrando.value && motor.porta.batente === 0 : motor.presa.value;
  const nomeAcao = porta ? 'Empurrar' : 'Soltar';
  return (
    <div class="transporte" onPointerDown={(ev) => ev.stopPropagation()}>
      <button class="btn" aria-label="Reiniciar" title="Reiniciar (R)" onClick={() => motor.reiniciar()}><Icone.restaurar /></button>
      {podeAcao ? (
        <button class="btn principal acao" data-acao onClick={() => motor.acao()}>{nomeAcao}</button>
      ) : (
        <button class="btn principal" aria-label={rodando ? 'Pausar' : 'Continuar'} title="Pausar ou continuar (Espaço)" disabled={!rodando && !livre} onClick={() => motor.alternar()}>
          {rodando ? <Icone.pausar /> : <Icone.tocar />}
        </button>
      )}
      <span class="tempo" data-tempo>{fmtFixo(livre ? e.n * 0.001 : 0, 2)} <span class="un">s</span></span>
    </div>
  );
}

function SeletorCena({ motor, convite }: { motor: MotorTorque; convite: PropsVista['convite'] }) {
  const c = motor.sessao.valores.value.cena as NomeCena;
  return (
    <div class="seletor-cena" onPointerDown={(e) => e.stopPropagation()}>
      <Segmentado<NomeCena>
        rotulo="Exemplo"
        valor={c}
        opcoes={[{ valor: 'gangorra', rotulo: 'Gangorra' }, { valor: 'porta', rotulo: 'Porta' }]}
        onMudar={(x) => {
          // o convite da predefinição fala da outra cena
          convite.value = null;
          motor.trocarCena(x);
        }}
      />
    </div>
  );
}

function Painel({ sessao, motor }: { sessao: S; motor: MotorTorque }) {
  const [aba, setAba] = useState<'controles' | 'explicar'>('controles');
  const cena = sessao.valores.value.cena as NomeCena;
  const corpos = sessao.valores.value.corpos as number;
  return (
    <aside class="painel">
      <div class="abas" role="tablist">
        <button role="tab" aria-selected={aba === 'controles'} onClick={() => setAba('controles')}>{cena === 'porta' ? 'Porta' : 'Gangorra'}</button>
        <button role="tab" aria-selected={aba === 'explicar'} onClick={() => setAba('explicar')}>Explicação</button>
      </div>
      <div class="rolagem">
        {aba === 'explicar' ? (
          <Explicacao motor={motor} />
        ) : cena === 'porta' ? (
          <>
            {sessao.avisos.value.length > 0 && <div class="aviso">{sessao.avisos.value[0].mensagem}</div>}
            <Secao titulo="Onde e como empurrar" classe="muda o torque">
              <div class="dica-painel">Arraste o ponto laranja ao longo da porta e a ponta da seta na cena, ou ajuste aqui.</div>
              <Param sessao={sessao} id="r" dica />
              <Param sessao={sessao} id="theta" dica />
              <Param sessao={sessao} id="F" />
            </Secao>
            <Secao titulo="Desenho" classe="não altera a física">
              <Param sessao={sessao} id="componentes" dica />
            </Secao>
          </>
        ) : (
          <>
            {sessao.avisos.value.length > 0 && <div class="aviso">{sessao.avisos.value[0].mensagem}</div>}
            <Secao titulo="Corpos sobre a tábua">
              <div class="corpos" data-corpos>
                <Segmentado<string>
                  rotulo="Número de corpos"
                  valor={String(corpos)}
                  opcoes={[2, 3, 4, 5].map((n) => ({ valor: String(n), rotulo: String(n) }))}
                  onMudar={(x) => sessao.definir({ corpos: Number(x) })}
                />
              </div>
            </Secao>
            <Secao titulo="Carga 1, à esquerda" classe="azul">
              <Param sessao={sessao} id="m1" />
              <Param sessao={sessao} id="d1" />
            </Secao>
            <Secao titulo="Carga 2, à direita" classe="âmbar">
              <Param sessao={sessao} id="m2" />
              <Param sessao={sessao} id="d2" />
            </Secao>
            {[3, 4, 5].filter((k) => k <= corpos).map((k) => (
              <Secao titulo={`Carga ${k}`} classe={['rosa', 'verde', 'violeta'][k - 3]}>
                <Param sessao={sessao} id={`m${k}`} />
                <Param sessao={sessao} id={`x${k}`} dica={k === 3} />
              </Secao>
            ))}
            <div class="dica-painel solta">Arraste as cargas pela tábua na cena. As distâncias andam de 5 em 5 cm.</div>
          </>
        )}
      </div>
    </aside>
  );
}

export default function VistaTorque({ sessao, acoes, convite }: PropsVista<SolucaoTorque>) {
  const refCena = useRef<HTMLDivElement>(null);
  const [motor, setMotor] = useState<MotorTorque | null>(null);

  useEffect(() => {
    const m = new MotorTorque(sessao);
    const c = new CenaTorque(refCena.current!, m);
    setMotor(m);
    acoes.value = { exportarPNG: () => c.exportarPNG(), dados: () => conjuntos(sessao, m) };
    (window as any).__estudio = { cena: c, sessao, motor: m };
    return () => {
      m.pausar();
      m.destruir();
      c.destruir();
      acoes.value = {};
    };
  }, [sessao]);

  useEffect(() => {
    if (!motor) return;
    const tecla = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement | null;
      if (alvo && /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(alvo.tagName)) return;
      if (e.ctrlKey || e.metaKey) return;
      switch (e.key) {
        case ' ':
          motor.alternar();
          break;
        case 'ArrowRight':
        case '.':
          motor.passo(e.shiftKey ? 100 : 10);
          break;
        case 'r':
        case 'R':
        case 'Home':
          motor.reiniciar();
          break;
        default:
          return;
      }
      e.preventDefault();
    };
    window.addEventListener('keydown', tecla);
    const vis = () => document.hidden && motor.pausar();
    document.addEventListener('visibilitychange', vis);
    return () => {
      window.removeEventListener('keydown', tecla);
      document.removeEventListener('visibilitychange', vis);
    };
  }, [motor]);

  // uma predefinição prepara uma investigação nova: as duas cenas voltam ao começo
  const cv = convite.value;
  useEffect(() => {
    if (motor && cv) motor.reiniciarTudo();
  }, [motor, cv]);

  return (
    <div class="exp exp-torque">
      <div class="cena" ref={refCena} aria-describedby="descricao-cena-torque" onPointerDown={() => { if (convite.peek()) convite.value = null; }}>
        {cv && (
          <div class="convite" role="status" onPointerDown={(e) => e.stopPropagation()}>
            <div><b>{cv.titulo}</b>{cv.texto}</div>
            <button aria-label="Fechar" onClick={(e) => { e.stopPropagation(); convite.value = null; }}>×</button>
          </div>
        )}
        {motor && <SeletorCena motor={motor} convite={convite} />}
        {motor && <Transporte motor={motor} />}
        {motor && <Descricao motor={motor} />}
      </div>
      {motor ? <Instrumentos motor={motor} /> : <section class="instr" />}
      {motor ? <Painel sessao={sessao} motor={motor} /> : <aside class="painel" />}
    </div>
  );
}
