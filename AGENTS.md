# Guía para agentes

Proyecto **train-view** ("Rieles de Lima"): mapa de la Línea 1 del Metro de
Lima con trenes simulados por horario. Hoy solo existe el frontend; el backend
se agregará después.

## Estructura

- `frontend/`: React 19 + TypeScript + Vite. Los comandos de npm se ejecutan
  **desde esta carpeta**.
- `jenkins/`: Dockerfile y compose para levantar Jenkins.
- `Jenkinsfile` y `docker-compose.yml` (raíz): pipeline CI/CD y entornos.
- `docs/`: informes del laboratorio. **Nunca se sube al repositorio.**

## Reglas obligatorias

1. **No subir `docs/`.** No lo agregues con `git add`, no lo incluyas en
   commits ni en push. Está en `.gitignore`; si aparece como cambio, ignóralo.
   Nunca uses `git add -A` o `git add .` sin comprobar antes con
   `git status` que `docs/` no entra.
2. **Commits en inglés**, en modo imperativo y de una línea clara
   (ej. `Draw stations as circles`). Un commit por cambio lógico.
3. **No hacer push sin que el usuario lo pida.** Y nunca antes de que pasen
   las verificaciones de abajo.

## Flujo de trabajo

1. **Crear una rama** desde `dev`, con nombre `feature/<nombre-corto>`:
   ```
   git checkout dev
   git checkout -b feature/<nombre-corto>
   ```
   No se trabaja directo sobre `dev`, `qa`, `prod` ni `main`.
2. **Escribir el código** respetando el estilo (ver más abajo).
3. **Hacer commits** en inglés.
4. **Correr las verificaciones antes de cualquier push**, desde `frontend/`:
   ```
   npm run format:check
   npm run typecheck
   npm test
   npm run build
   ```
   Si algo falla, se corrige antes de subir. Si el formato falla, usa
   `npm run format`.
5. **Push de la rama de trabajo** solo cuando el usuario lo pida. Jenkins la
   detecta y corre Calidad, Tests y Build, sin desplegar.
6. **Promoción por PR**, con "Create a merge commit" (no squash):
   `feature/*` → `dev` → `qa` → `prod`.

## Ramas y entornos (Jenkins)

| Rama   | Entorno    | Puerto | Aprobación |
| ------ | ---------- | ------ | ---------- |
| `dev`  | Desarrollo | 8081   | automática |
| `qa`   | QA         | 8082   | manual     |
| `prod` | Producción | 8083   | manual     |

`main` no se despliega: solo pasa Calidad, Tests y Build. No hagas push directo
a `qa` ni a `prod`; llegan ahí promoviendo desde la rama anterior.

## Estilo de código

- Prettier (`frontend/.prettierrc.json`): **sin punto y coma**, máximo 80
  columnas, comillas dobles, comas finales.
- Imports con el alias `@/` (apunta a `frontend/src`); no uses rutas relativas
  como `./` o `../`.
- TypeScript en modo `strict`. Los tests van junto al código como
  `*.test.ts` (Vitest).
- `frontend/src/data/*.json` se genera con `npm run data`; no se edita a mano.
