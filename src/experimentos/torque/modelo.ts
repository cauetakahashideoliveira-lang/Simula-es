/**
 * Torque — modelo físico (sem DOM).
 *
 * Os dois exemplos são o mesmo sistema: um corpo rígido que só pode girar em
 * torno de um eixo fixo, com I·α = Στ. Muda quem aplica as forças.
 *
 * Convenções (valem para cena, campos, gráficos e equações):
 *  - SI no modelo (m, kg, N, rad, s). Ângulos em graus só na interface.
 *  - Plano do desenho com x para a direita e y para cima. Ângulo e torque
 *    positivos no sentido ANTI-HORÁRIO (↺); negativos no horário (↻).
 *  - Torque de uma força F aplicada no ponto r (medido a partir do eixo):
 *    τ = r_x·F_y − r_y·F_x (componente z de r × F).
 *
 * Gangorra (vista lateral, com gravidade):
 *  - tábua rígida e uniforme, de comprimento L e massa M, apoiada no meio;
 *    o eixo passa pela linha da tábua, então a tábua sozinha está em
 *    equilíbrio em qualquer ângulo (equilíbrio indiferente);
 *  - carga 1 à esquerda, a d₁ do apoio (posição s₁ = −d₁ ao longo da tábua);
 *    carga 2 à direita, a d₂ (s₂ = +d₂). Cargas pontuais sobre a linha da tábua;
 *  - φ > 0 (anti-horário) abaixa a ponta ESQUERDA. A tábua para ao tocar o
 *    chão em |φ| = φ_máx = asen(h / (L/2)); o choque não quica (ω → 0);
 *  - apoiada no chão, a força normal na ponta completa o equilíbrio.
 *
 * Porta (vista de cima, sem atrito na dobradiça):
 *  - placa uniforme de largura W e massa M, girando em torno da dobradiça:
 *    I = M·W²/3. φ = 0 é a porta fechada; ela abre no sentido anti-horário
 *    até o batente em φ = 90°, onde para;
 *  - a força F é aplicada a uma distância r da dobradiça, fazendo um ângulo θ
 *    com a porta (medido da direção dobradiça → ponta da porta, no sentido
 *    anti-horário, 0 ≤ θ ≤ 180°). Quem empurra acompanha a porta: r, θ e F
 *    ficam constantes em relação a ela, e τ = r·F·sen θ é constante.
 */

export const G = 9.81;

// ————— gangorra —————

export const TABUA = {
  /** comprimento total (m) */
  L: 4.4,
  /** massa da tábua (kg) */
  M: 20,
  /** altura do eixo acima do chão (m) */
  h: 0.6,
} as const;

/** ângulo em que uma ponta da tábua toca o chão (rad) */
export const PHI_MAX_G = Math.asin(TABUA.h / (TABUA.L / 2));

export interface ParamGangorra {
  /** massa da carga da esquerda (kg) */
  m1: number;
  /** distância da carga da esquerda ao apoio (m, ≥ 0) */
  d1: number;
  /** massa da carga da direita (kg) */
  m2: number;
  /** distância da carga da direita ao apoio (m, ≥ 0) */
  d2: number;
}

/** momento de inércia em relação ao eixo (kg·m²) */
export function inerciaGangorra(p: ParamGangorra): number {
  return (TABUA.M * TABUA.L * TABUA.L) / 12 + p.m1 * p.d1 * p.d1 + p.m2 * p.d2 * p.d2;
}

export interface TorquesGangorra {
  /** torque do peso da carga 1 (N·m, ≥ 0: anti-horário) */
  t1: number;
  /** torque do peso da carga 2 (N·m, ≤ 0: horário) */
  t2: number;
  /** soma dos torques dos pesos (N·m) */
  soma: number;
  /** braços de alavanca dos pesos: distância horizontal entre o eixo e a vertical de cada carga (m) */
  braco1: number;
  braco2: number;
}

/**
 * m₁d₁ − m₂d₂ (kg·m). Diferenças abaixo de 1e−9 do total são arredondamento de
 * ponto flutuante dos valores digitados (ex.: 40 × 1,2 contra 20 × 2,4) e valem
 * zero: cargas equilibradas dão torque resultante exatamente nulo.
 */
