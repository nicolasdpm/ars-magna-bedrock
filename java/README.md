# Ars Magna para Minecraft Java Edition

**Versão 0.1.0-alpha** · Minecraft 1.21.1 · NeoForge 21.1.269 · Java 21

Port independente do [Ars Magna Bedrock 3.2.0 de Nicolas](https://github.com/nicolasdpm/ars-magna-bedrock/tree/fe7702d3b54c7d550c40449ef001c64d9ab51b60). O mod usa o motor original de feitiços e uma implementação nova da integração com Minecraft Java.

## Instalação

Para obter o JAR a partir deste repositório, siga a seção [Compilação](#compilação).

1. Crie uma instância de Minecraft Java 1.21.1 com NeoForge 21.1.269. No Prism Launcher, escolha **Adicionar instância**, selecione a versão do Minecraft e marque **NeoForge**.
2. Com a instância fechada, coloque apenas `ars-magna-0.1.0-alpha.jar` na pasta `mods` dessa instância. No Prism, também é possível usar **Editar → Mods → Adicionar arquivo**. A biblioteca Rhino já está incluída.
3. Inicie a instância com Java 21. A versão foi testada com NeoForge 21.1.269. O pacote exige a linha 21.1 a partir dessa versão.
4. Experimente primeiro em um mundo novo. Para usar em rede, instale o mesmo arquivo no servidor e nos clientes. Faça uma cópia de segurança antes de abrir um mundo importante, pois há feitiços que alteram blocos e inventários.

## Primeira conjuração

No Criativo, abra a aba **Ars Magna** e pegue o **Cajado de Foco Hermético**. Se preferir e tiver permissão, use `/give @s ars_magna:focus_wand`.

1. Pressione **G** para abrir o grimório. Pesquise `BCE`, escolha **Asas do Anjo** e clique em **Selecionar**.
2. Em uma área aberta, segure o cajado na mão principal e use o botão direito ou **V**. A magia dá impulso para cima e queda lenta. O indicador de mana e recarga fica no canto superior esquerdo.
3. Agache e use o cajado para inverter a magia. O efeito da versão inversa aparece no grimório, no botão **Original / Inversa**.
4. Experimente `BBB` para proteger um círculo ou `BBC` perto de mortos-vivos. Algumas câmaras exigem um alvo ou uma condição específica. Leia **Efeito** antes de conjurar.

## Sobrevivência

Na bancada, cada grupo de três caracteres corresponde a uma linha de cima para baixo. O ponto indica um espaço vazio.

| Objeto | Grade de fabricação |
|---|---|
| Dois cristais de Quintessência | `.P.` · `AQA` · `.L.` |
| Cajado de Foco | `.AC` · `.SO` · `S..` |
| Astrolábio Lulliano | `OLO` · `QCQ` · `OLO` |
| Códice de Kircher | `OCO` · `ABA` · `OLO` |

**P** é pó de pedra luminosa, **A** é fragmento de ametista, **Q** é quartzo do Nether e **L** é lápis-lazúli. **C** é cristal de Quintessência, **S** é graveto, **O** é barra de ouro e **B** é livro.

Os 18 itens têm receitas. Consulte o livro de receitas e as dicas de cada item. Consumir um cristal restaura até 45 de mana.

## Grimório e artefatos

- **Códice de Kircher** abre a lista. Busque por código, nome, elemento, árvore ou efeito. A estrela filtra favoritos e a marca de verificação filtra descobertas. A roda do mouse percorre a lista ou o texto do estudo, conforme a posição do cursor.
- **Astrolábio** permite combinar três letras da Figura IV, de fora para dentro. Use **Lista** para consultar as outras figuras. Na Figura III, a inversão troca a ordem das letras.
- **Atalhos** permite gravar uma magia com Shift e clique. Um clique simples seleciona a magia gravada. Também é possível configurar oito teclas em **Opções → Controles → Ars Magna**.
- **Espelho Diáfano** inspeciona criaturas e blocos. Agache ao usar para ler a classificação na Escala dos Seres.
- **Regula Artis** exibe as regras. Operadores podem alternar dificuldade, alteração do terreno e modo de mana. Os modos oferecem regeneração natural, regeneração ao agachar, uso de cristais ou mana infinita. A opção de HUD vale para a sessão do cliente.
- **Capa de Levitação** permite planar ou voar com dois toques no pulo. O voo consome oito pontos de mana por segundo antes da regeneração. A coroa aumenta a regeneração, as grevas atraem itens quando você agacha e as botas criam passagens temporárias na água.
- **Cálice** restaura mana e fome. Agache com um ingrediente na mão secundária para transmutá-lo. **Relógio de Chronos** marca uma posição ao agachar e permite voltar a ela.

## Comandos

| Comando | Função |
|---|---|
| `/ars` | Abrir o grimório |
| `/ars select BCE` | Selecionar uma combinação |
| `/ars cast` | Conjurar com o cajado na mão principal |
| `/ars invert` | Inverter a polaridade |
| `/ars favorite` | Adicionar ou remover dos favoritos |
| `/ars slot 1` e `/ars use 1` | Gravar e selecionar um dos oito atalhos |
| `/ars gesture` | Acionar o gesto de Palmas! (KCE) em lugar do emote do Bedrock |
| `/ars rules difficulty`, `/ars rules mana`, `/ars rules terrain` | Alternar uma regra com permissão de operador |

## O que foi validado

O servidor de testes do NeoForge carregou o JAR e passou em quatro testes. Eles verificam receitas, impulso e queda lenta de BCE, proteção de BBB, recarga, dados do grimório, restauração de blocos, transmutação, custo do cálice, regras e acesso ao voo. O teste de catálogo chamou as 1.566 variantes distintas das 819 entradas, incluindo polaridades. Para a Figura III, a câmara invertida já faz parte das 819 entradas.

O cliente abriu um mundo de teste com o JAR, conjurou BCE pelo cajado e exibiu mana, descoberta, grimório, discos e regras. O teste de catálogo exercita a chamada inicial em uma cena simples. Ele não verifica todas as condições, efeitos tardios, interações entre magias nem o equilíbrio no Survival.

## Limites desta versão

- As partículas Molang foram adaptadas para cinco famílias de desenhos com partículas nativas, cores e parâmetros de cada magia. Sons, aparências de armadura e parte das habilidades de equipamento usam equivalentes Java.
- Os eventos de dano, inventário, movimentos, cura de aldeões e estados de blocos têm diferenças entre as edições. Os efeitos ativos acabam ao sair, morrer ou mudar de dimensão. O grimório salva mana, recargas, descobertas, seleção, favoritos e atalhos. Esta versão não importa mundos ou perfis do Bedrock.
- O painel de regras cobre as opções principais. O PvP mágico permanece desativado por padrão. Não houve teste de carga com vários jogadores, servidores com proteção de terrenos, modpacks ou outros mods de magia. Durante a execução acelerada de oito conjurações por tick, com outro cliente em paralelo, o servidor registrou atraso.
- A interface e as descrições das magias são em português. Os nomes dos itens seguem o idioma do cliente em português do Brasil ou inglês.

O port mantém a licença GPL-3.0-only do repositório. Consulte [NOTICE](../NOTICE) e [LICENSE](../LICENSE).

## Compilação

Instale JDK 21, Node.js 22 ou 24 e npm. Confirme que `java`, `javac` e `node` estão no PATH. A partir da raiz do repositório, execute os comandos abaixo. No Windows, substitua `./gradlew` por `.\gradlew.bat`.

```sh
cd java
npm ci
npm run typecheck
./gradlew build
```

O resultado fica em `java/build/libs/`. A primeira compilação requer internet. O Gradle gera o catálogo, o código do motor, os modelos, as texturas, os avanços de receitas e as receitas em `build/generated/arcana/`. O repositório mantém uma única cópia dos feitiços e das receitas de origem.

## Testes

Dentro de `java/`, com as dependências instaladas, execute os comandos abaixo.

```sh
node build.cjs --test
./gradlew simulate
./gradlew runGameTestServer
./gradlew runClient
```

O simulador usa as cenas de `../tests/` e verifica 1.566 chamadas. Os quatro testes de integração estão em `MagnaTests.java`. Use apenas o mundo descartável do servidor de testes. O último comando inicia o cliente para conferência manual.

## Estrutura do port

O arquivo `bridge.ts` cria uma sessão por jogador para o motor de `../src/`. O script `build.cjs` empacota esse código com esbuild e TypeScript. O servidor executa o pacote local pelo Rhino. O cliente recebe o estado do jogador e envia comandos de seleção e conjuração.

Em `src/main/java/arsmagna/`, `WorldPort` e `Events` conectam as operações ao mundo. `Gear`, `Rules` e `TransientBlocks` implementam equipamentos, regras e blocos temporários. `Client` registra os controles e desenha as telas. `Magna` registra itens, comandos e a sincronização. Os ícones são desenhados por `tools/Icons.java`.

O projeto usa Gradle 9.2.1, ModDevGradle 2.0.152 e NeoForge 21.1.269. O Jar-in-Jar inclui [Rhino 1.9.3](https://repo.maven.apache.org/maven2/org/mozilla/rhino/1.9.3/rhino-1.9.3-sources.jar) sem alterações, com a licença MPL 2.0 em `src/main/resources/META-INF/licenses/`.
