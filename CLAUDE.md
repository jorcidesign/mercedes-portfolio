@AGENTS.md

## Específico de Claude Code

- Usa plan mode antes de features o refactors que toquen más de 3 archivos.
- Al terminar una tarea ejecuta `pnpm check` y reporta el resultado tal cual.
- Qué NO puede leer o ejecutar se define en `.claude/settings.json` (`permissions.deny`).
  `.claudeignore` no existe en Claude Code; no lo crees.
- No leas ni modifiques `references/` (snapshots externos ignorados).
- Para trabajo en paralelo usa un worktree por tarea (ver sección Git de AGENTS.md).
