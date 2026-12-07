# Checks detallados de Jenkins en GitHub (nivel 2)

Continuación de [GITHUB-CHECKS.md](GITHUB-CHECKS.md). **Haz primero esa guía**:
aquí ya no se crea nada en GitHub ni en Jenkins, solo se cambia el repo.

Con esto, la pestaña **Checks** de cada PR muestra un check por etapa (Calidad,
Tests, Build), con un resumen de los tests y annotations en los fallos.

## Qué se ve y qué no

| Se ve en GitHub                                         | No se ve en GitHub                |
| ------------------------------------------------------- | --------------------------------- |
| Un check por etapa, con estado y duración               | El log completo (solo en Jenkins) |
| Resumen de tests (pasaron, fallaron, omitidos)          | Botón _Re-run_ de GitHub Actions  |
| Annotations en los tests que fallan                     |                                   |
| Enlace "Details" a Jenkins (solo abre desde tu máquina) |                                   |

## Cómo funciona

1. Vitest escribe un reporte JUnit (`test-results.xml`).
2. El reporte se saca de la imagen de Docker hacia el workspace de Jenkins.
3. El paso `junit` lo lee y el plugin **GitHub Checks** lo publica en GitHub
   usando la GitHub App ya configurada.

## Requisitos

Todo lo de la guía 1 hecho y funcionando: GitHub App con permiso _Checks:
Read and write_, plugins **GitHub Checks** y **JUnit**, y el job usando la
credencial `github-app`.

## 1. Cambios en el repositorio

Estos cambios **ya están aplicados** en `frontend/Dockerfile`,
`frontend/package.json` y el `Jenkinsfile`.

### Por qué hace falta cambiar el Dockerfile

Hoy el target `test` ejecuta `RUN npm test`. Si un test falla, `docker build`
termina con error y la imagen no queda disponible, así que no hay reporte que
leer justo cuando más hace falta. La solución es ejecutar los tests sin que
fallen el build, guardar el código de salida y fallar después en el
`Jenkinsfile`.

### `frontend/Dockerfile`

Deja el target `test` como está y agrega dos targets después de él:

```dockerfile
# Ejecuta los tests y guarda el reporte JUnit y el código de salida.
# No falla el build: así el reporte siempre se puede extraer.
FROM deps AS test-run
COPY . .
RUN mkdir /out \
    && (npm run test:ci; echo $? > /out/exit-code); true

# Solo contiene el reporte, para extraerlo con "docker build --output".
FROM scratch AS test-report
COPY --from=test-run /out /
```

### `frontend/package.json`

Agrega un script que genere el reporte además de la salida normal:

```json
"test:ci": "vitest run --reporter=default --reporter=junit --outputFile.junit=/out/test-results.xml"
```

El XML queda en `/out/test-results.xml` y el código de salida en
`/out/exit-code`; ambos llegan a `reports/` al extraer el target
`test-report`.

### `Jenkinsfile`

Reemplaza la etapa `Tests`:

```groovy
stage('Tests') {
    agent any
    steps {
        sh '''
            rm -rf reports
            docker build --target test-report --output type=local,dest=reports ./frontend
        '''
        withChecks('Tests') {
            junit 'reports/test-results.xml'
        }
        // Falla la etapa si Vitest terminó con error.
        sh 'test "$(cat reports/exit-code)" = 0'
    }
}
```

Y envuelve las otras dos etapas para que también tengan su propio check:

```groovy
stage('Quality (types and format)') {
    agent any
    steps {
        withChecks('Quality') {
            sh 'docker build --target check ./frontend'
            publishChecks name: 'Quality', title: 'Passed'
        }
    }
}

stage('Build') {
    agent any
    steps {
        withChecks('Build') {
            sh 'docker build -t train-view-frontend:${BUILD_NUMBER} ./frontend'
            publishChecks name: 'Build', title: 'Passed'
        }
    }
}
```

`withChecks('<nombre>')` crea un check con ese nombre en curso y lo marca como
fallido si el bloque falla, pero **no lo cierra si todo sale bien**. Eso lo hace
`publishChecks`, o `junit` en la etapa de tests, que además agrega el resumen y
las annotations de los tests que fallan.

> `--output` requiere BuildKit. La imagen de Jenkins ya incluye
> `docker-buildx-plugin` (ver `jenkins/Dockerfile`), así que funciona sin
> cambios.

## 2. Comprobar que funciona

1. Haz push de una rama de trabajo y abre un PR hacia `dev`.
2. En el PR, abre la pestaña **Checks**. Deben aparecer `Quality`, `Tests` y
   `Build`, además del check general de Jenkins.
3. Prueba el caso de error: rompe un test a propósito, haz push y confirma que
   `Tests` queda en rojo con el test fallido como annotation. Después revierte.

## Exigir los checks antes de mergear (opcional)

En el ruleset de `dev`, `qa` y `prod` (ver el paso 8 de la guía 1), agrega
`Quality`, `Tests` y `Build`. Los nombres deben coincidir con los de
`withChecks(...)`.

## Problemas comunes

| Síntoma                                     | Causa probable                                              |
| ------------------------------------------- | ----------------------------------------------------------- |
| Aparece el check de Jenkins pero no `Tests` | Falta `withChecks('Tests')` o el plugin GitHub Checks.      |
| Los tests fallan y no hay reporte           | Se sigue usando el target `test` en lugar de `test-report`. |
| `docker build --output` da error            | BuildKit no disponible; revisa `docker buildx version`.     |
| "Details" no abre                           | Normal fuera de tu máquina: apunta a `localhost:8080`.      |
