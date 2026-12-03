/**
 * Torque — cena.
 *
 * Gangorra (vista lateral): tábua, apoio, chão, 2 a 5 cargas arrastáveis
 * (empilhadas quando se sobrepõem), pesos, braços de alavanca cotados abaixo
 * do chão (uma linha por carga) e uma seta curva por torque, partindo do alto
 * do eixo — as anti-horárias para a esquerda e as horárias para a direita,
 * emendadas uma na outra, como um cabo de guerra.
 *
 * Porta (vista de cima): dobradiça, porta, ponto de aplicação e ponta da força
 * arrastáveis, linha de ação, braço de alavanca perpendicular a ela, ângulo θ,
 * partes da força e a seta curva do torque em torno da dobradiça.
 *
 * Escalas fixas (não mudam com os parâmetros, para que comprimentos sejam
 * comparáveis entre tentativas): ESC_PESO, ESC_FORCA, ESC_TORQUE_*.
 * A cena só lê o estado do motor e escreve parâmetros (sessao.definir).
 */
import { effect } from '@preact/signals';
import { fmtFixo } from '../../nucleo/formato';
import { cores, fontes, alfa as rgba } from '../../ui/tema';
import { canvasParaBlob } from '../../ui/exportar';
import type { MotorTorque } from './motor';
import { campoPosicao, paramGangorra, paramPorta } from './definicao';
import { G, PORTA, TABUA, geometriaPorta, normalChao, torquePorta, torquesGangorra, type ParamGangorra, type TorquesGangorra } from './modelo';

/** cor de cada carga: azul, âmbar, rosa, verde-azulado, violeta */
export const COR_CARGA = [cores.serie2, cores.serie1, cores.serie3, '#33b39a', '#a487f0'] as const;
export const INDICE = ['₁', '₂', '₃', '₄', '₅'] as const;
export const COR_FORCA = cores.alerta;
export const COR_TORQUE_PORTA = cores.serie3;
export const COR_BRACO = cores.construcao;
export const COR_NORMAL = cores.neutro;

/** m de seta por N: o peso de 80 kg mede 0,85 m na cena */
const ESC_PESO = 0.85 / (80 * G);
/** m de seta por N na porta: 10 N medem 0,3 m */
const ESC_FORCA = 0.03;
/** graus de arco por N·m: gangorra 900 N·m → 90° (escala base); porta 10 N·m → 90° */
const ESC_TORQUE_G = 90 / 900;
const ESC_TORQUE_P = 90 / 10;
const ARCO_MAX = 172;

const MEIA = TABUA.L / 2;
const ESPESSURA = 0.07;

type IdAlca = `carga${number}` | 'ponto' | 'ponta';

/**
 * Fundo de escala de cada lado da gangorra (N·m): 1600 N·m, dobrado até caber o
 * maior lado. Com duas cargas cabe sempre (80 kg · g · 2 m ≈ 1570 N·m); com
 * mais, a escala só muda quando precisa, e é a mesma na balança e na cena.
 * Usa os torques na horizontal, para não mudar durante a queda.
 */
export function fundoGangorra(t0: TorquesGangorra): number {
  const maior = Math.max(t0.anti, -t0.horario);
  let f = 1600;
  while (maior > f * (1 + 1e-12)) f *= 2;
  return f;
}

/** linhas de cota necessárias: uma por carga fora do eixo, no lado mais cheio */
function linhasDeCota(p: ParamGangorra): number {
  let e = 0;
  let d = 0;
  for (const q of p.cargas) {
    if (q.x < 0) e++;
    else if (q.x > 0) d++;
  }
  return Math.max(1, e, d);
}
/** retângulo em px: x, y, largura, altura */
type Ret = [number, number, number, number];
/** rótulo com posições candidatas (centro, em px), em ordem de preferência; w é a largura do texto */
type Rotulo = { t: string; cor: string; peso?: number; tam?: number; cands: (w: number) => [number, number][] };
type Arraste = { id: IdAlca; ponteiro: number };

const rad = (g: number) => (g * Math.PI) / 180;

export class CenaTorque {
  private c: HTMLCanvasElement;
  private w = 0;
  private h = 0;
  private dpr = 1;
  private pendente = 0;
  private descartes: (() => void)[] = [];
  private arraste: Arraste | null = null;
  private realce: IdAlca | null = null;
  /** px por metro e posição (px) da origem do mundo (eixo da gangorra ou dobradiça) */
  private esc = 100;
  private ox = 0;
  private oy = 0;
  private tam = 13;
  ultimoQuadroMs = 0;

  constructor(private el: HTMLElement, private motor: MotorTorque) {
    this.c = document.createElement('canvas');
    el.appendChild(this.c);
    const ro = new ResizeObserver(() => this.medir());
    ro.observe(el);
    this.descartes.push(() => ro.disconnect());
    this.medir();
    this.descartes.push(effect(() => {
      void motor.versao.value;
      void motor.rodando.value;
      void motor.presa.value;
      void motor.empurrando.value;
      void motor.sessao.valores.value;
      if (motor.noQuadro) this.desenharAgora();
      else this.pedir();
    }));
    const on = <K extends keyof HTMLElementEventMap>(t: K, f: (e: HTMLElementEventMap[K]) => void) => {
      el.addEventListener(t, f as EventListener);
      this.descartes.push(() => el.removeEventListener(t, f as EventListener));
    };
    on('pointerdown', (e) => this.aoBaixar(e));
    on('pointermove', (e) => this.aoMover(e));
    on('pointerup', (e) => this.aoSoltar(e));
    on('pointercancel', (e) => this.aoSoltar(e));
    on('pointerleave', () => {
      if (this.realce && !this.arraste) {
        this.realce = null;
        this.el.style.cursor = 'default';
        this.pedir();
      }
    });
    on('contextmenu', (e) => e.preventDefault());
    const fs = (document as Document & { fonts?: FontFaceSet }).fonts;
    if (fs) Promise.all([fs.load('italic 16px KaTeX_Math'), fs.load('500 14px Barlow'), fs.load('13px Barlow')]).then(() => this.pedir(), () => {});
  }

