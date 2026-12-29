<div align="center">

# Ars Magna — Llull, Lavinheta & Kircher

### *Add-on combinatório para Minecraft: Bedrock Edition*

<p>
  <a href="LICENSE"><img src="https://img.shields.io/badge/Licen%C3%A7a-GPLv3-blue.svg?style=flat-square" alt="Licença GPLv3" /></a>
  <img src="https://img.shields.io/badge/Minecraft-Bedrock_1.21%2B-brightgreen.svg?style=flat-square" alt="Minecraft Bedrock" />
  <img src="https://img.shields.io/badge/TypeScript-Strict-3178C6.svg?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Feiti%C3%A7os-819_%C3%BAnicos-gold.svg?style=flat-square" alt="819 feitiços únicos" />
  <a href="https://github.com/nicolasdpm/ars-magna-bedrock/actions/workflows/ci.yml"><img src="https://github.com/nicolasdpm/ars-magna-bedrock/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="https://github.com/nicolasdpm/ars-magna-bedrock/discussions"><img src="https://img.shields.io/badge/Discuss%C3%B5es-Abertas-purple.svg?style=flat-square" alt="Discussões Abertas" /></a>
</p>

<p>
  <em>"Omnis reducitur ad unum."</em>
</p>

</div>

---

## Sobre o Projeto

Este repositório é a versão aberta do add-on **Ars Magna** para Minecraft Bedrock, inspirado na arte combinatória de **Raimundo Lúlio**, nos comentários de **Bernardus de Lavinheta** e nas tabelas e máquinas conceituais de **Athanasius Kircher**.

A ideia é simples: **publicar o código para que possamos melhorá-lo juntos e transformá-lo em um grande mod luliano completo.**

