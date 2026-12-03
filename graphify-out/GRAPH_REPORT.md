# Graph Report - Simula-es  (2026-12-03)

## Corpus Check
- 72 files · ~98,038 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 3, .webmanifest 1, .css 1)

## Summary
- 895 nodes · 2452 edges · 30 communities (26 shown, 4 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 88 edges (avg confidence: 0.88)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `7593e518`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- torque/definicao.ts
- optica/cena.ts
- osciladores/Vista.tsx
- analise.ts
- optica/instrumentos.tsx
- apoio.ts
- gerar_optica.py
- steps
- app.tsx
- CenaTorque
- package.json
- CenaOsc
- compilerOptions
- sessao.ts
- optica/definicao.ts
- 5. Vista — `Vista.tsx` e `cena.ts`
- medir.ts
- parametros.ts
- Estúdio de simulações: instruções para agentes
- Método, ferramentas e achados
- Sessao
- Como acrescentar um experimento
- O que foi verificado
- Estúdio de simulações
- Dados de referência independentes
- Desempenho medido
- 7. Achados
- sw.js
- ambiente.sh

## God Nodes (most connected - your core abstractions)
1. `Sessao` - 44 edges
2. `fmtFixo()` - 43 edges
3. `CenaOptica` - 40 edges
4. `CenaTorque` - 35 edges
5. `MotorTorque` - 25 edges
6. `Motor` - 22 edges
7. `CenaOsc` - 21 edges
8. `Perfil()` - 21 edges
9. `Simulacao` - 20 edges
10. `Medida()` - 20 edges

## Surprising Connections (you probably didn't know these)
- `6. graphify na prática` --references--> `CenaOptica`  [INFERRED]
  docs/metodo-e-pesquisa.md → src/experimentos/optica/cena.ts
- `1. Modelo físico — `modelo.ts`` --references--> `Simulacao`  [INFERRED]
  docs/novo-experimento.md → src/nucleo/dinamica.ts
- `Testes` --references--> `Toque`  [INFERRED]
  CLAUDE.md → e2e/apoio.ts
- `2. Definição — `definicao.ts`` --references--> `DefExperimento`  [INFERRED]
  docs/novo-experimento.md → src/nucleo/experimento.ts
- `10. Próximos passos sugeridos` --references--> `useFantasma()`  [INFERRED]
  docs/metodo-e-pesquisa.md → src/experimentos/optica/instrumentos.tsx

## Import Cycles
- None detected.

## Communities (30 total, 4 thin omitted)

### Community 0 - "torque/definicao.ts"
Cohesion: 0.06
Nodes (70): Arraste, COR_BRACO, COR_CARGA, COR_FORCA, COR_NORMAL, COR_TORQUE_PORTA, fundoGangorra(), IdAlca (+62 more)

### Community 1 - "optica/cena.ts"
Cohesion: 0.06
Nodes (32): Leque, pupilaDeU(), Solucao, Alca, Arraste, CenaOptica, IdAlca, OpcoesCena (+24 more)

### Community 2 - "osciladores/Vista.tsx"
Cohesion: 0.07
Nodes (39): configDeValores(), ConfigOsc, criarSimulacao(), extrasPadrao, observaveis, osciladores, parametros, predefinicoes (+31 more)

### Community 3 - "analise.ts"
Cohesion: 0.07
Nodes (52): B, Config, impactoNoPlano(), larguraNoPlano(), Mancha, mancha(), MAXP, MedidasAnteparo (+44 more)

### Community 4 - "optica/instrumentos.tsx"
Cohesion: 0.07
Nodes (96): preact, Perfil, perfil(), Amostra(), Contexto(), Explicacao(), v3(), Aberracao() (+88 more)

### Community 5 - "apoio.ts"
Cohesion: 0.06
Nodes (25): abrir(), alca(), arrastar(), caixaCena(), extras(), mundoParaPagina(), Ponto, tocar() (+17 more)

### Community 6 - "gerar_optica.py"
Cohesion: 0.09
Nodes (33): bissecao(), casos_de_teste(), dist_ponto_reta(), escalar(), exigir(), flecha(), impacto_por_flecha(), g() (+25 more)

### Community 7 - "steps"
Cohesion: 0.06
Nodes (38): concurrency, cancel-in-progress, group, jobs, navegador, publicar, verificar, name (+30 more)

### Community 9 - "app.tsx"
Cohesion: 0.08
Nodes (39): RFC-4180, @fontsource/barlow@5.3.0, @fontsource/barlow, acoes, App(), ativo, Barra(), convite (+31 more)

### Community 10 - "CenaTorque"
Cohesion: 0.16
Nodes (3): CenaTorque, linhasDeCota(), rad()

### Community 11 - "package.json"
Cohesion: 0.06
Nodes (40): dependencies, @fontsource/barlow-semi-condensed@5.3.0, katex@0.19.1, preact@11.2.0, @preact/signals@2.11.4, description, devDependencies, @playwright/test@1.63.0 (+32 more)

### Community 13 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, isolatedModules, jsx, jsxImportSource, lib, module, moduleResolution, noEmit (+10 more)

### Community 14 - "sessao.ts"
Cohesion: 0.19
Nodes (15): APP_ID, ArquivoEstado, codificarLink(), codVal(), EstadoValidado, FORMATO, paraArquivo(), RESERVADAS (+7 more)

### Community 15 - "optica/definicao.ts"
Cohesion: 0.13
Nodes (8): extrasPadrao, FRACAO_ABERTURA, observaveis, parametros, predefinicoes, DefExperimento, Observavel, EspecParam

### Community 17 - "5. Vista — `Vista.tsx` e `cena.ts`"
Cohesion: 0.21
Nodes (8): Regras de arquitetura, Antes de entregar, Ao criar um experimento, Ao mudar a cena, os gráficos ou o painel, Ao mudar a física de um experimento, Trabalhar no Estúdio de simulações, 5. Vista — `Vista.tsx` e `cena.ts`, mesmosValores()

### Community 19 - "medir.ts"
Cohesion: 0.19
Nodes (10): args, bruto, est, json, medidas, resto, optica, lerLink() (+2 more)

### Community 21 - "parametros.ts"
Cohesion: 0.27
Nodes (10): Base, ClasseParam, dominio(), lim(), Limite, ParamLogico, ParamNumero, ParamOpcao (+2 more)

### Community 22 - "Estúdio de simulações: instruções para agentes"
Cohesion: 0.22
Nodes (8): Ambiente (Claude Code na nuvem), Antes de abrir arquivos, Comandos, Convenções físicas, Estúdio de simulações: instruções para agentes, Publicar, Revisão visual (obrigatória depois de mudar a cena), Testes

### Community 23 - "Método, ferramentas e achados"
Cohesion: 0.20
Nodes (10): 10. Próximos passos sugeridos, 1. Estado de entrega, 2. Ambiente em que foi feito, 3. Ferramentas e para que serviram, 4. Skills, 5. Método, 6. graphify na prática, 8. Armadilhas e soluções (+2 more)

### Community 24 - "Sessao"
Cohesion: 0.19
Nodes (6): EstadoBruto, lerArquivo(), validar(), normalizar(), valoresPadrao(), Sessao

### Community 26 - "Como acrescentar um experimento"
Cohesion: 0.25
Nodes (7): 1. Modelo físico — `modelo.ts`, 2. Definição — `definicao.ts`, 3. Registrar, 4. Testes científicos — `tests/novo.test.ts`, 6. Explicação, 7. Antes de dar por pronto, Como acrescentar um experimento

### Community 27 - "O que foi verificado"
Cohesion: 0.29
Nodes (7): Bancada de óptica (`tests/optica.test.ts`), Estado e reprodução (`tests/nucleo.test.ts`, e2e), Navegador (`e2e/`, 108 testes em 3 projetos), O que foi emulação, e o que não foi testado, O que foi verificado, Osciladores acoplados (`tests/osciladores.test.ts`), Torque (`tests/torque.test.ts`)

### Community 28 - "Estúdio de simulações"
Cohesion: 0.29
Nodes (7): Estúdio de simulações, Experimentos, Mapa do código (graphify), Medir sem abrir o renderizador, Organização, Publicar, Rodar

### Community 29 - "Dados de referência independentes"
Cohesion: 0.33
Nodes (5): Como regenerar, Dados de referência independentes, Detalhes comuns, Osciladores (`gerar_osciladores.py`), Óptica (`gerar_optica.py`)

### Community 31 - "Desempenho medido"
Cohesion: 0.50
Nodes (4): Ambiente, Bancada de óptica, Desempenho medido, Osciladores acoplados

### Community 32 - "7. Achados"
Cohesion: 0.50
Nodes (4): 7. Achados, Numérica, Renderização e interação, Óptica

## Knowledge Gaps
- **1 isolated node(s):** `RFC-4180`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 255 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **4 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Sessao` connect `Sessao` to `torque/definicao.ts`, `optica/cena.ts`, `osciladores/Vista.tsx`, `optica/instrumentos.tsx`, `app.tsx`, `sessao.ts`, `optica/definicao.ts`, `5. Vista — `Vista.tsx` e `cena.ts``?**
  _High betweenness centrality (0.089) - this node is a cross-community bridge._
- **What connects `RFC-4180` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `torque/definicao.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.06323232323232324 - nodes in this community are weakly interconnected._
- **Why does `fmtFixo()` connect `optica/instrumentos.tsx` to `torque/definicao.ts`, `optica/cena.ts`, `CenaTorque`, `CenaOsc`, `medir.ts`?**
  _High betweenness centrality (0.060) - this node is a cross-community bridge._
- **Should `optica/cena.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.0559244126659857 - nodes in this community are weakly interconnected._
- **Why does `CenaOptica` connect `optica/cena.ts` to `optica/instrumentos.tsx`, `Método, ferramentas e achados`?**
  _High betweenness centrality (0.046) - this node is a cross-community bridge._
- **Should `osciladores/Vista.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06886338393187708 - nodes in this community are weakly interconnected._