  destruir() {
    cancelAnimationFrame(this.pendente);
    for (const d of this.descartes) d();
    this.c.remove();
  }

  private medir() {
    const r = this.el.getBoundingClientRect();
    this.w = Math.max(1, Math.round(r.width));
    this.h = Math.max(1, Math.round(r.height));
    this.dpr = Math.min(3, window.devicePixelRatio || 1);
    this.c.width = Math.round(this.w * this.dpr);
    this.c.height = Math.round(this.h * this.dpr);
    this.pedir();
  }

  pedir() {
    if (this.pendente) return;
    this.pendente = requestAnimationFrame(() => {
      this.pendente = 0;
      this.desenharAgora();
    });
  }

  private desenharAgora() {
    const t0 = performance.now();
    const ctx = this.c.getContext('2d')!;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    this.pintar(ctx, this.w, this.h);
    this.ultimoQuadroMs = performance.now() - t0;
  }

  // ————— geometria da tela —————

  private get cena() {
    return this.motor.sessao.valores.peek().cena as 'gangorra' | 'porta';
  }

  /**
   * Enquadra a caixa do mundo [x0, x1] × [y0, y1] deixando a faixa de cima livre
   * para o seletor de cena e a de baixo para os botões.
   */
  private layout(w: number, h: number) {
    this.tam = w < 560 ? 12 : 13.5;
    const estreita = w < 560;
    const topo = estreita ? 44 : 50;
    let base = estreita ? 52 : 60;
    // cotas dos braços: uma linha a mais por carga extra do mesmo lado
    if (this.cena === 'gangorra') base += (linhasDeCota(paramGangorra(this.motor.sessao.valores.peek())) - 1) * this.passoCota();
    const [x0, x1, y0, y1] = this.cena === 'porta' ? [-0.72, 1.42, -0.36, 1.24] : [-2.5, 2.5, -1.0, 1.12];
    this.esc = Math.max(10, Math.min((w - 20) / (x1 - x0), (h - topo - base) / (y1 - y0)));
    const sobraY = h - topo - base - (y1 - y0) * this.esc;
    this.ox = w / 2 - ((x0 + x1) / 2) * this.esc;
    this.oy = topo + Math.max(0, sobraY) / 2 + y1 * this.esc;
  }

  /** distância vertical (px) entre duas linhas de cota */
  private passoCota() {
    return 2 * this.tam + 8;
  }

  private X(x: number) {
    return this.ox + x * this.esc;
  }
  private Y(y: number) {
    return this.oy - y * this.esc;
  }

  // ————— alças (também usadas pelos testes de navegador) —————

  posicoesAlcas(): { id: IdAlca; x: number; y: number; raio?: number }[] {
    this.layout(this.w, this.h);
    const v = this.motor.sessao.valores.peek();
    if (this.cena === 'gangorra') {
      const phi = this.motor.gangorra.phi;
      const c = Math.cos(phi);
      const s = Math.sin(phi);
      return this.cargasCena(paramGangorra(v)).map((q) => ({
        id: q.id,
        ...this.centroCarga(q.x, q.lado, q.base, c, s),
        raio: (q.lado * this.esc) / 2,
      }));
    }
    const geo = geometriaPorta(paramPorta(v), this.motor.porta.phi);
    const F = v.F as number;
    return [
      { id: 'ponta', x: this.X(geo.P[0] + geo.u[0] * F * ESC_FORCA), y: this.Y(geo.P[1] + geo.u[1] * F * ESC_FORCA) },
      { id: 'ponto', x: this.X(geo.P[0]), y: this.Y(geo.P[1]) },
    ];
  }

  /** px por metro na cena visível (para os testes de navegador) */
  get escala(): number {
    this.layout(this.w, this.h);
    return this.esc;
  }

  private ladoCarga(m: number) {
    return 0.2 + 0.2 * Math.sqrt(m / 80);
  }

  /**
   * Cargas como desenhadas: lado da caixa (m) e altura da base acima da tábua
   * (m). Uma carga que se sobrepõe a uma anterior fica em cima dela; o peso
   * continua agindo no ponto x da tábua (carga pontual no modelo).
   */
  private cargasCena(p: ParamGangorra) {
    const out: { id: IdAlca; i: number; x: number; m: number; lado: number; base: number; cor: string; rot: string }[] = [];
    p.cargas.forEach((q, i) => {
      const lado = this.ladoCarga(q.m);
      let base = 0;
      for (const o of out) if (Math.abs(o.x - q.x) < (o.lado + lado) / 2 - 1e-9) base = Math.max(base, o.base + o.lado);
      out.push({ id: `carga${i + 1}`, i, x: q.x, m: q.m, lado, base, cor: COR_CARGA[i], rot: `P${INDICE[i]}` });
    });
    return out;
  }

  /** centro (px) da caixa de uma carga apoiada na tábua (ou em outra carga), na posição x ao longo dela */
  private centroCarga(x: number, lado: number, base: number, c: number, s: number) {
    const a = ESPESSURA / 2 + base + lado / 2;
    return { x: this.X(x * c - a * s), y: this.Y(x * s + a * c) };
  }

  // ————— interação —————

