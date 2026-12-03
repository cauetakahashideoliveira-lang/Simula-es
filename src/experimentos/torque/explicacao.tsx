/**
 * Torque — camada de explicação, com as equações avaliadas no estado atual.
 */
import { Tex, texNum } from '../../ui/componentes';
import { fmtFixo } from '../../nucleo/formato';
import type { MotorTorque } from './motor';
import { paramGangorra, paramPorta } from './definicao';
import { G, INERCIA_PORTA, PHI_MAX_G, PORTA, TABUA, bracoPorta, inerciaGangorra, tempoAbrirPorta, torquePorta, torquesGangorra } from './modelo';

function Agora({ motor }: { motor: MotorTorque }) {
  void motor.versao.value;
  const v = motor.sessao.valores.value;
  if (v.cena === 'porta') {
    const p = paramPorta(v);
    const tau = torquePorta(p);
    const t = tempoAbrirPorta(p);
    return (
      <div class="contexto">
        <h3>A porta agora</h3>
        <p>
          Só a parte da força perpendicular à porta a faz girar. O braço de alavanca <Tex t="d" /> é a distância da
          dobradiça até a linha da força:
        </p>
        <Tex bloco t={`d=r\\,\\sin\\theta=${texNum(p.r, 2)}\\times\\sin ${texNum(v.theta as number, 0)}^\\circ=${texNum(bracoPorta(p), 3)}\\ \\text{m}`} />
        <Tex bloco t={`\\tau=F\\,d=${texNum(p.F, 1)}\\times${texNum(bracoPorta(p), 3)}=${texNum(tau, 3)}\\ \\text{N·m}`} />
        {tau > 0 ? (
          <>
            <p>O torque acelera a rotação da porta, que resiste a girar conforme seu momento de inércia <Tex t="I" />:</p>
            <Tex bloco t={`\\alpha=\\frac{\\tau}{I}=\\frac{${texNum(tau, 3)}}{${texNum(INERCIA_PORTA, 2)}}=${texNum(tau / INERCIA_PORTA, 3)}\\ \\text{rad/s}^2,\\qquad t_{90}=\\sqrt{\\frac{2\\cdot\\pi/2}{\\alpha}}=${texNum(t, 2)}\\ \\text{s}`} />
          </>
        ) : (
          <p>Com torque nulo a porta não gira, por maior que seja a força.</p>
        )}
      </div>
    );
  }
  const p = paramGangorra(v);
  const t = torquesGangorra(p, 0);
  const duas = p.cargas.length === 2;
  return (
    <div class="contexto">
      <h3>A gangorra agora</h3>
      <p>
        Na horizontal, o braço de cada peso é a própria distância da carga ao apoio
        {duas ? '' : <> (<Tex t="d_k=|x_k|" />)</>}. À esquerda o peso gira no sentido anti-horário (+), à direita no
        horário (−):
      </p>
      <Tex bloco t="\tau_k=\pm\, m_k\, g\, d_k" />
      {p.cargas.map((q, i) => {
        const k = i + 1;
        if (q.x === 0) return <p>Carga {k} sobre o eixo: braço zero, <Tex t={`\\tau_${k}=0`} />.</p>;
        const sinal = q.x < 0 ? '' : '-';
        return (
          <Tex bloco t={`\\tau_${k}=${sinal}${texNum(q.m, 0)}\\times${texNum(G, 2)}\\times${texNum(Math.abs(q.x), 2)}=${texNum(t.porCarga[i], 1)}\\ \\text{N·m}`} />
        );
      })}
      <Tex bloco t={`\\Sigma\\tau=${texNum(t.soma, 1)}\\ \\text{N·m}`} />
      <Tex bloco t={`\\alpha_0=\\frac{\\Sigma\\tau}{I}=\\frac{${texNum(t.soma, 1)}}{${texNum(inerciaGangorra(p), 1)}}=${texNum(t.soma / inerciaGangorra(p), 3)}\\ \\text{rad/s}^2`} />
      <p>
        {t.soma === 0
          ? duas
            ? 'Os torques se anulam: m₁d₁ = m₂d₂. Solta, a gangorra não começa a girar.'
            : 'Os torques se anulam: a soma dos anti-horários iguala a dos horários. Solta, a gangorra não começa a girar.'
          : `Os torques não se anulam: solta, a gangorra gira e o lado ${t.soma > 0 ? 'esquerdo' : 'direito'} desce até tocar o chão.`}
      </p>
    </div>
  );
}

