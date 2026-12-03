/**
 * Torque — testes científicos.
 *
 * Os valores esperados vêm de fórmulas escritas aqui (cinemática com
 * aceleração constante, produto vetorial), de uma quadratura independente
 * (tempo de queda da gangorra) ou de invariantes (energia, equilíbrio de
 * torques), nunca das funções de produção.
 */
import { describe, expect, it } from 'vitest';
import {
  PHI_MAX_G, estadoInicial, geometriaPorta, normalChao, passoGangorra, passoPorta, potencialGangorra,
  inerciaGangorra, torquesGangorra, type ParamGangorra, type ParamPorta,
} from '../src/experimentos/torque/modelo';
import { DT, resolver, tempoAteOChao, torque } from '../src/experimentos/torque/definicao';
import { medir } from '../src/nucleo/experimento';
import { normalizar, valoresPadrao } from '../src/nucleo/parametros';
import { codificarLink, lerLink, validar } from '../src/nucleo/estado';

const g = 9.81;
/** gangorra com a carga 1 a d₁ à esquerda e a carga 2 a d₂ à direita */
const duas = (m1: number, d1: number, m2: number, d2: number): ParamGangorra => ({ cargas: [{ m: m1, x: -d1 }, { m: m2, x: d2 }] });
const graus = (x: number) => (x * Math.PI) / 180;

/** abre a porta do repouso empurrando até o batente; devolve o instante do contato (s) */
function abrir(p: ParamPorta, dt = DT, maxPassos = 200_000): number | null {
  const e = estadoInicial();
  for (let i = 0; i < maxPassos; i++) {
    const t = passoPorta(e, p, true, dt);
    if (t !== null) return t;
  }
  return null;
}

describe('porta: τ = r·F·sen θ', () => {
  // I de uma placa de 25 kg e 0,9 m em torno de um lado: 25·0,9²/3 = 6,75 kg·m² (escrito à mão)
  const I = 6.75;

  it('abre 90° no tempo da cinemática com aceleração constante', () => {
    const p = { F: 10, r: 0.85, theta: graus(90) };
    // π/2 = ½·α·t², α = r·F/I
    const esperado = Math.sqrt((2 * (Math.PI / 2) * I) / (0.85 * 10));
    // Verlet é exato para aceleração constante e o contato é interpolado dentro do passo:
    // sobra só arredondamento (1e−9 s)
    expect(Math.abs(abrir(p)! - esperado)).toBeLessThan(1e-9);
  });

  it('dobrar a distância à dobradiça dobra o torque e divide o tempo por √2', () => {
    const perto = { F: 10, r: 0.4, theta: graus(90) };
    const longe = { F: 10, r: 0.8, theta: graus(90) };
    const sl = resolver({ ...valoresPadrao(torque.parametros), r: 0.8, F: 10, theta: 90 }, {});
    const sp = resolver({ ...valoresPadrao(torque.parametros), r: 0.4, F: 10, theta: 90 }, {});
    expect(sl.tauPorta / sp.tauPorta).toBeCloseTo(2, 12);
    // t ∝ 1/√τ: mesma porta, torque dobrado
    expect(abrir(perto)! / abrir(longe)!).toBeCloseTo(Math.SQRT2, 9);
  });

  it('força na direção da dobradiça (θ = 0° ou 180°) não gira a porta', () => {
    for (const th of [0, 180]) {
      const v = { ...valoresPadrao(torque.parametros), theta: th };
      const s = resolver(v, {});
      expect(s.tauPorta).toBe(0);
      expect(s.bracoPorta).toBe(0);
      expect(Number.isFinite(s.tAbrir)).toBe(false);
      const e = estadoInicial();
      for (let i = 0; i < 20_000; i++) passoPorta(e, s.p, true, DT);
      expect(e.phi).toBe(0);
    }
  });

  it('o torque é máximo com a força perpendicular à porta', () => {
    const tau = (th: number) => resolver({ ...valoresPadrao(torque.parametros), theta: th }, {}).tauPorta;
    for (const th of [10, 45, 89, 91, 135, 170]) expect(tau(th)).toBeLessThan(tau(90));
    // 30° e 150° têm a mesma componente perpendicular: F·sen 30° = F/2
    expect(tau(30)).toBeCloseTo(0.85 * 10 * 0.5, 12);
    expect(tau(150)).toBeCloseTo(tau(30), 12);
  });

  it('o braço desenhado é perpendicular à linha de ação e mede r·sen θ', () => {
    for (const phi of [0, 0.3, 1.2, Math.PI / 2]) {
      for (const th of [15, 30, 90, 120, 179]) {
        const p = { F: 12, r: 0.7, theta: graus(th) };
        const geo = geometriaPorta(p, phi);
        // Q está na linha de ação: (Q − P) paralelo a u  ⇔  produto vetorial nulo
        const QP = [geo.Q[0] - geo.P[0], geo.Q[1] - geo.P[1]];
        expect(Math.abs(QP[0] * geo.u[1] - QP[1] * geo.u[0])).toBeLessThan(1e-12);
        // dobradiça→Q perpendicular a u
        expect(Math.abs(geo.Q[0] * geo.u[0] + geo.Q[1] * geo.u[1])).toBeLessThan(1e-12);
        // |Q| = |P × u| = r·sen θ (a porta gira junto, o ângulo relativo não muda)
        expect(Math.hypot(geo.Q[0], geo.Q[1])).toBeCloseTo(0.7 * Math.sin(graus(th)), 12);
        // componentes: F⊥² + F∥² = F²
        expect(Math.hypot(geo.Fperp, geo.Fpar)).toBeCloseTo(12, 12);
      }
    }
  });
});