  private pos(e: PointerEvent) {
    const r = this.el.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  private alcaEm(x: number, y: number, toque: boolean): IdAlca | null {
    const folga = toque ? 26 : 14;
    let melhor: IdAlca | null = null;
    let dm = Infinity;
    for (const a of this.posicoesAlcas()) {
      const raio = folga + (a.raio ?? 0);
      const d = Math.hypot(x - a.x, y - a.y);
      // empate (força nula: ponta sobre o ponto) fica com a ponta, para a força poder crescer
      if (d <= raio && d < dm - 0.5) {
        dm = d;
        melhor = a.id;
      }
    }
    return melhor;
  }

  private aoBaixar(e: PointerEvent) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (this.arraste) return;
    const p = this.pos(e);
    const id = this.alcaEm(p.x, p.y, e.pointerType !== 'mouse');
    if (!id) return;
    try {
      this.el.setPointerCapture(e.pointerId);
    } catch {
      /* ponteiro sintético */
    }
    this.motor.sessao.inicioGesto();
    this.arraste = { id, ponteiro: e.pointerId };
    this.realce = id;
    this.el.style.cursor = 'grabbing';
    this.pedir();
    e.preventDefault();
  }

  private aoMover(e: PointerEvent) {
    const p = this.pos(e);
    const ar = this.arraste;
    if (!ar) {
      if (e.pointerType === 'mouse') {
        const id = this.alcaEm(p.x, p.y, false);
        if (id !== this.realce) {
          this.realce = id;
          this.el.style.cursor = id ? 'grab' : 'default';
          this.pedir();
        }
      }
      return;
    }
    if (ar.ponteiro !== e.pointerId) return;
    this.layout(this.w, this.h);
    const wx = (p.x - this.ox) / this.esc;
    const wy = (this.oy - p.y) / this.esc;
    const s = this.motor.sessao;
    const arred = (x: number, passo: number) => Number((Math.round(x / passo) * passo).toFixed(6));
    if (ar.id.startsWith('carga')) {
      // projeta o ponteiro na direção da tábua
      const phi = this.motor.gangorra.phi;
      const pos = wx * Math.cos(phi) + wy * Math.sin(phi);
      const campo = campoPosicao(Number(ar.id.slice(5)) - 1);
      s.definir({ [campo.id]: Math.min(campo.max, Math.max(campo.min, arred(campo.sinal * pos, 0.05))) });
    } else if (ar.id === 'ponto') {
      const phi = this.motor.porta.phi;
      const r = wx * Math.cos(phi) + wy * Math.sin(phi);
      s.definir({ r: Math.min(PORTA.W, Math.max(0.05, arred(r, 0.01))) });
    } else {
      const v = s.valores.peek();
      const geo = geometriaPorta(paramPorta(v), this.motor.porta.phi);
      const dx = wx - geo.P[0];
      const dy = wy - geo.P[1];
      const F = Math.min(40, Math.max(0, arred(Math.hypot(dx, dy) / ESC_FORCA, 0.5)));
      let th = Math.atan2(dy, dx) - this.motor.porta.phi;
      while (th > Math.PI) th -= 2 * Math.PI;
      while (th <= -Math.PI) th += 2 * Math.PI;
      // a força fica do lado em que a porta abre (0 … 180°)
      if (th < 0) th = th > -Math.PI / 2 ? 0 : Math.PI;
      const novo: Record<string, number> = { F };
      if (F > 0) novo.theta = Math.min(180, Math.max(0, Math.round((th * 180) / Math.PI)));
      s.definir(novo);
    }
  }

  private aoSoltar(e: PointerEvent) {
    const ar = this.arraste;
    if (!ar || ar.ponteiro !== e.pointerId) return;
    this.arraste = null;
    this.motor.sessao.fimGesto();
    if (e.pointerType !== 'mouse') this.realce = null;
    this.el.style.cursor = this.realce ? 'grab' : 'default';
    this.pedir();
  }

  // ————— primitivas de desenho —————

  private texto(ctx: CanvasRenderingContext2D, t: string, x: number, y: number, cor: string, alinhar: CanvasTextAlign = 'center', peso = 500, tam = this.tam) {
    ctx.font = `${peso} ${tam}px ${fontes.ui}`;
    ctx.textAlign = alinhar;
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4;
    ctx.strokeStyle = rgba(cores.fundo, 0.9);
    ctx.strokeText(t, x, y);
    ctx.fillStyle = cor;
    ctx.fillText(t, x, y);
  }

  /** texto sobre uma caixa escura: legível mesmo cruzando linhas */
  private etiqueta(ctx: CanvasRenderingContext2D, t: string, x: number, y: number, cor: string, peso = 600, tam = this.tam) {
    ctx.font = `${peso} ${tam}px ${fontes.ui}`;
    const w = ctx.measureText(t).width;
    ctx.fillStyle = rgba(cores.fundo, 0.86);
    ctx.fillRect(Math.round(x - w / 2 - 4), Math.round(y - tam * 0.75), Math.round(w + 8), Math.round(tam * 1.5));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = cor;
    ctx.fillText(t, x, y + 0.5);
  }