export function Explicacao({ motor }: { motor: MotorTorque }) {
  return (
    <div class="explica">
      <Agora motor={motor} />

      <h3>O que é torque</h3>
      <p>
        Torque mede o quanto uma força faz um corpo girar em torno de um eixo. Depende de três coisas: do tamanho da
        força, de quão longe do eixo ela é aplicada e da sua direção. Tudo isso cabe num produto:
      </p>
      <Tex bloco t="\tau=F\,d=r\,F\,\sin\theta" />
      <p>
        <Tex t="d" /> é o <b>braço de alavanca</b>: a menor distância entre o eixo e a linha que passa pela força. Uma
        força cuja linha passa pelo eixo tem braço zero e não gira nada; é por isso que a força do apoio da gangorra e a
        da dobradiça nunca aparecem na balança de torques.
      </p>
      <p>
        Um corpo que pode girar segue <Tex t="\Sigma\tau=I\,\alpha" />, o equivalente de <Tex t="\Sigma F=m\,a" /> para
        rotações. Se os torques se anulam, a rotação não muda: o corpo parado continua parado.
      </p>

      <h3>O que está sendo simulado</h3>
      <p>
        <b>Gangorra.</b> Tábua rígida e uniforme de {fmtFixo(TABUA.L, 1)} m e {TABUA.M} kg, apoiada no
        meio, com o eixo {fmtFixo(TABUA.h, 1)} m acima do chão, com 2 a 5 cargas. Cada carga é tratada como
        um ponto sobre a linha da tábua; caixas que se sobrepõem são desenhadas empilhadas, mas o peso de cada uma
        age no ponto da tábua logo abaixo dela. Inclinada de <Tex t="\varphi" />, o peso continua vertical e o braço encolhe para{' '}
        <Tex t="d\cos\varphi" />, igual para os dois lados: uma gangorra equilibrada fica parada em qualquer inclinação.
        A ponta para ao tocar o chão, em <Tex t={`\\varphi=${texNum((PHI_MAX_G * 180) / Math.PI, 1)}^\\circ`} />, sem quicar.
      </p>
      <Tex bloco t={`I=\\tfrac{1}{12}ML^2+\\sum_k m_k x_k^2`} />
      <Tex bloco t={`I\\ddot\\varphi=-g\\cos\\varphi\\sum_k m_k x_k`} />
      <p>
        <b>Porta.</b> Placa uniforme de {fmtFixo(PORTA.W, 1)} m e {PORTA.M} kg vista de cima, sem atrito
        na dobradiça: <Tex t={`I=\\tfrac13 MW^2=${texNum(INERCIA_PORTA, 2)}\\ \\text{kg·m}^2`} />. Quem empurra acompanha
        a porta, mantendo <Tex t="F" />, <Tex t="r" /> e <Tex t="\theta" /> em relação a ela; o torque é constante e a
        porta acelera até o batente, a 90°.
      </p>
      <p>
        O movimento é integrado com passo fixo de 1 ms (Verlet). Na porta, com torque constante, o método é exato e o
        instante do batente é interpolado dentro do passo.
      </p>

      <h3>Símbolos e convenção de sinais</h3>
      <table>
        <tbody>
          <tr><td><Tex t="\tau" /></td><td>torque, em N·m; <b>positivo no sentido anti-horário</b> (↺), negativo no horário (↻).</td></tr>
          <tr><td><Tex t="F" /></td><td>força aplicada, em N.</td></tr>
          <tr><td><Tex t="r" /></td><td>distância do eixo ao ponto onde a força é aplicada.</td></tr>
          <tr><td><Tex t="\theta" /></td><td>ângulo entre a porta (da dobradiça para a ponta) e a força.</td></tr>
          <tr><td><Tex t="d" /></td><td>braço de alavanca: distância do eixo à linha de ação da força.</td></tr>
          <tr><td><Tex t="m_1,\ d_1" /></td><td>massa e distância ao apoio da carga da esquerda (azul).</td></tr>
          <tr><td><Tex t="m_2,\ d_2" /></td><td>massa e distância ao apoio da carga da direita (âmbar).</td></tr>
          <tr><td><Tex t="m_k,\ x_k" /></td><td>cargas 3 a 5: massa e posição na tábua a partir do apoio, <b>negativa à esquerda</b>. Para as cargas 1 e 2, <Tex t="x_1=-d_1" /> e <Tex t="x_2=d_2" />.</td></tr>
          <tr><td><Tex t="\varphi" /></td><td>inclinação da tábua ou abertura da porta; positiva no sentido anti-horário.</td></tr>
          <tr><td><Tex t="I,\ \alpha" /></td><td>momento de inércia e aceleração angular.</td></tr>
          <tr><td><Tex t="g" /></td><td>{fmtFixo(G, 2)} m/s².</td></tr>
        </tbody>
      </table>

      <h3>Gestos</h3>
      <ul>
        <li>Gangorra: escolha de 2 a 5 corpos no painel e arraste cada carga ao longo da tábua; as cargas 3 a 5 podem passar para o outro lado do apoio. <b>Soltar</b> tira os calços.</li>
        <li>Porta: arraste o ponto laranja ao longo da porta e a ponta da seta para mudar direção e tamanho da força. <b>Empurrar</b> aplica a força.</li>
        <li><span class="chave">Espaço</span> pausa e continua; <span class="chave">R</span> reinicia a cena.</li>
      </ul>
    </div>
  );
}
