import { expect, test, type Page } from '@playwright/test';
import { arrastar, valores, vigiarErros } from './apoio';

async function abrirTorque(page: Page, hash: string) {
  await page.goto(`./${hash}`);
  await page.waitForFunction(() => !!(window as any).__estudio?.motor && (window as any).__estudio.sessao.def.id === 'torque');
  await page.waitForTimeout(200);
  // fecha o convite da primeira predefinição, se houver
  await page.evaluate(() => (document.querySelector('.convite button') as HTMLElement | null)?.click());
}

const estado = (page: Page) =>
  page.evaluate(() => {
    const { motor } = (window as any).__estudio;
    return {
      phiG: motor.gangorra.phi as number,
      omegaG: motor.gangorra.omega as number,
      batenteG: motor.gangorra.batente as number,
      phiP: motor.porta.phi as number,
      batenteP: motor.porta.batente as number,
      presa: motor.presa.value as boolean,
      rodando: motor.rodando.value as boolean,
      tAbriu: motor.tAbriu.value as number | null,
      tentativas: motor.tentativas.value.length as number,
    };
  });

async function alca(page: Page, id: string) {
  const b = (await page.locator('.cena').boundingBox())!;
  const a = await page.evaluate((id) => (window as any).__estudio.cena.posicoesAlcas().find((x: any) => x.id === id), id);
  return { x: b.x + a.x, y: b.y + a.y };
}

