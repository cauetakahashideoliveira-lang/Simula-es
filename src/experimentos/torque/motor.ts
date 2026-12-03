/**
 * Torque — motor do movimento.
 *
 * Cada cena tem seu próprio estado (ângulo, velocidade angular, passos) e o
 * motor guarda os dois: trocar de exemplo não apaga o que estava na outra cena.
 * O relógio físico avança em passos inteiros de Δt (RelogioFixo), e a cena, os
 * instrumentos e as leituras leem o mesmo estado no mesmo quadro.
 *
 * O que cada ação faz:
 *  - Soltar (gangorra): tira os calços e o tempo começa a correr do ângulo atual.
 *  - Empurrar (porta): a mão passa a aplicar a força, que acompanha a porta.
 *  - Pausar/continuar: congela e retoma do mesmo estado.
 *  - Reiniciar: tábua de volta à horizontal e segura; porta fechada, sem mão.
 *  - Mudar um parâmetro: vale a partir do próximo passo; o estado é mantido.
 *    Na porta, a tentativa em curso deixa de valer como medida de tempo.
 */
import { batch, effect, signal } from '@preact/signals';
import { RelogioFixo } from '../../nucleo/dinamica';
import type { Sessao } from '../../nucleo/sessao';
import { DT, paramGangorra, paramPorta, type NomeCena, type SolucaoTorque } from './definicao';
import { estadoInicial, passoGangorra, passoPorta, torquePorta, type EstadoRot } from './modelo';

export interface Tentativa {
  F: number;
  r: number;
  /** graus */
  theta: number;
  tau: number;
  /** tempo medido até o batente (s) */
  t: number;
}

export class MotorTorque {
  readonly relogio = new RelogioFixo(DT);
  readonly rodando = signal(false);
  /** muda a cada passo integrado (cena e leituras assinam) */
  readonly versao = signal(0);
  readonly gangorra: EstadoRot = estadoInicial();
  readonly porta: EstadoRot = estadoInicial();
  /** tábua segura pelos calços */
  readonly presa = signal(true);
  /** mão empurrando a porta */
  readonly empurrando = signal(false);
  /** a tentativa em curso teve parâmetros alterados no meio */
  readonly alterada = signal(false);
  /** últimas aberturas completas, mais recente primeiro */
  readonly tentativas = signal<Tentativa[]>([]);
  /** instante em que a porta chegou ao batente na tentativa atual */
  readonly tAbriu = signal<number | null>(null);
  noQuadro = false;
  private quadro = 0;
  private tAnterior = 0;
  private descartes: (() => void)[] = [];
  private chavePorta = '';
  private cenaAnterior: string;

  constructor(readonly sessao: Sessao<SolucaoTorque>) {
    this.chavePorta = this.chaveP();
    this.cenaAnterior = sessao.valores.peek().cena as string;
    this.descartes.push(effect(() => {
      const cena = sessao.valores.value.cena as string;
      // trocar de exemplo (seletor, predefinição, desfazer) pausa: cada cena guarda o próprio estado
      if (cena !== this.cenaAnterior) {
        this.cenaAnterior = cena;
        this.pausar();
      }
      const c = this.chaveP();
      if (c !== this.chavePorta) {
        this.chavePorta = c;
        if (this.empurrando.peek() && this.porta.batente === 0) this.alterada.value = true;
      }
      // peek: ler o contador dentro do efeito criaria um ciclo
      this.versao.value = this.versao.peek() + 1;
    }));
  }

  private chaveP() {
    const v = this.sessao.valores.peek();
    return `${v.F}|${v.r}|${v.theta}`;
  }

  get cena(): NomeCena {
    return this.sessao.valores.value.cena as NomeCena;
  }

  /** estado da cena visível */
  get estado(): EstadoRot {
    return this.cena === 'porta' ? this.porta : this.gangorra;
  }

  /** tempo desde o último Soltar/Empurrar na cena visível (s) */
  get t(): number {
    void this.versao.value;
    return this.estado.n * DT;
  }

  destruir() {
    cancelAnimationFrame(this.quadro);
    for (const d of this.descartes) d();
  }