describe('gangorra: equilíbrio de rotação', () => {
  const tabua = (20 * 4.4 * 4.4) / 12; // M·L²/12 escrito à mão

  it('pesos em lados opostos têm torques de sinais opostos (↺ esquerda, ↻ direita)', () => {
    const t = torquesGangorra(duas(30, 1, 20, 2), 0);
    expect(t.porCarga[0]).toBeCloseTo(30 * g * 1, 10);
    expect(t.porCarga[1]).toBeCloseTo(-20 * g * 2, 10);
  });

  it('m₁d₁ = m₂d₂: solta na horizontal, não gira', () => {
    for (const p of [
      duas(30, 1, 20, 1.5),
      duas(40, 1.2, 20, 2.4), // 40·1,2 e 20·2,4 diferem em ponto flutuante
      duas(45, 0.35, 35, 0.45),
    ]) {
      const e = estadoInicial();
      for (let i = 0; i < 30_000; i++) passoGangorra(e, p, DT);
      expect(e.phi).toBe(0);
      expect(e.omega).toBe(0);
      expect(tempoAteOChao(p)).toBeNull();
    }
  });

  it('desequilibrada, gira para o lado de maior torque e para no chão', () => {
    const casos: [ParamGangorra, number][] = [
      [duas(30, 1, 20, 2), -1], // 30 < 40: a direita desce (↻)
      [duas(30, 1.5, 40, 1), 1], // 45 > 40: a esquerda desce (↺)
    ];
    for (const [p, lado] of casos) {
      const e = estadoInicial();
      for (let i = 0; i < 20_000; i++) passoGangorra(e, p, DT);
      expect(e.batente).toBe(lado);
      expect(e.phi).toBe(lado * PHI_MAX_G);
      // apoiada: continua parada
      const phi = e.phi;
      for (let i = 0; i < 5_000; i++) passoGangorra(e, p, DT);
      expect(e.phi).toBe(phi);
    }
  });

  it('o ângulo do chão vem da altura do eixo: sen φ_máx = h/(L/2)', () => {
    expect(Math.sin(PHI_MAX_G)).toBeCloseTo(0.6 / 2.2, 14);
  });

  it('tempo até o chão confere com a quadratura independente', () => {
    const p = duas(30, 1, 20, 2);
    // energia: ½Iω² = g·|m₁d₁ − m₂d₂|·sen φ ⇒ t = √(I/(2gk))·∫₀^φmax dφ/√(sen φ)
    const I = tabua + 30 * 1 + 20 * 4;
    const k = Math.abs(30 * 1 - 20 * 2);
    // φ = u² remove a singularidade: ∫ 2u/√(sen u²) du, Simpson com 4000 intervalos
    const U = Math.sqrt(Math.asin(0.6 / 2.2));
    const n = 4000;
    const f = (u: number) => (u === 0 ? 2 : (2 * u) / Math.sqrt(Math.sin(u * u)));
    let soma = f(0) + f(U);
    for (let i = 1; i < n; i++) soma += (i % 2 ? 4 : 2) * f((i * U) / n);
    const esperado = Math.sqrt(I / (2 * g * k)) * (soma * U) / (3 * n);
    // o contato é detectado no fim do passo: até 1 Δt (1 ms) de atraso, mais o erro de Verlet (≪ 1 ms)
    const t = tempoAteOChao(p)!;
    expect(t).toBeGreaterThanOrEqual(esperado - 1e-4);
    expect(t - esperado).toBeLessThan(1.1e-3);
  });

  it('conserva a energia durante a descida (sem atrito)', () => {
    const p = duas(25, 1.8, 50, 0.5);
    const I = tabua + 25 * 1.8 * 1.8 + 50 * 0.25;
    expect(inerciaGangorra(p)).toBeCloseTo(I, 12);
    const e = estadoInicial();
    let pior = 0;
    while (e.batente === 0) {
      passoGangorra(e, p, DT);
      if (e.batente !== 0) break;
      // energia potencial escrita aqui: altura da carga 1 = −d₁ sen φ, da carga 2 = +d₂ sen φ
      const U = g * (25 * -1.8 * Math.sin(e.phi) + 50 * 0.5 * Math.sin(e.phi));
      expect(potencialGangorra(p, e.phi)).toBeCloseTo(U, 10);
      pior = Math.max(pior, Math.abs(0.5 * I * e.omega * e.omega + U));
    }
    // Verlet com Δt = 1 ms e ω ≲ 1 rad/s: erro de energia de ordem (ωΔt)² relativo ≪ 1e−5 J
    expect(pior).toBeLessThan(1e-5);
  });

  it('apoiada no chão, a normal da ponta completa o equilíbrio de torques', () => {
    const p = duas(30, 1, 20, 2);
    const phi = -PHI_MAX_G; // a direita desceu
    const t = torquesGangorra(p, phi);
    const n = normalChao(p, phi);
    expect(n.lado).toBe(-1);
    expect(n.N).toBeGreaterThan(0);
    // normal para cima na ponta direita: r = (L/2·cos φ, L/2·sen φ), F = (0, N) ⇒ τ = r_x·N
    const tauN = 2.2 * Math.cos(phi) * n.N;
    expect(t.porCarga[0] + t.porCarga[1] + tauN).toBeCloseTo(0, 9);
    // na horizontal, ou se os pesos puxam a ponta para cima, não há normal
    expect(normalChao(p, 0).N).toBe(0);
    expect(normalChao(p, PHI_MAX_G).N).toBe(0);
  });
});