test.describe('torque', () => {
  test('gangorra desequilibrada: Soltar faz o lado de maior torque descer até o chão', async ({ page }) => {
    const erros = vigiarErros(page);
    await abrirTorque(page, '#/torque?f=1&e=1&cena=gangorra&m1=30&d1=1&m2=20&d2=2');
    expect((await estado(page)).presa).toBe(true);
    await page.locator('[data-acao]').click();
    // 20 kg a 2 m vence 30 kg a 1 m: gira no sentido horário (φ < 0) e para no chão
    await expect.poll(async () => (await estado(page)).batenteG, { timeout: 10_000 }).toBe(-1);
    const e = await estado(page);
    expect(e.phiG).toBeLessThan(-0.27);
    await expect(page.locator('[data-frase]')).toContainText('chão');
    expect(erros).toEqual([]);
  });

  test('arrastar a carga até m₁d₁ = m₂d₂ equilibra: solta, a gangorra não gira', async ({ page, hasTouch }) => {
    await abrirTorque(page, '#/torque?f=1&e=1&cena=gangorra&m1=30&d1=1&m2=20&d2=2');
    const esc = await page.evaluate(() => (window as any).__estudio.cena.escala);
    const p = await alca(page, 'carga2');
    // de 2,0 m para 1,5 m: 30·1 = 20·1,5
    await arrastar(page, !!hasTouch, p, { x: p.x - 0.5 * esc, y: p.y }, 10);
    expect((await valores(page)).d2).toBeCloseTo(1.5, 10);
    // o arrasto é uma única entrada de desfazer
    await page.evaluate(() => (window as any).__estudio.sessao.desfazer());
    expect((await valores(page)).d2).toBe(2);
    await page.evaluate(() => (window as any).__estudio.sessao.refazer());
    expect((await valores(page)).d2).toBeCloseTo(1.5, 10);
    await page.locator('[data-acao]').click();
    await page.waitForTimeout(800);
    const e = await estado(page);
    expect(e.presa).toBe(false);
    expect(e.phiG).toBe(0);
    expect(e.omegaG).toBe(0);
    await expect(page.locator('[data-frase]')).toContainText('não começa a girar');
  });

  test('três corpos: a carga 3 atravessa o apoio e equilibra a gangorra', async ({ page, hasTouch }) => {
    // 30 kg a 1 m contra 20 kg a 2 m; a carga 3 (20 kg) espera fora da tábua até ser escolhida
    await abrirTorque(page, '#/torque?f=1&e=1&cena=gangorra&m1=30&d1=1&m2=20&d2=2&m3=20&x3=0.5');
    expect(await page.evaluate(() => (window as any).__estudio.cena.posicoesAlcas().length)).toBe(2);
    await page.locator('[data-corpos]').getByRole('button', { name: '3' }).click();
    expect((await valores(page)).corpos).toBe(3);
    expect(await page.evaluate(() => (window as any).__estudio.cena.posicoesAlcas().length)).toBe(3);
    // à direita, ela soma: 40 + 10 contra 30
    await expect(page.locator('.legenda')).toContainText('P₃ · 20 kg');
    const esc = await page.evaluate(() => (window as any).__estudio.cena.escala);
    const p = await alca(page, 'carga3');
    // de +0,5 m para −0,5 m: 30·1 + 20·0,5 = 20·2
    await arrastar(page, !!hasTouch, p, { x: p.x - 1.0 * esc, y: p.y }, 16);
    expect((await valores(page)).x3).toBeCloseTo(-0.5, 10);
    await page.evaluate(() => (window as any).__estudio.sessao.desfazer());
    expect((await valores(page)).x3).toBe(0.5);
    await page.evaluate(() => (window as any).__estudio.sessao.refazer());
    await page.locator('[data-acao]').click();
    await page.waitForTimeout(800);
    const e = await estado(page);
    expect(e.presa).toBe(false);
    expect(e.phiG).toBe(0);
    await expect(page.locator('[data-frase]')).toContainText('não começa a girar');
  });

  test('pausar congela a gangorra no meio da descida; continuar retoma do mesmo ponto', async ({ page }) => {
    await abrirTorque(page, '#/torque?f=1&e=1&cena=gangorra&m1=40&d1=1.1&m2=40&d2=1');
    await page.locator('[data-acao]').click();
    await expect.poll(async () => Math.abs((await estado(page)).phiG), { timeout: 10_000 }).toBeGreaterThan(0.02);
    await page.getByRole('button', { name: 'Pausar' }).click();
    const a = await estado(page);
    expect(a.batenteG).toBe(0);
    await page.waitForTimeout(400);
    const b = await estado(page);
    expect(b.phiG).toBe(a.phiG);
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expect.poll(async () => (await estado(page)).phiG, { timeout: 10_000 }).toBeGreaterThan(a.phiG);
  });

  test('porta: dobrar r com a mesma força divide o tempo de abertura por √2', async ({ page }) => {
    await abrirTorque(page, '#/torque?f=1&e=1&cena=porta&F=10&r=0.8&theta=90');
    await page.locator('[data-acao]').click();
    await expect.poll(async () => (await estado(page)).tAbriu, { timeout: 15_000 }).not.toBeNull();
    const longe = (await estado(page)).tAbriu!;
    // analítico: t = √(2·(π/2)·I/(rF)), I = 25·0,9²/3 = 6,75 kg·m²
    expect(longe).toBeCloseTo(Math.sqrt((Math.PI * 6.75) / 8), 6);
    await page.getByRole('button', { name: 'Reiniciar' }).click();
    await page.locator('#p-torque-r').fill('0,4');
    await page.locator('#p-torque-r').press('Enter');
    await page.locator('[data-acao]').click();
    await expect.poll(async () => (await estado(page)).tAbriu, { timeout: 15_000 }).not.toBeNull();
    const perto = (await estado(page)).tAbriu!;
    expect(perto / longe).toBeCloseTo(Math.SQRT2, 6);
    await expect(page.locator('[data-tentativas] tbody tr')).toHaveCount(2);
  });

  test('força apontada para a dobradiça (θ = 0°) não abre a porta', async ({ page }) => {
    await abrirTorque(page, '#/torque?f=1&e=1&cena=porta&F=30&r=0.85&theta=0');
    await page.locator('[data-acao]').click();
    await page.waitForTimeout(600);
    expect((await estado(page)).phiP).toBe(0);
    await expect(page.locator('[data-frase]')).toContainText('torque zero');
  });

  test('arrastar a ponta da seta muda direção e tamanho; arrastar o ponto muda r', async ({ page, hasTouch }) => {
    await abrirTorque(page, '#/torque?f=1&e=1&cena=porta&F=10&r=0.85&theta=90');
    const esc = await page.evaluate(() => (window as any).__estudio.cena.escala);
    const ponta = await alca(page, 'ponta');
    const ponto = await alca(page, 'ponto');
    // leva a ponta para 45° com a porta (porta fechada, ao longo de +x)
    const L = ponta.y - ponto.y;
    await arrastar(page, !!hasTouch, ponta, { x: ponto.x + Math.abs(L) * Math.SQRT1_2 * 2, y: ponto.y - Math.abs(L) * Math.SQRT1_2 * 2 }, 10);
    let v = await valores(page);
    expect(v.theta).toBe(45);
    expect(v.F).toBeCloseTo(20, 0);
    const p2 = await alca(page, 'ponto');
    await arrastar(page, !!hasTouch, p2, { x: p2.x - 0.4 * esc, y: p2.y }, 10);
    v = await valores(page);
    expect(v.r).toBeCloseTo(0.45, 2);
    // o braço mostrado segue r·sen θ
    await expect(page.locator('[data-conta]')).toContainText('0,32 m');
  });

  test('trocar de exemplo guarda o estado de cada cena', async ({ page }) => {
    await abrirTorque(page, '#/torque?f=1&e=1&cena=gangorra&m1=30&d1=1&m2=20&d2=2');
    await page.locator('[data-acao]').click();
    await expect.poll(async () => (await estado(page)).batenteG, { timeout: 10_000 }).toBe(-1);
    await page.locator('.seletor-cena').getByRole('button', { name: 'Porta' }).click();
    expect((await estado(page)).phiP).toBe(0);
    await expect(page.locator('[data-acao]')).toHaveText('Empurrar');
    await page.locator('.seletor-cena').getByRole('button', { name: 'Gangorra' }).click();
    const e = await estado(page);
    expect(e.batenteG).toBe(-1);
    expect(e.presa).toBe(false);
  });
});