Se você é:
- **Estudante de filosofia** — ajude a revisar a coerência doutrinária, as Árvores da Ciência, os nomes latinos/portugueses e novas propostas combinatórias nas [Discussões](https://github.com/nicolasdpm/ars-magna-bedrock/discussions);
- **Programador(a)** — ajude a aprimorar a arquitetura TypeScript, a performance, as partículas em Molang, a interface nativa e os testes via Pull Requests;
- **Gamer** — jogue, teste no Survival, aponte bugs, sugira melhorias de usabilidade e ajude a equilibrar o mod.

Todo mundo é bem-vindo para opinar, discutir e enviar commits — cada alteração é revisada antes de entrar na branch `main`.

---

## O que o Add-on já tem (v3.1.2)

- **Motor combinatório determinístico (819 feitiços, cada um com código e efeito próprios):**
  - 9 Dignidades da **Figura A** (`B–K`, sem `J`);
  - 9 Princípios Relativos da **Figura T** (ordem intercalada autêntica: triângulos `BCD`, `EFG`, `HIK`);
  - 72 câmaras polarizadas (*in recto* / *in obliquo*) da **Figura III**;
  - 729 tríades completas dos 9 Ábacos da **Figura IV**;
  - Na Figura IV, a 1ª letra diz **o que** o feitiço faz (o princípio), a 2ª **de que modo** (a relação) e a 3ª **em quê ou por meio de quê** (o sujeito); inverter a câmara é fazer outra coisa com a mesma ideia;
  - **16 Árvores da Ciência**, **100 Formas**, **Ciclo Elemental de 24h**, **Escala dos Seres**, **Matriz Moral 9×9** e **39 Sinergias Magnas**.
- **Arsenal Hermético (18 itens com receitas e lore):**
  - Núcleo: *Astrolábio Lulliano*, *Códice de Kircher*, *Cajado de Foco*, *Espelho Diáfano (Lente Epistemológica)*, *Regula Artis* e *Cristal de Quintessência*;
  - Equipamentos e utilitários: *Capa de Levitação* (Elytra consagrada com dreno de mana em tempo real e suporte a voo nativo), *Coroa das Dignidades*, *Grevas da Escala*, *Botas da Quinta Essência*, *Lâmina Catóptrica*, *Martelo do Athanor*, *Alabarda Magnética*, *Lira da Musurgia*, *Picareta do Filósofo*, *Machado Silvestre*, *Relógio de Chronos* e *Cálice da Transmutação*.
- **Interface nativa & performance GPU:**
  - Barra de Mana nativa em JSON UI e cartão da Lente Epistemológica;
  - **36 emissores de partículas em Molang puro na GPU** (um único disparo por conjuração, sem loops pesados de 1 tick);
  - Persistência de grimório e configurações via `DynamicProperties` com bitset compacto.

---

## Como Instalar

1. Acesse a aba [**Releases**](https://github.com/nicolasdpm/ars-magna-bedrock/releases) e baixe o arquivo `ArsLulliana_Kircher.mcaddon`.
2. Abra o arquivo `.mcaddon` no **Minecraft: Bedrock Edition** para importar o Behavior Pack e o Resource Pack.
3. No seu mundo, ative ambos os pacotes (Behavior Pack + Resource Pack).
   - *Nota sobre a Capa de Levitação:* o voo planar com Elytra funciona normalmente no Survival sem opções extras. Para habilitar o voo em pé nativo (`mayfly`) no Survival, a própria engine do Bedrock exige **Cheats** e **Recursos Educacionais** ativados nas opções do mundo.

---

## Como Contribuir e Enviar Commits

1. **Ideias e dúvidas:** abra um tópico em [**Discussões**](https://github.com/nicolasdpm/ars-magna-bedrock/discussions).
2. **Bugs e sugestões estruturadas:** use os modelos em [**Issues**](https://github.com/nicolasdpm/ars-magna-bedrock/issues).
3. **Código e conteúdo:** faça um **Fork**, crie uma branch descritiva, faça seus commits e abra um **Pull Request** contra `main`. Todo PR passa pela verificação automática (CI) e por revisão manual antes de ser aplicado.

Veja os detalhes em [**CONTRIBUTING.md**](CONTRIBUTING.md).

---

## Desenvolvimento Local

Pré-requisitos: Node.js 20+ (recomendado 22) e npm.

```bash
git clone https://github.com/nicolasdpm/ars-magna-bedrock.git
cd ars-magna-bedrock
npm install
npm run verify
```

### Comandos úteis

| Comando | Função |
| :--- | :--- |
| `npm run assets` | Gera manifests, receitas, itens, texturas, UI e partículas Molang |
| `npm run typecheck` | Verifica tipagem estrita (`tsc --noEmit` em `src/` e `tests/`) |
| `npm run lint` | Checa estilo e regras com Biome |
| `npm run format` | Formata `src/`, `tests/` e `tools/` com Biome |
| `npm test` | Executa a suíte de testes Vitest |
| `npm run build` | Compila `BP/scripts/main.js`, valida assets e empacota `.mcaddon` |
| `npm run verify` | Executa a pipeline completa acima |

### Estrutura do repositório

- `src/domain/` — Cânone puro de Lúlio, Lavinheta e Kircher (zero dependências do Minecraft)
- `src/engine/` — Motor combinatório, sistema de foco/mana e configuração do mundo
- `src/spells/` — Os 819 feitiços, um por um: nome, texto, razão das letras, custo e o código do efeito, escrito só com o vocabulário de `src/domain/arcana.ts`
- `src/persistence/` — Serialização do grimório e preferências em `DynamicProperties`
- `src/runtime/` — Ponte isolada para `@minecraft/server`, partículas GPU e execução dos efeitos
- `src/ui/` — Menus `@minecraft/server-ui`
- `BP/` e `RP/` — Behavior Pack e Resource Pack
- `tools/` — Geradores de assets, validador e empacotador `.mcaddon`
- `tests/` — Testes unitários e de integridade (Vitest). `arcanaSim.ts` é um mundo simulado em que todo feitiço roda; `spellScenes.ts` guarda a cena de cada feitiço que só age numa situação

---

## Licença (GPLv3) e Diretrizes de Uso

Este projeto é distribuído sob a [**GNU General Public License v3.0 (GPL-3.0-only)**](LICENSE) — consulte também o arquivo [**NOTICE**](NOTICE).

Em resumo:
- **Copyleft forte:** qualquer modificação, fork ou obra derivada **deve permanecer integralmente aberta sob a GPLv3**, disponibilizando o código-fonte completo, preservando os avisos de autoria e licença originais, e indicando claramente as modificações feitas.
- **Modpacks e republicações:** não é autorizada a inclusão deste add-on em modpacks de terceiros nem sua republicação em sites agregadores sem autorização prévia do autor.

---

<div align="center">
  <p>Mantido por <strong>Nicolas</strong> (<em><a href="https://github.com/nicolasdpm">Puer Reductionis Terminorum</a></em>)</p>
</div>