describe('gangorra com mais corpos', () => {
  const tabua = (20 * 4.4 * 4.4) / 12;

  /** tempo de queda pela energia, com I e k = |Σ m·x| escritos no teste (mesma quadratura de Simpson de cima) */
  function quadratura(I: number, k: number) {
    const U = Math.sqrt(Math.asin(0.6 / 2.2));
    const n = 4000;
    const f = (u: number) => (u === 0 ? 2 : (2 * u) / Math.sqrt(Math.sin(u * u)));
    let soma = f(0) + f(U);
    for (let i = 1; i < n; i++) soma += (i % 2 ? 4 : 2) * f((i * U) / n);
    return Math.sqrt(I / (2 * g * k)) * (soma * U) / (3 * n);
  }

  it('um terceiro corpo do lado mais leve pode equilibrar: 30·1 + 20·0,5 = 20·2', () => {
    const p: ParamGangorra = { cargas: [{ m: 30, x: -1 }, { m: 20, x: 2 }, { m: 20, x: -0.5 }] };
    const t = torquesGangorra(p, 0);
    expect(t.anti).toBeCloseTo((30 * 1 + 20 * 0.5) * g, 10);
    expect(t.horario).toBeCloseTo(-20 * 2 * g, 10);
    expect(t.soma).toBe(0);
    const e = estadoInicial();
    for (let i = 0; i < 30_000; i++) passoGangorra(e, p, DT);
    expect(e.phi).toBe(0);
    expect(e.omega).toBe(0);
  });

  it('cargas do mesmo lado somam torques do mesmo sinal', () => {
    const p: ParamGangorra = { cargas: [{ m: 10, x: -2 }, { m: 10, x: 1 }, { m: 10, x: 1.5 }, { m: 10, x: 0.5 }] };
    const t = torquesGangorra(p, 0);
    expect(t.porCarga.map((x) => Math.sign(x))).toEqual([1, -1, -1, -1]);
    expect(t.anti).toBeCloseTo(10 * g * 2, 10);
    expect(t.horario).toBeCloseTo(-10 * g * (1 + 1.5 + 0.5), 10);
    expect(t.bracos).toEqual([2, 1, 1.5, 0.5]);
  });

  it('carga sobre o eixo: braço zero, torque zero e nenhuma inércia a mais', () => {
    const sem = duas(30, 1, 20, 2);
    const com: ParamGangorra = { cargas: [...sem.cargas, { m: 80, x: 0 }] };
    const t = torquesGangorra(com, 0.1);
    expect(Object.is(t.porCarga[2], 0)).toBe(true); // +0, não −0
    expect(t.bracos[2]).toBe(0);
    expect(inerciaGangorra(com)).toBe(inerciaGangorra(sem));
    expect(tempoAteOChao(com)).toBe(tempoAteOChao(sem));
  });

  it('cinco corpos: tempo até o chão confere com a quadratura independente', () => {
    // esquerda: 30 kg a 1,5 m e 20 kg a 0,5 m; direita: 40 kg a 1 m, 10 kg a 2 m e 10 kg a 0,5 m
    const p: ParamGangorra = { cargas: [{ m: 30, x: -1.5 }, { m: 40, x: 1 }, { m: 20, x: -0.5 }, { m: 10, x: 2 }, { m: 10, x: 0.5 }] };
    const I = tabua + 30 * 2.25 + 40 * 1 + 20 * 0.25 + 10 * 4 + 10 * 0.25;
    expect(inerciaGangorra(p)).toBeCloseTo(I, 12);
    const k = Math.abs(30 * 1.5 + 20 * 0.5 - (40 * 1 + 10 * 2 + 10 * 0.5)); // 55 contra 65
    const esperado = quadratura(I, k);
    // o contato é detectado no fim do passo: até 1 Δt (1 ms) de atraso, mais o erro de Verlet (≪ 1 ms)
    const t = tempoAteOChao(p)!;
    expect(t).toBeGreaterThanOrEqual(esperado - 1e-4);
    expect(t - esperado).toBeLessThan(1.1e-3);
    // a direita (mais torque) desce
    const e = estadoInicial();
    while (e.batente === 0) passoGangorra(e, p, DT);
    expect(e.batente).toBe(-1);
  });

  it('com três corpos, a normal do chão ainda fecha o equilíbrio de torques', () => {
    const p: ParamGangorra = { cargas: [{ m: 30, x: -1 }, { m: 20, x: 2 }, { m: 25, x: -1.8 }] }; // 75 contra 40: a esquerda desce
    const phi = PHI_MAX_G;
    const n = normalChao(p, phi);
    expect(n.lado).toBe(1);
    // normal para cima na ponta esquerda: r = (−L/2·cos φ, …), F = (0, N) ⇒ τ = −(L/2)·cos φ·N
    const tauN = -2.2 * Math.cos(phi) * n.N;
    const pesos = g * Math.cos(phi) * (30 * 1 - 20 * 2 + 25 * 1.8);
    expect(pesos + tauN).toBeCloseTo(0, 9);
  });

  it('energia conservada com quatro corpos, um deles do outro lado', () => {
    const p: ParamGangorra = { cargas: [{ m: 25, x: -1.8 }, { m: 50, x: 0.5 }, { m: 15, x: 1.2 }, { m: 10, x: -0.3 }] };
    const I = tabua + 25 * 3.24 + 50 * 0.25 + 15 * 1.44 + 10 * 0.09;
    const e = estadoInicial();
    let pior = 0;
    while (e.batente === 0) {
      passoGangorra(e, p, DT);
      if (e.batente !== 0) break;
      // altura de cada carga: x·sen φ
      const U = g * Math.sin(e.phi) * (25 * -1.8 + 50 * 0.5 + 15 * 1.2 + 10 * -0.3);
      pior = Math.max(pior, Math.abs(0.5 * I * e.omega * e.omega + U));
    }
    // mesma justificativa do caso de duas cargas: (ωΔt)² relativo ≪ 1e−5 J
    expect(pior).toBeLessThan(1e-5);
  });

  it('o número de corpos escolhe quais cargas entram; a 1 fica à esquerda e a 2 à direita', () => {
    const base = { ...valoresPadrao(torque.parametros), m1: 30, d1: 1, m2: 20, d2: 2, m3: 15, x3: 0.7, m4: 35, x4: -0.4, m5: 45, x5: 1.9 };
    const dois = resolver({ ...base, corpos: 2 }, {}).g.cargas;
    expect(dois).toEqual([{ m: 30, x: -1 }, { m: 20, x: 2 }]);
    const quatro = resolver({ ...base, corpos: 4 }, {}).g.cargas;
    expect(quatro).toEqual([{ m: 30, x: -1 }, { m: 20, x: 2 }, { m: 15, x: 0.7 }, { m: 35, x: -0.4 }]);
    expect(resolver({ ...base, corpos: 5 }, {}).g.cargas).toHaveLength(5);
  });

  it('as predefinições de vários corpos perguntam o que dizem', () => {
    const val = (id: string) => ({ ...valoresPadrao(torque.parametros), ...torque.predefinicoes.find((p) => p.id === id)!.valores });
    // "um terceiro corpo": 30·1 + 20·0,5 = 20·2 → parada
    expect(resolver(val('terceiro'), {}).sentido).toBe(0);
    // "cinco corpos": 55 contra 65 → a direita desce; com a carga 5 a 0,5 m do outro lado, 60 = 60
    const cinco = val('cinco');
    expect(resolver(cinco, {}).sentido).toBe(-1);
    expect(resolver({ ...cinco, x5: -0.5 }, {}).sentido).toBe(0);
  });
});