export function desequilibrio(p: ParamGangorra): number {
  const a = p.m1 * p.d1;
  const b = p.m2 * p.d2;
  const d = a - b;
  return Math.abs(d) <= 1e-9 * (a + b) ? 0 : d;
}

/**
 * Torques dos pesos com a tábua no ângulo φ. O peso é vertical, então o
 * braço de alavanca é a distância horizontal d·cos φ.
 */
export function torquesGangorra(p: ParamGangorra, phi: number): TorquesGangorra {
  const c = Math.cos(phi);
  const t1 = p.m1 * G * p.d1 * c;
  const t2 = -p.m2 * G * p.d2 * c;
  const soma = G * c * desequilibrio(p);
  return { t1, t2, soma, braco1: p.d1 * c, braco2: p.d2 * c };
}

/** energia potencial gravitacional das cargas, com zero na tábua horizontal (J) */
export function potencialGangorra(p: ParamGangorra, phi: number): number {
  // altura da carga 1: s₁·sen φ = −d₁ sen φ; da carga 2: +d₂ sen φ
  return G * Math.sin(phi) * (p.m2 * p.d2 - p.m1 * p.d1);
}

export interface EstadoRot {
  /** ângulo (rad) */
  phi: number;
  /** velocidade angular (rad/s) */
  omega: number;
  /** passos inteiros dados desde o último reinício: t = n·Δt */
  n: number;
  /** encostado num batente (chão da gangorra ou batente da porta) */
  batente: -1 | 0 | 1;
}

export const estadoInicial = (): EstadoRot => ({ phi: 0, omega: 0, n: 0, batente: 0 });

/**
 * Um passo de Verlet (velocidade) da gangorra solta, com o chão como batente
 * inelástico. Atualiza o estado no lugar.
 */
export function passoGangorra(e: EstadoRot, p: ParamGangorra, dt: number): void {
  const I = inerciaGangorra(p);
  const a0 = torquesGangorra(p, e.phi).soma / I;
  let phi = e.phi + e.omega * dt + 0.5 * a0 * dt * dt;
  e.n++;
  if (phi >= PHI_MAX_G || phi <= -PHI_MAX_G) {
    // tocou o chão: para (choque perfeitamente inelástico, sem quique)
    phi = phi > 0 ? PHI_MAX_G : -PHI_MAX_G;
    e.phi = phi;
    e.omega = 0;
    e.batente = phi > 0 ? 1 : -1;
    return;
  }
  const a1 = torquesGangorra(p, phi).soma / I;
  e.omega += 0.5 * (a0 + a1) * dt;
  e.phi = phi;
  e.batente = 0;
}

/**
 * Força normal do chão numa ponta da tábua, quando ela está apoiada e os pesos
 * a empurram contra o chão. Positiva para cima (N); zero se não houver contato.
 * Ponta esquerda (φ = +φ_máx): posição s = −L/2, τ_N = −(L/2)·cos φ·N.
 */
export function normalChao(p: ParamGangorra, phi: number): { N: number; lado: -1 | 0 | 1; torque: number } {
  const lado: -1 | 0 | 1 = phi >= PHI_MAX_G - 1e-12 ? 1 : phi <= -PHI_MAX_G + 1e-12 ? -1 : 0;
  if (lado === 0) return { N: 0, lado: 0, torque: 0 };
  const soma = torquesGangorra(p, phi).soma;
  // só há normal se os pesos empurram a ponta apoiada contra o chão
  if (Math.sign(soma) !== lado) return { N: 0, lado: 0, torque: 0 };
  const braco = (TABUA.L / 2) * Math.cos(phi);
  return { N: Math.abs(soma) / braco, lado, torque: -soma };
}

/** lado para onde a gangorra solta na horizontal começa a girar: +1 ↺ (esquerda desce), −1 ↻, 0 parada */
export function sentidoGangorra(p: ParamGangorra): -1 | 0 | 1 {
  const s = torquesGangorra(p, 0).soma;
  return s > 0 ? 1 : s < 0 ? -1 : 0;
}

// ————— porta —————

export const PORTA = {
  /** largura (m) */
  W: 0.9,
  /** massa (kg) */
  M: 25,
  /** abertura máxima, no batente (rad) */
  phiMax: Math.PI / 2,
} as const;