  /** algo se move (ou se moveria) se o tempo corresse */
  private ativo(): boolean {
    if (this.cena === 'gangorra') return !this.presa.peek();
    return this.empurrando.peek() && this.porta.batente === 0;
  }

  private integrar(n: number) {
    const v = this.sessao.valores.peek();
    if (this.cena === 'gangorra') {
      if (this.presa.peek()) return;
      const p = paramGangorra(v);
      for (let i = 0; i < n; i++) passoGangorra(this.gangorra, p, DT);
    } else {
      if (!this.empurrando.peek() || this.porta.batente === 1) return;
      const p = paramPorta(v);
      for (let i = 0; i < n; i++) {
        const t = passoPorta(this.porta, p, true, DT);
        if (t !== null) {
          this.chegou(t);
          break;
        }
      }
    }
  }

  private chegou(t: number) {
    this.tAbriu.value = t;
    if (!this.alterada.peek()) {
      const v = this.sessao.valores.peek();
      const p = paramPorta(v);
      const nova: Tentativa = { F: v.F as number, r: v.r as number, theta: v.theta as number, tau: torquePorta(p), t };
      this.tentativas.value = [nova, ...this.tentativas.peek()].slice(0, 6);
    }
    // a porta parou no batente: o relógio para sozinho
    this.pausar();
  }

  tocar() {
    if (this.rodando.peek()) return;
    if (!this.ativo()) return;
    this.rodando.value = true;
    this.relogio.zerar();
    this.tAnterior = performance.now();
    const laco = (agora: number) => {
      if (!this.rodando.peek()) return;
      const dtReal = (agora - this.tAnterior) / 1000;
      this.tAnterior = agora;
      const n = this.relogio.consumir(dtReal);
      if (n > 0) {
        this.noQuadro = true;
        batch(() => {
          this.integrar(n);
          this.versao.value++;
        });
        this.noQuadro = false;
      }
      if (this.rodando.peek()) this.quadro = requestAnimationFrame(laco);
    };
    this.quadro = requestAnimationFrame(laco);
  }

  pausar() {
    if (!this.rodando.peek()) return;
    this.rodando.value = false;
    cancelAnimationFrame(this.quadro);
  }

  alternar() {
    if (this.rodando.peek()) this.pausar();
    else if (this.ativo()) this.tocar();
    else this.acao();
  }

  /** Avança n passos, pausado (inspeção quadro a quadro). */
  passo(n: number) {
    this.pausar();
    this.integrar(n);
    this.versao.value++;
  }

  /** Ação principal da cena: Soltar a gangorra ou Empurrar a porta. */
  acao() {
    if (this.cena === 'gangorra') {
      if (!this.presa.peek()) return;
      this.gangorra.n = 0;
      this.presa.value = false;
    } else {
      if (this.empurrando.peek() || this.porta.batente === 1) return;
      Object.assign(this.porta, estadoInicial(), { phi: this.porta.phi, omega: this.porta.omega });
      this.tAbriu.value = null;
      this.alterada.value = this.porta.phi !== 0 || this.porta.omega !== 0;
      this.empurrando.value = true;
    }
    this.versao.value++;
    this.tocar();
  }

  /** Volta a cena visível ao começo: tábua horizontal e segura, porta fechada. */
  reiniciar() {
    this.pausar();
    if (this.cena === 'gangorra') {
      Object.assign(this.gangorra, estadoInicial());
      this.presa.value = true;
    } else {
      Object.assign(this.porta, estadoInicial());
      this.empurrando.value = false;
      this.alterada.value = false;
      this.tAbriu.value = null;
    }
    this.versao.value++;
  }

  /** Troca de exemplo: pausa; cada cena guarda o próprio estado. */
  trocarCena(c: NomeCena) {
    this.pausar();
    this.sessao.definir({ cena: c });
  }

  /** Volta as duas cenas ao começo (ao aplicar uma predefinição). A tabela de tentativas é mantida. */
  reiniciarTudo() {
    this.pausar();
    Object.assign(this.gangorra, estadoInicial());
    Object.assign(this.porta, estadoInicial());
    this.presa.value = true;
    this.empurrando.value = false;
    this.alterada.value = false;
    this.tAbriu.value = null;
    this.versao.value++;
  }
}
