# Como Contribuir com a Ars Magna

Obrigado por ajudar a transformar este add-on em um grande mod luliano completo! Toda contribuição é revisada antes de entrar na branch `main`.

## Como você pode ajudar

### Estudantes de Filosofia
- Revisar a coerência das combinações com a tradição de **Raimundo Lúlio**, **Bernardus de Lavinheta** e **Athanasius Kircher**.
- Aprimorar nomes latinos, traduções em português e descrições doutrinárias.
- Propor novos feitiços, sinergias ou melhorias nas 16 Árvores da Ciência via [Discussões](https://github.com/nicolasdpm/ars-magna-bedrock/discussions).

### Programadores(as)
- Manter **TypeScript estrito** (sem `any`, `@ts-ignore`, `@ts-expect-error` ou blocos `catch` vazios).
- Preservar o isolamento das camadas: `src/domain/` e `src/engine/` não devem importar `@minecraft/server`.
- Respeitar o orçamento de **20 TPS** no Bedrock: evitar `runInterval` de 1 tick e priorizar partículas em Molang na GPU (`dimension.spawnParticle()` com `MolangVariableMap`).
- Rodar `npm run verify` antes de abrir o Pull Request.

### Gamers
- Testar no Survival e no Creative.
- Relatar bugs usando o template de *Bug Report* em Issues.
- Sugerir ajustes de balanceamento, receitas, lore e usabilidade.

## Fluxo para enviar commits

1. Faça um **Fork** do repositório.
2. Crie uma branch a partir de `main`:
   ```bash
   git checkout -b feat/minha-melhoria
   ```
3. Faça commits claros e objetivos (preferencialmente um tema por PR).
4. Execute `npm run verify` e confirme que todos os passos passaram.
5. Abra um **Pull Request** para a branch `main`.

A branch `main` é protegida: todo envio passa por verificação automática (CI) e revisão manual antes de ser mesclado.

## Licença das Contribuições

Ao enviar um Pull Request para este repositório, você concorda que sua contribuição será licenciada sob os termos da **GNU General Public License v3.0 (GPL-3.0-only)**, conforme o arquivo [LICENSE](LICENSE).