describe('definição', () => {
  it('link → estado → mesmas medidas', () => {
    const v = normalizar(torque.parametros, { ...valoresPadrao(torque.parametros), cena: 'porta', F: 17.5, r: 0.43, theta: 63, m1: 55, d1: 0.75 }).valores;
    const lido = validar(torque, lerLink(codificarLink(torque, v, {}, null))!);
    expect(lido.valores).toEqual(v);
    expect(medir(torque, lido.valores, lido.extras)).toEqual(medir(torque, v, {}));
  });

  it('link com cinco corpos e posições negativas volta igual', () => {
    const v = normalizar(torque.parametros, { ...valoresPadrao(torque.parametros), corpos: 5, x3: -1.35, x4: 0, m5: 65, x5: -2 }).valores;
    const lido = validar(torque, lerLink(codificarLink(torque, v, {}, null))!);
    expect(lido.valores).toEqual(v);
    expect(medir(torque, lido.valores, lido.extras)).toEqual(medir(torque, v, {}));
  });

  it('link antigo, sem número de corpos, abre com duas cargas', () => {
    const lido = validar(torque, lerLink('#/torque?f=1&e=1&cena=gangorra&m1=30&d1=1&m2=20&d2=2')!);
    expect(lido.valores.corpos).toBe(2);
    expect(resolver(lido.valores, {}).g.cargas).toEqual([{ m: 30, x: -1 }, { m: 20, x: 2 }]);
  });

  it('predefinições respeitam os domínios', () => {
    for (const p of torque.predefinicoes) {
      const { avisos } = normalizar(torque.parametros, { ...valoresPadrao(torque.parametros), ...p.valores });
      expect(avisos, p.id).toEqual([]);
    }
  });
});