/** momento de inércia de uma placa uniforme em relação a um lado: M·W²/3 (kg·m²) */
export const INERCIA_PORTA = (PORTA.M * PORTA.W * PORTA.W) / 3;

export interface ParamPorta {
  /** módulo da força (N) */
  F: number;
  /** distância do ponto de aplicação à dobradiça (m) */
  r: number;
  /** ângulo entre a porta e a força (rad), 0 … π */
  theta: number;
}

/** sen θ com zero exato em θ = π (Math.sin(Math.PI) ≈ 1,2e−16 faria a porta abrir em ~10⁸ s) */
export function senTheta(theta: number): number {
  return Math.abs(theta - Math.PI) < 1e-12 || theta === 0 ? 0 : Math.sin(theta);
}

/** τ = r·F·sen θ (N·m) */
export function torquePorta(p: ParamPorta): number {
  return p.r * p.F * senTheta(p.theta);
}

/** braço de alavanca: distância da dobradiça à linha de ação da força, r·|sen θ| (m) */
export function bracoPorta(p: ParamPorta): number {
  return p.r * Math.abs(senTheta(p.theta));
}

/** aceleração angular enquanto a porta é empurrada (rad/s²) */
export function alfaPorta(p: ParamPorta): number {
  return torquePorta(p) / INERCIA_PORTA;
}

/**
 * Tempo para abrir do repouso até o batente com torque constante:
 * φ_máx = ½·α·t² ⇒ t = √(2·φ_máx/α). Infinito se não houver torque.
 */
export function tempoAbrirPorta(p: ParamPorta): number {
  const a = alfaPorta(p);
  return a > 0 ? Math.sqrt((2 * PORTA.phiMax) / a) : Infinity;
}

export interface GeometriaPorta {
  /** ponto de aplicação (m), com a dobradiça na origem */
  P: [number, number];
  /** direção unitária da força */
  u: [number, number];
  /** pé da perpendicular baixada da dobradiça sobre a linha de ação */
  Q: [number, number];
  /** componente da força perpendicular à porta (a que gira) e paralela (a que não gira), em N */
  Fperp: number;
  Fpar: number;
}

/** Geometria das setas com a porta aberta de φ (rad). */
export function geometriaPorta(p: ParamPorta, phi: number): GeometriaPorta {
  const P: [number, number] = [p.r * Math.cos(phi), p.r * Math.sin(phi)];
  const u: [number, number] = [Math.cos(phi + p.theta), Math.sin(phi + p.theta)];
  const proj = P[0] * u[0] + P[1] * u[1];
  const Q: [number, number] = [P[0] - proj * u[0], P[1] - proj * u[1]];
  return { P, u, Q, Fperp: p.F * senTheta(p.theta), Fpar: p.F * Math.cos(p.theta) };
}

/**
 * Um passo da porta. Empurrada, recebe torque constante; solta, segue girando
 * com a velocidade que tem (sem atrito). Para no batente (φ_máx) e não volta.
 * Com aceleração constante, Verlet é exato. Devolve o instante (s, a partir do
 * reinício) em que a porta chegou ao batente neste passo, ou null.
 */
export function passoPorta(e: EstadoRot, p: ParamPorta, empurrando: boolean, dt: number): number | null {
  if (e.batente === 1) {
    e.n++;
    return null;
  }
  const a = empurrando ? alfaPorta(p) : 0;
  const phi = e.phi + e.omega * dt + 0.5 * a * dt * dt;
  const t0 = e.n * dt;
  e.n++;
  if (phi >= PORTA.phiMax) {
    // instante exato do contato dentro do passo: φ₀ + ω₀τ + ½aτ² = φ_máx
    const resta = PORTA.phiMax - e.phi;
    let tau: number;
    if (a > 0) tau = (-e.omega + Math.sqrt(e.omega * e.omega + 2 * a * resta)) / a;
    else tau = e.omega > 0 ? resta / e.omega : dt;
    e.phi = PORTA.phiMax;
    e.omega = 0;
    e.batente = 1;
    return t0 + Math.min(dt, Math.max(0, tau));
  }
  e.phi = Math.max(0, phi);
  e.omega += a * dt;
  e.batente = 0;
  return null;
}