  /** seta reta em px, com cabeça proporcional à espessura */
  private seta(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, cor: string, larg = 3) {
    const L = Math.hypot(x1 - x0, y1 - y0);
    if (L < 1) return;
    const ux = (x1 - x0) / L;
    const uy = (y1 - y0) / L;
    const cab = Math.min(L * 0.6, 7 + larg * 2.2);
    const meia = cab * 0.5;
    ctx.strokeStyle = cor;
    ctx.fillStyle = cor;
    ctx.lineWidth = larg;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1 - ux * cab * 0.8, y1 - uy * cab * 0.8);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 - ux * cab - uy * meia, y1 - uy * cab + ux * meia);
    ctx.lineTo(x1 - ux * cab + uy * meia, y1 - uy * cab - ux * meia);
    ctx.closePath();
    ctx.fill();
  }

  /**
   * Seta curva em torno de (cx, cy) px, de a0 até a1 (graus no sentido
   * matemático: anti-horário positivo, como no modelo).
   */
  private arco(ctx: CanvasRenderingContext2D, cx: number, cy: number, R: number, a0: number, a1: number, cor: string, larg = 3) {
    const span = a1 - a0;
    if (Math.abs(span) < 0.5) return;
    const sentido = Math.sign(span);
    // a cabeça ocupa um comprimento fixo em px; o corpo termina antes dela
    const cab = Math.min(Math.abs(rad(span)) * R * 0.7, 8 + larg * 2);
    const aCab = a1 - sentido * ((cab / R) * 180) / Math.PI;
    ctx.strokeStyle = cor;
    ctx.fillStyle = cor;
    ctx.lineWidth = larg;
    ctx.lineCap = 'round';
    ctx.beginPath();
    // canvas tem y para baixo: ângulo matemático a ↔ ângulo de tela −a
    ctx.arc(cx, cy, R, -rad(a0), -rad(aCab), sentido > 0);
    ctx.stroke();
    const px = cx + R * Math.cos(rad(a1));
    const py = cy - R * Math.sin(rad(a1));
    // direção tangente no fim, no sentido do giro (em px)
    const tx = -Math.sin(rad(a1)) * sentido;
    const ty = -Math.cos(rad(a1)) * sentido;
    const meia = cab * 0.55;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px - tx * cab - ty * meia, py - ty * cab + tx * meia);
    ctx.lineTo(px - tx * cab + ty * meia, py - ty * cab - tx * meia);
    ctx.closePath();
    ctx.fill();
  }

  private tracejado(ctx: CanvasRenderingContext2D, pts: [number, number][], cor: string, larg = 1.2, traco = [5, 4]) {
    ctx.strokeStyle = cor;
    ctx.lineWidth = larg;
    ctx.setLineDash(traco);
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
    ctx.setLineDash([]);
  }

  private alca(ctx: CanvasRenderingContext2D, x: number, y: number, ativa: boolean) {
    ctx.beginPath();
    ctx.arc(x, y, ativa ? 9 : 6.5, 0, 2 * Math.PI);
    ctx.lineWidth = 4;
    ctx.strokeStyle = rgba(cores.fundo, 0.9);
    ctx.stroke();
    ctx.lineWidth = ativa ? 2.2 : 1.6;
    ctx.strokeStyle = cores.selecao;
    ctx.stroke();
  }

  private hachura(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.fillStyle = '#0e1319';
    ctx.fill();
    ctx.clip();
    ctx.strokeStyle = rgba(cores.gravado, 0.35);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let k = -h - 10; k < w + 10; k += 7) {
      ctx.moveTo(x + k, y + h);
      ctx.lineTo(x + k + h, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  // ————— desenho —————

  private pintar(ctx: CanvasRenderingContext2D, w: number, h: number) {
    this.layout(w, h);
    if (this.cena === 'porta') this.pintarPorta(ctx, w);
    else this.pintarGangorra(ctx, w);
  }

  private pintarGangorra(ctx: CanvasRenderingContext2D, w: number) {
    const m = this.motor;
    const p = paramGangorra(m.sessao.valores.peek());
    const e = m.gangorra;
    const phi = e.phi;
    const c = Math.cos(phi);
    const s = Math.sin(phi);
    const esc = this.esc;
    const X = (x: number) => this.X(x);
    const Y = (y: number) => this.Y(y);
    const ao = (sp: number, n = 0): [number, number] => [X(sp * c - n * s), Y(sp * s + n * c)];
    const t = torquesGangorra(p, phi);
    const tam = this.tam;

    // chão
    const yChao = Y(-TABUA.h);
    this.hachura(ctx, 0, yChao, w, Math.max(6, 0.1 * esc));
    ctx.strokeStyle = cores.gravado;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, yChao);
    ctx.lineTo(w, yChao);
    ctx.stroke();

    // linha vertical do eixo: referência dos braços
    const yCota = Y(-TABUA.h - 0.2);
    this.tracejado(ctx, [[X(0), Y(0)], [X(0), yCota + 8]], rgba(cores.texto3, 0.9), 1, [3, 4]);

    // apoio (triângulo) — o eixo fica no vértice
    ctx.beginPath();
    ctx.moveTo(X(0), Y(0));
    ctx.lineTo(X(0.3), yChao);
    ctx.lineTo(X(-0.3), yChao);
    ctx.closePath();
    ctx.fillStyle = cores.painel2;
    ctx.fill();
    ctx.strokeStyle = cores.equipamento;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // calços: seguram as pontas enquanto a tábua está presa
    if (m.presa.value) {
      for (const lado of [-1, 1]) {
        const [bx, by] = ao(lado * (MEIA - 0.12), -ESPESSURA / 2);
        const larg = 0.2 * esc;
        this.hachura(ctx, bx - larg / 2, by, larg, yChao - by);
        ctx.strokeStyle = cores.gravado;
        ctx.lineWidth = 1;
        ctx.strokeRect(bx - larg / 2, by, larg, yChao - by);
      }
    }

    // tábua
    {
      const n = ESPESSURA / 2;
      const q = [ao(-MEIA, n), ao(MEIA, n), ao(MEIA, -n), ao(-MEIA, -n)];
      ctx.beginPath();
      q.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.fillStyle = '#2a3440';
      ctx.fill();
      ctx.strokeStyle = cores.equipamento;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // marcas a cada 0,5 m, como numa régua
      ctx.strokeStyle = rgba(cores.equipamento, 0.55);
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let k = -4; k <= 4; k++) {
        if (k === 0) continue;
        const [x0, y0] = ao(k * 0.5, n);
        const [x1, y1] = ao(k * 0.5, -n * (k % 2 ? 0 : 1));
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
      }
      ctx.stroke();
    }

    // setas curvas dos torques: partem do alto do eixo, ↺ para a esquerda e ↻ para a direita;
    // as de um mesmo lado se emendam, e o arco de cada lado mede a soma
    const R = Math.max(36, 0.62 * esc);
    const kArco = (ESC_TORQUE_G * 1600) / fundoGangorra(torquesGangorra(p, 0));
    const cargas = this.cargasCena(p);
    const ponta = { anti: 90, hor: 90 };
    cargas.forEach((q) => {
      const tau = t.porCarga[q.i];
      if (tau === 0) return;
      const lado = tau > 0 ? 'anti' : 'hor';
      const a0 = ponta[lado];
      const fim = 90 + Math.sign(tau) * ARCO_MAX;
      const a1 = tau > 0 ? Math.min(fim, a0 + tau * kArco) : Math.max(fim, a0 + tau * kArco);
      ponta[lado] = a1;
      this.arco(ctx, X(0), Y(0), R, a0, a1, q.cor, 3.5);
      // rótulo no meio do trecho, se houver espaço para ele
      if (Math.abs(a1 - a0) * (Math.PI / 180) * R >= tam * 1.6) {
        const am = rad((a0 + a1) / 2);
        this.texto(ctx, `τ${INDICE[q.i]}`, X(0) + (R + 15) * Math.cos(am), Y(0) - (R + 15) * Math.sin(am), q.cor, 'center', 600);
      }
    });
    const nc = normalChao(p, phi);
    if (nc.N > 0) {
      // o torque do chão vai do lado oposto ao do peso que venceu: é desenhado mais para fora
      const span = Math.min(ARCO_MAX, Math.abs(nc.torque) * kArco) * Math.sign(nc.torque);
      const Ri = R + 12;
      this.arco(ctx, X(0), Y(0), Ri, 90, 90 + span, COR_NORMAL, 2.5);
      const af = rad(90 + span);
      this.texto(ctx, 'τ chão', X(0) + (Ri + 15) * Math.cos(af), Y(0) - (Ri + 15) * Math.sin(af), COR_NORMAL, 'center', 600);
    }

    // eixo
    ctx.beginPath();
    ctx.arc(X(0), Y(0), 4.5, 0, 2 * Math.PI);
    ctx.fillStyle = cores.fundo;
    ctx.fill();
    ctx.strokeStyle = cores.selecao;
    ctx.lineWidth = 2;
    ctx.stroke();

    // braços: uma linha de cota por carga, as mais próximas do eixo em cima,
    // para que a vertical de uma carga não cruze as cotas das mais próximas
    const linha = new Map<number, number>();
    for (const lado of [-1, 1]) {
      cargas
        .filter((q) => Math.sign(q.x) === lado)
        .sort((a, b) => Math.abs(a.x) - Math.abs(b.x) || a.i - b.i)
        .forEach((q, k) => linha.set(q.i, k));
    }
    for (const q of cargas) {
      const k = linha.get(q.i);
      if (k === undefined) continue; // sobre o eixo: braço zero
      const yc = yCota + k * this.passoCota();
      const [bx, by] = ao(q.x);
      // vertical do peso até a cota
      this.tracejado(ctx, [[bx, by], [bx, yc + 8]], rgba(q.cor, 0.7), 1, [3, 4]);
      // cota do braço de alavanca: distância horizontal entre o eixo e a vertical do peso
      ctx.strokeStyle = q.cor;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(X(0), yc);
      ctx.lineTo(bx, yc);
      ctx.moveTo(bx, yc - 5);
      ctx.lineTo(bx, yc + 5);
      ctx.stroke();
      const lado = Math.sign(q.x);
      const txt = `braço ${fmtFixo(t.bracos[q.i], 2)} m`;
      ctx.font = `500 ${tam}px ${fontes.ui}`;
      const tw = ctx.measureText(txt).width;
      // rótulo centrado na cota, sem cruzar a vertical do eixo
      let xc = (X(0) + bx) / 2;
      if (lado < 0) xc = Math.min(xc, X(0) - 8 - tw / 2);
      else xc = Math.max(xc, X(0) + 8 + tw / 2);
      xc = Math.max(6 + tw / 2, Math.min(w - 6 - tw / 2, xc));
      this.texto(ctx, txt, xc, yc + tam + 3, q.cor);
    }
    // a linha vertical do eixo desce até a última cota
    const nLinhas = linhasDeCota(p);
    if (nLinhas > 1) this.tracejado(ctx, [[X(0), yCota + 8], [X(0), yCota + (nLinhas - 1) * this.passoCota() + 8]], rgba(cores.texto3, 0.9), 1, [3, 4]);

    for (const q of cargas) {
      const a = ESPESSURA / 2 + q.base;
      const L = q.lado;
      const quad = [ao(q.x - L / 2, a), ao(q.x + L / 2, a), ao(q.x + L / 2, a + L), ao(q.x - L / 2, a + L)];
      ctx.beginPath();
      quad.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.fillStyle = rgba(q.cor, 0.28);
      ctx.fill();
      ctx.strokeStyle = q.cor;
      ctx.lineWidth = this.realce === q.id ? 2.6 : 1.6;
      ctx.stroke();
      const cc = this.centroCarga(q.x, L, q.base, c, s);
      const txt = `${fmtFixo(q.m, 0)} kg`;
      ctx.font = `600 ${tam}px ${fontes.ui}`;
      const dentro = ctx.measureText(txt).width + 6 < L * esc;
      // sem espaço dentro: acima da caixa, ou ao lado dela (para fora) se outra carga está em cima
      const coberta = cargas.some((o) => o.base > q.base && Math.abs(o.x - q.x) < (o.lado + L) / 2 - 1e-9);
      if (dentro) this.texto(ctx, txt, cc.x, cc.y, cores.texto, 'center', 600);
      else if (!coberta) this.texto(ctx, txt, cc.x, cc.y - (L * esc) / 2 - tam, cores.texto, 'center', 600);
      else {
        const fora = q.x < 0 ? -1 : 1;
        this.texto(ctx, txt, cc.x + fora * ((L * esc) / 2 + 5), cc.y, cores.texto, fora < 0 ? 'right' : 'left', 600);
      }
      if (this.realce === q.id) this.alca(ctx, cc.x, cc.y, true);
    }

    // pesos: verticais, a partir do ponto da tábua onde cada carga se apoia; as mais
    // longas primeiro, para que a de uma carga empilhada apareça por cima
    for (const q of [...cargas].sort((a, b) => b.m - a.m)) {
      const [bx, by] = ao(q.x);
      const L = q.m * G * ESC_PESO * esc;
      this.seta(ctx, bx, by, bx, by + L, q.cor, 3);
      ctx.beginPath();
      ctx.arc(bx, by, 3.5, 0, 2 * Math.PI);
      ctx.fillStyle = q.cor;
      ctx.fill();
      // rótulo para fora; a carga empilhada sobre outra põe o seu do outro lado da seta
      const fora = (q.x < 0 ? -1 : 1) * (q.base > 0 ? -1 : 1);
      this.texto(ctx, q.rot, bx + fora * 12, by + L - 6, q.cor, fora < 0 ? 'right' : 'left', 600);
    }

    // normal do chão na ponta apoiada
    if (nc.N > 0) {
      const [px] = ao(nc.lado > 0 ? -MEIA : MEIA);
      const L = nc.N * ESC_PESO * esc;
      const Lv = Math.max(L, 22);
      this.seta(ctx, px, yChao, px, yChao - Lv, COR_NORMAL, 2.5);
      // rótulo do lado de fora da ponta apoiada, longe da carga
      ctx.font = `500 ${tam}px ${fontes.ui}`;
      const tw = ctx.measureText('normal do chão').width;
      // do lado de fora da ponta apoiada, longe da carga; se não couber, do lado de dentro
      let fora = nc.lado > 0 ? -1 : 1;
      if (fora > 0 ? px + 10 + tw > w - 4 : px - 10 - tw < 4) fora = -fora;
      this.texto(ctx, 'normal do chão', px + fora * 10, yChao - Lv / 2 - (fora === (nc.lado > 0 ? -1 : 1) ? 0 : tam), COR_NORMAL, fora > 0 ? 'left' : 'right');
    }
  }

  private pintarPorta(ctx: CanvasRenderingContext2D, w: number) {
    const m = this.motor;
    const v = m.sessao.valores.peek();
    const pp = paramPorta(v);
    const phi = m.porta.phi;
    const esc = this.esc;
    const X = (x: number) => this.X(x);
    const Y = (y: number) => this.Y(y);
    const tam = this.tam;
    const geo = geometriaPorta(pp, phi);
    const c = Math.cos(phi);
    const s = Math.sin(phi);
    const ao = (sp: number, n = 0): [number, number] => [X(sp * c - n * s), Y(sp * s + n * c)];
    const W = PORTA.W;

    // paredes (vista de cima) e o vão da porta
    const esp = 0.12 * esc;
    this.hachura(ctx, 0, Y(0), X(-0.03), esp);
    this.hachura(ctx, X(W + 0.03), Y(0), w - X(W + 0.03), esp);
    ctx.strokeStyle = cores.gravado;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, Y(0));
    ctx.lineTo(X(-0.03), Y(0));
    ctx.moveTo(X(W + 0.03), Y(0));
    ctx.lineTo(w, Y(0));
    ctx.stroke();

    // arco de abertura da porta (símbolo de planta)
    ctx.strokeStyle = rgba(cores.gravado, 0.55);
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.arc(X(0), Y(0), W * esc, -Math.PI / 2, 0);
    ctx.stroke();
    ctx.setLineDash([]);

    // linha de ação da força (prolongada nos dois sentidos)
    if (pp.F > 0) {
      const L = 4;
      this.tracejado(ctx, [[X(geo.P[0] - geo.u[0] * L), Y(geo.P[1] - geo.u[1] * L)], [X(geo.P[0] + geo.u[0] * L), Y(geo.P[1] + geo.u[1] * L)]], rgba(COR_FORCA, 0.45), 1, [6, 5]);
    }

    // porta
    {
      const n = 0.022;
      const q = [ao(0, n), ao(W, n), ao(W, -n), ao(0, -n)];
      ctx.beginPath();
      q.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.fillStyle = '#2a3440';
      ctx.fill();
      ctx.strokeStyle = cores.equipamento;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // maçaneta nas duas faces, a 0,85 m
      ctx.strokeStyle = cores.equipamento;
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (const lado of [-1, 1]) {
        const [x0, y0] = ao(0.85, lado * n);
        const [x1, y1] = ao(0.85, lado * (n + 0.04));
        const [x2, y2] = ao(0.79, lado * (n + 0.04));
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.lineTo(x2, y2);
      }
      ctx.stroke();
      // marcas a cada 10 cm, como numa régua
      ctx.strokeStyle = rgba(cores.equipamento, 0.5);
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let k = 1; k < 9; k++) {
        const [x0, y0] = ao(k * 0.1, n);
        const [x1, y1] = ao(k * 0.1, k === 5 ? -n : 0);
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
      }
      ctx.stroke();
    }

    // braço de alavanca: da dobradiça, perpendicular à linha de ação
    const d = Math.hypot(geo.Q[0], geo.Q[1]);
    // lado (unitário, no mundo) em que fica o rótulo do braço; sem braço, o lado de fora da porta
    let ladoBraco: [number, number] = [s, -c];
    let rotBraco: [number, number] | null = null;
    if (pp.F > 0 && d > 1e-9) {
      ctx.strokeStyle = COR_BRACO;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([7, 4]);
      ctx.beginPath();
      ctx.moveTo(X(0), Y(0));
      ctx.lineTo(X(geo.Q[0]), Y(geo.Q[1]));
      ctx.stroke();
      ctx.setLineDash([]);
      // marca de ângulo reto em Q
      const k = Math.min(0.06, d * 0.4);
      const ux = -geo.Q[0] / d;
      const uy = -geo.Q[1] / d;
      const sx = geo.u[0];
      const sy = geo.u[1];
      // o quadradinho fica do lado do ponto de aplicação
      const lado = (geo.P[0] - geo.Q[0]) * sx + (geo.P[1] - geo.Q[1]) * sy >= 0 ? 1 : -1;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(X(geo.Q[0] + ux * k), Y(geo.Q[1] + uy * k));
      ctx.lineTo(X(geo.Q[0] + ux * k + lado * sx * k), Y(geo.Q[1] + uy * k + lado * sy * k));
      ctx.lineTo(X(geo.Q[0] + lado * sx * k), Y(geo.Q[1] + lado * sy * k));
      ctx.stroke();
      // rótulo no meio do braço, do lado oposto ao ponto de aplicação (no empate, oposto à força)
      let nx = -geo.Q[1] / d;
      let ny = geo.Q[0] / d;
      const dp = nx * geo.P[0] + ny * geo.P[1];
      if (dp > 1e-9 || (Math.abs(dp) <= 1e-9 && nx * geo.u[0] + ny * geo.u[1] > 0)) {
        nx = -nx;
        ny = -ny;
      }
      ladoBraco = [nx, ny];
      rotBraco = [X(geo.Q[0] / 2 + nx * 0.075), Y(geo.Q[1] / 2 + ny * 0.075)];
    }

    // rótulos: colocados no fim, por prioridade, cada um na primeira posição livre
    const rotulos: Rotulo[] = [];
    const kF = ESC_FORCA * esc;
    const [Px, Py] = [X(geo.P[0]), Y(geo.P[1])];
    const tipx = Px + geo.u[0] * pp.F * kF;
    const tipy = Py - geo.u[1] * pp.F * kF;
    // vetores unitários em px (y para baixo)
    const ue: [number, number] = [geo.u[0], -geo.u[1]];
    const perpE: [number, number] = [-s, -c];
    const parE: [number, number] = [c, -s];

    if (pp.F > 0) {
      const L = pp.F * kF;
      const off = Math.min(16 + tam, 10 + L * 0.2) + 6;
      rotulos.push({
        t: `F = ${fmtFixo(pp.F, 1)} N`, cor: COR_FORCA,
        cands: (w) => [
          [tipx + ue[0] * (off + w * 0.25 * Math.abs(ue[0])), tipy + ue[1] * off],
          [tipx - ue[1] * (w / 2 + 10), tipy + ue[0] * (tam + 4)],
          [tipx + ue[1] * (w / 2 + 10), tipy - ue[0] * (tam + 4)],
        ],
      });
    }

    // partes da força: perpendicular (gira) e ao longo da porta (não gira)
    const sen = Math.sin(pp.theta);
    const cos = Math.cos(pp.theta);
    if (v.componentes && pp.F > 0 && Math.abs(sen) < 0.995 && Math.abs(cos) < 0.995) {
      const Lp = geo.Fperp * kF;
      const La = geo.Fpar * kF;
      const fim = (dir: [number, number], L: number): [number, number] => [Px + dir[0] * L, Py + dir[1] * L];
      const tip = [Px + perpE[0] * Lp + parE[0] * La, Py + perpE[1] * Lp + parE[1] * La];
      const a = fim(perpE, Lp);
      const b = fim(parE, La);
      this.tracejado(ctx, [a, [tip[0], tip[1]], b], rgba(cores.texto3, 0.8), 1, [2, 3]);
      if (Math.abs(Lp) > 6) {
        this.seta(ctx, Px, Py, a[0], a[1], rgba(COR_FORCA, 0.55), 2.2);
        const sg = Math.sign(La || 1);
        rotulos.push({
          t: 'gira', cor: rgba(COR_FORCA, 0.95), peso: 600, tam: tam - 1,
          cands: (w) => [
            [a[0] - parE[0] * sg * (w / 2 + 8), a[1] - parE[1] * sg * (w / 2 + 8)],
            [a[0] + perpE[0] * (tam + 2), a[1] + perpE[1] * (tam + 2)],
            [(Px + a[0]) / 2 - parE[0] * sg * (w / 2 + 8), (Py + a[1]) / 2 - parE[1] * sg * (w / 2 + 8)],
          ],
        });
      }
      if (Math.abs(La) > 6) {
        this.seta(ctx, Px, Py, b[0], b[1], cores.texto3, 2.2);
        const o = tam + 4;
        rotulos.push({
          t: 'não gira', cor: cores.texto2, peso: 500, tam: tam - 1,
          cands: (w) => [
            [Px + parE[0] * La * 0.6 - perpE[0] * o, Py + parE[1] * La * 0.6 - perpE[1] * o],
            [b[0] + parE[0] * Math.sign(La) * (w / 2 + 6), b[1] + parE[1] * Math.sign(La) * (w / 2 + 6)],
            [Px + parE[0] * La * 0.6 - perpE[0] * 2 * o, Py + parE[1] * La * 0.6 - perpE[1] * 2 * o],
          ],
        });
      }
    }

    // ângulo θ entre a porta e a força
    if (pp.F > 0) {
      // prolongamento da porta além do ponto, para o ângulo ter os dois lados
      const [ex, ey] = ao(pp.r + 0.24);
      this.tracejado(ctx, [[Px, Py], [ex, ey]], rgba(cores.equipamento, 0.45), 1, [3, 3]);
      const Rt = Math.max(16, 0.13 * esc);
      const a0 = phi;
      const a1 = phi + pp.theta;
      ctx.strokeStyle = cores.texto2;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(Px, Py, Rt, -a0, -a1, true);
      ctx.stroke();
      const am = (a0 + a1) / 2;
      rotulos.push({
        t: `θ = ${fmtFixo(v.theta as number, 0)}°`, cor: cores.texto, peso: 500,
        cands: (w) => [0, 14, 28, 44].map((k): [number, number] => {
          const R = Rt + 6 + k + (w / 2) * Math.abs(Math.cos(am)) + (tam / 2) * Math.abs(Math.sin(am));
          return [Px + R * Math.cos(am), Py - R * Math.sin(am)];
        }),
      });
    }

    if (rotBraco) {
      const [nx, ny] = ladoBraco;
      rotulos.push({
        t: `braço d = ${fmtFixo(d, 2)} m`, cor: COR_BRACO,
        cands: () => [0.075, 0.14, 0.21].map((k): [number, number] => [X(geo.Q[0] / 2 + nx * k), Y(geo.Q[1] / 2 + ny * k)]),
      });
    }
    // r ao longo da porta, do lado oposto ao rótulo do braço
    {
      const nd: [number, number] = [-s, c];
      const sinal = nd[0] * ladoBraco[0] + nd[1] * ladoBraco[1] > 0 ? -1 : 1;
      rotulos.push({
        t: `r = ${fmtFixo(pp.r, 2)} m`, cor: cores.texto2, peso: 500,
        cands: () => [[Math.max(0.12, pp.r / 2), 0.075], [Math.max(0.12, pp.r / 2), 0.14], [Math.max(0.12, pp.r * 0.3), 0.075], [Math.max(0.12, pp.r / 2), -0.075]]
          .map(([sp, k]) => ao(sp, sinal * k)),
      });
    }

    // a força
    this.seta(ctx, Px, Py, tipx, tipy, COR_FORCA, 3.5);
    ctx.beginPath();
    ctx.arc(Px, Py, 4, 0, 2 * Math.PI);
    ctx.fillStyle = COR_FORCA;
    ctx.fill();

    // torque em torno da dobradiça; o rótulo fica abaixo da parede, sempre no mesmo lugar
    const tau = torquePorta(pp);
    const R = Math.max(22, 0.21 * esc);
    if (tau > 0) {
      const a0 = (phi * 180) / Math.PI;
      const span = Math.min(330, tau * ESC_TORQUE_P);
      this.arco(ctx, X(0), Y(0), R, a0 + 4, a0 + 4 + span, COR_TORQUE_PORTA, 3.5);
    }

    // dobradiça (o eixo)
    ctx.beginPath();
    ctx.arc(X(0), Y(0), 5, 0, 2 * Math.PI);
    ctx.fillStyle = cores.fundo;
    ctx.fill();
    ctx.strokeStyle = cores.selecao;
    ctx.lineWidth = 2;
    ctx.stroke();

    // alças
    this.alca(ctx, Px, Py, this.realce === 'ponto');
    this.alca(ctx, tipx, tipy, this.realce === 'ponta');

    const ocupados: Ret[] = [
      [Px - 10, Py - 10, 20, 20],
      [tipx - 10, tipy - 10, 20, 20],
      [X(0) - 8, Y(0) - 8, 16, 16],
    ];
    // fixos: torque e dobradiça, sobre a parede
    this.colocar(ctx, [
      { t: `τ = ${fmtFixo(tau, 2)} N·m`, cor: COR_TORQUE_PORTA, cands: () => [[X(0), Y(0) + esp + tam + 8]] },
      { t: 'dobradiça (eixo)', cor: cores.texto2, peso: 500, tam: tam - 1, cands: (w) => [[X(0) - 12 - w / 2, Y(0) + esp / 2], [X(0) - 12 - w / 2, Y(0) - tam]] },
      ...rotulos,
    ], ocupados);
  }

  /**
   * Coloca rótulos em ordem de prioridade: cada um vai para o primeiro candidato
   * que não cruza os já colocados (ou para o primeiro, se nenhum estiver livre).
   */
  private colocar(ctx: CanvasRenderingContext2D, rotulos: Rotulo[], ocupados: Ret[]) {
    const cruza = (a: Ret, b: Ret) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
    for (const r of rotulos) {
      const tam = r.tam ?? this.tam;
      ctx.font = `${r.peso ?? 600} ${tam}px ${fontes.ui}`;
      const w = ctx.measureText(r.t).width + 8;
      const h = tam * 1.5;
      const cands = r.cands(w);
      const ret = (p: [number, number]): Ret => [p[0] - w / 2, p[1] - h / 2, w, h];
      // dentro da tela (com margem) e livre
      const dentro = (q: Ret) => q[0] >= 2 && q[0] + q[2] <= this.w - 2 && q[1] >= 2 && q[1] + q[3] <= this.h - 2;
      let esc = cands.find((p) => dentro(ret(p)) && !ocupados.some((o) => cruza(ret(p), o)));
      if (!esc) esc = cands.find((p) => !ocupados.some((o) => cruza(ret(p), o))) ?? cands[0];
      ocupados.push(ret(esc));
      this.etiqueta(ctx, r.t, esc[0], esc[1], r.cor, r.peso ?? 600, tam);
    }
  }

  async exportarPNG(escala = 2): Promise<Blob> {
    const c = document.createElement('canvas');
    c.width = Math.round(this.w * escala);
    c.height = Math.round(this.h * escala);
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = cores.fundo;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.setTransform(escala, 0, 0, escala, 0, 0);
    this.pintar(ctx, this.w, this.h);
    return canvasParaBlob(c);
  }
}
