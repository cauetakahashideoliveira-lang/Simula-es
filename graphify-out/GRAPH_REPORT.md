# Graph Report - Simula-es  (2026-12-03)

## Corpus Check
- 72 files · ~94,984 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 3, .webmanifest 1, .css 1)

## Summary
- 884 nodes · 2428 edges · 35 communities (31 shown, 4 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 88 edges (avg confidence: 0.88)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `51047f54`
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
- componentes.tsx
- app.tsx
- CenaTorque
- package.json
- CenaOsc
- compilerOptions
- sessao.ts
- optica/definicao.ts
- Sessao
- 5. Vista — `Vista.tsx` e `cena.ts`
- preact
- medir.ts
- scripts
- parametros.ts
- Estúdio de simulações: instruções para agentes
- Método, ferramentas e achados
- normalizar
- registro.ts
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
4. `CenaTorque` - 33 edges
5. `MotorTorque` - 25 edges
6. `Motor` - 22 edges
7. `Perfil()` - 21 edges
8. `CenaOsc` - 21 edges
9. `Simulacao` - 20 edges
10. `Medida()` - 20 edges

## Surprising Connections (you probably didn't know these)
- `Testes` --references--> `Toque`  [INFERRED]
  CLAUDE.md → e2e/apoio.ts
- `6. graphify na prática` --references--> `CenaOptica`  [INFERRED]
  docs/metodo-e-pesquisa.md → src/experimentos/optica/cena.ts
- `10. Próximos passos sugeridos` --references--> `useFantasma()`  [INFERRED]
  docs/metodo-e-pesquisa.md → src/experimentos/optica/instrumentos.tsx
- `1. Modelo físico — `modelo.ts`` --references--> `Simulacao`  [INFERRED]
  docs/novo-experimento.md → src/nucleo/dinamica.ts
- `2. Definição — `definicao.ts`` --references--> `DefExperimento`  [INFERRED]
  docs/novo-experimento.md → src/nucleo/experimento.ts

## Import Cycles
- None detected.

## Communities (35 total, 4 thin omitted)

### Community 0 - "torque/definicao.ts"
Cohesion: 0.07
Nodes (65): Arraste, COR_BRACO, COR_CARGA, COR_FORCA, COR_NORMAL, COR_TORQUE_PORTA, IdAlca, Ret (+57 more)

### Community 1 - "optica/cena.ts"
Cohesion: 0.06
Nodes (29): Leque, Solucao, Alca, Arraste, CenaOptica, IdAlca, OpcoesCena, configDeValores() (+21 more)

### Community 2 - "osciladores/Vista.tsx"
Cohesion: 0.06
Nodes (48): configDeValores(), ConfigOsc, criarSimulacao(), extrasPadrao, observaveis, osciladores, parametros, predefinicoes (+40 more)

### Community 3 - "analise.ts"
Cohesion: 0.06
Nodes (54): B, Config, impactoNoPlano(), larguraNoPlano(), Mancha, mancha(), MAXP, MedidasAnteparo (+46 more)

### Community 4 - "optica/instrumentos.tsx"
Cohesion: 0.12
Nodes (56): pupilaDeU(), Aberracao(), cacheFantasma, ControleJanela(), Instrumentos(), LegendaFantasma(), Mancha(), Perfil() (+48 more)

### Community 5 - "apoio.ts"
Cohesion: 0.06
Nodes (25): abrir(), alca(), arrastar(), caixaCena(), extras(), mundoParaPagina(), Ponto, tocar() (+17 more)

### Community 6 - "gerar_optica.py"
Cohesion: 0.09
Nodes (33): bissecao(), casos_de_teste(), dist_ponto_reta(), escalar(), exigir(), flecha(), impacto_por_flecha(), g() (+25 more)

### Community 7 - "steps"
Cohesion: 0.06
Nodes (38): concurrency, cancel-in-progress, group, jobs, navegador, publicar, verificar, name (+30 more)

### Community 8 - "componentes.tsx"
Cohesion: 0.12
Nodes (32): 6. Explicação, perfil(), Amostra(), Contexto(), Explicacao(), v3(), INSTRUMENTOS, cruzamentoEsferaAnalitico() (+24 more)

### Community 9 - "app.tsx"
Cohesion: 0.13
Nodes (29): RFC-4180, acoes, App(), ativo, Barra(), convite, dizer(), Guardados() (+21 more)

### Community 10 - "CenaTorque"
Cohesion: 0.17
Nodes (3): CenaTorque, rad(), geometriaPorta()

### Community 11 - "package.json"
Cohesion: 0.12
Nodes (21): description, devDependencies, @playwright/test@1.63.0, @preact/preset-vite@2.10.6, tsx@4.23.15, @types/katex@0.16.8, @types/node@26.6.6, typescript@7.0.2 (+13 more)

### Community 13 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, isolatedModules, jsx, jsxImportSource, lib, module, moduleResolution, noEmit (+10 more)

### Community 14 - "sessao.ts"
Cohesion: 0.22
Nodes (14): APP_ID, ArquivoEstado, codificarLink(), codVal(), EstadoValidado, FORMATO, paraArquivo(), RESERVADAS (+6 more)

### Community 15 - "optica/definicao.ts"
Cohesion: 0.17
Nodes (10): extrasPadrao, FRACAO_ABERTURA, observaveis, optica, parametros, predefinicoes, Medida, medir() (+2 more)

### Community 16 - "Sessao"
Cohesion: 0.17
Nodes (4): 8. Armadilhas e soluções, DefExperimento, EspecParam, Sessao

### Community 17 - "5. Vista — `Vista.tsx` e `cena.ts`"
Cohesion: 0.21
Nodes (8): Regras de arquitetura, Antes de entregar, Ao criar um experimento, Ao mudar a cena, os gráficos ou o painel, Ao mudar a física de um experimento, Trabalhar no Estúdio de simulações, 5. Vista — `Vista.tsx` e `cena.ts`, mesmosValores()

### Community 18 - "preact"
Cohesion: 0.20
Nodes (10): dependencies, @fontsource/barlow@5.3.0, @fontsource/barlow-semi-condensed@5.3.0, katex@0.19.1, preact@11.2.0, @fontsource/barlow, @fontsource/barlow-semi-condensed, katex (+2 more)

### Community 19 - "medir.ts"
Cohesion: 0.20
Nodes (9): args, bruto, est, json, medidas, resto, EstadoBruto, lerLink() (+1 more)

### Community 20 - "scripts"
Cohesion: 0.18
Nodes (11): scripts, build, desempenho, dev, grafo, medir, preview, test (+3 more)

### Community 21 - "parametros.ts"
Cohesion: 0.27
Nodes (10): Base, ClasseParam, dominio(), lim(), Limite, ParamLogico, ParamNumero, ParamOpcao (+2 more)

### Community 22 - "Estúdio de simulações: instruções para agentes"
Cohesion: 0.22
Nodes (8): Ambiente (Claude Code na nuvem), Antes de abrir arquivos, Comandos, Convenções físicas, Estúdio de simulações: instruções para agentes, Publicar, Revisão visual (obrigatória depois de mudar a cena), Testes

### Community 23 - "Método, ferramentas e achados"
Cohesion: 0.22
Nodes (9): 10. Próximos passos sugeridos, 1. Estado de entrega, 2. Ambiente em que foi feito, 3. Ferramentas e para que serviram, 4. Skills, 5. Método, 6. graphify na prática, 9. Como retomar numa sessão nova (+1 more)

### Community 24 - "normalizar"
Cohesion: 0.31
Nodes (3): lerArquivo(), normalizar(), valoresPadrao()

### Community 25 - "registro.ts"
Cohesion: 0.25
Nodes (6): @preact/signals@2.11.4, @preact/signals, Acoes, ConjuntoDados, PropsVista, vistas

### Community 26 - "Como acrescentar um experimento"
Cohesion: 0.29
Nodes (6): 1. Modelo físico — `modelo.ts`, 2. Definição — `definicao.ts`, 3. Registrar, 4. Testes científicos — `tests/novo.test.ts`, 7. Antes de dar por pronto, Como acrescentar um experimento

### Community 27 - "O que foi verificado"
Cohesion: 0.29
Nodes (7): Bancada de óptica (`tests/optica.test.ts`), Estado e reprodução (`tests/nucleo.test.ts`, e2e), Navegador (`e2e/`, 105 testes em 3 projetos), O que foi emulação, e o que não foi testado, O que foi verificado, Osciladores acoplados (`tests/osciladores.test.ts`), Torque (`tests/torque.test.ts`)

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
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 250 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **4 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Sessao` connect `Sessao` to `torque/definicao.ts`, `optica/cena.ts`, `osciladores/Vista.tsx`, `optica/instrumentos.tsx`, `componentes.tsx`, `app.tsx`, `sessao.ts`, `5. Vista — `Vista.tsx` e `cena.ts``, `medir.ts`, `normalizar`, `registro.ts`?**
  _High betweenness centrality (0.090) - this node is a cross-community bridge._
- **What connects `RFC-4180` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `torque/definicao.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.0729312762973352 - nodes in this community are weakly interconnected._
- **Why does `fmtFixo()` connect `torque/definicao.ts` to `optica/cena.ts`, `osciladores/Vista.tsx`, `optica/instrumentos.tsx`, `componentes.tsx`, `CenaTorque`, `CenaOsc`, `optica/definicao.ts`?**
  _High betweenness centrality (0.060) - this node is a cross-community bridge._
- **Should `optica/cena.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05910364145658263 - nodes in this community are weakly interconnected._
- **Why does `CenaOptica` connect `optica/cena.ts` to `componentes.tsx`, `Método, ferramentas e achados`?**
  _High betweenness centrality (0.047) - this node is a cross-community bridge._
- **Should `osciladores/Vista.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06282271944922548 - nodes in this community are weakly interconnected._