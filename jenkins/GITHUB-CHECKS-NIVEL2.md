# Checks detallados de Jenkins en GitHub (nivel 2)

Continuación de [GITHUB-CHECKS.md](GITHUB-CHECKS.md). Con esta guía, la pestaña
**Checks** de cada PR muestra un check por etapa (Calidad, Tests, Build), con
un resumen de los tests y annotations en los fallos.

Igual que en la guía anterior, **Jenkins no se expone a internet**: no hay
webhook, solo polling. Todo el tráfico va de Jenkins hacia GitHub.

## Qué se ve y qué no

| Se ve en GitHub                                       | No se ve en GitHub                       |
| ----------------------------------------------------- | ---------------------------------------- |
| Un check por etapa, con estado y duración             | El log completo (solo en Jenkins)        |
| Resumen de tests (pasaron, fallaron, omitidos)        | Botón _Re-run_ de GitHub Actions         |
| Annotations en los tests que fallan                   |                                          |
| Enlace "Details" a Jenkins (solo abre desde tu máquina) |                                        |

## Cómo funciona

1. Vitest escribe un reporte JUnit (`test-results.xml`).
2. El reporte se saca de la imagen de Docker hacia el workspace de Jenkins.
3. El paso `junit` lo lee y el plugin **GitHub Checks** lo publica en GitHub
   usando una **GitHub App**.

El token personal de la guía anterior no sirve para esto: la API de Checks solo
acepta GitHub Apps.

## 1. Crear la GitHub App

1. GitHub → **Settings → Developer settings → GitHub Apps → New GitHub App**.
2. Configura:
   - **Name:** `jenkins-train-view` (debe ser único en GitHub).
   - **Homepage URL:** la URL de tu repo.
   - **Webhook:** desmarca **Active**. Jenkins no es alcanzable desde GitHub.
3. **Repository permissions:**

   | Permiso         | Acceso         |
   | --------------- | -------------- |
   | Checks          | Read and write |
   | Commit statuses | Read and write |
   | Contents        | Read-only      |
   | Metadata        | Read-only      |
   | Pull requests   | Read-only      |

4. **Where can this GitHub App be installed?** → _Only on this account_.
5. **Create GitHub App**.
6. En la página de la app anota el **App ID**.
7. Baja a **Private keys → Generate a private key**. Se descarga un `.pem`.
8. Menú lateral **Install App → Install** y elige solo el repo `train-view`.

## 2. Convertir la clave privada

Jenkins exige la clave en formato PKCS#8. GitHub la entrega en PKCS#1, así que
conviértela:

```
openssl pkcs8 -topk8 -inform PEM -outform PEM -nocrypt \
  -in jenkins-train-view.<fecha>.private-key.pem \
  -out jenkins-train-view.pkcs8.pem
```

Usa el archivo `jenkins-train-view.pkcs8.pem` en el paso siguiente. No lo subas
al repositorio.

## 3. Guardar la App en Jenkins

1. **Manage Jenkins → Credentials → System → Global credentials →
   Add Credentials**.
2. Configura:
   - **Kind:** GitHub App
   - **ID:** `github-app`
   - **App ID:** el número que anotaste
   - **Key:** pega el contenido de `jenkins-train-view.pkcs8.pem`
3. Pulsa **Test Connection**. Debe responder que la autenticación funcionó.
4. **Create**.

## 4. Instalar los plugins

**Manage Jenkins → Plugins → Available plugins**:

- **GitHub Checks**
- **JUnit** (suele venir instalado)

Reinicia Jenkins si lo pide.

## 5. Configurar la URL de Jenkins

El enlace "Details" de cada check se arma con esta URL.

**Manage Jenkins → System → Jenkins Location → Jenkins URL:**
`http://localhost:8080/`

## 6. Usar la App en el job

1. Abre el job `train-view` → **Configure → Branch Sources → GitHub**.
2. Cambia **Credentials** de `github-token` a `github-app`.
3. **Validate** debe decir _Credentials ok_.
4. **Save**. Jenkins vuelve a escanear el repo.

Con esta credencial, el plugin GitHub Checks publica los checks por la API de
Checks. Mantén el polling de 1 minuto de la guía anterior.

## 7. Cambios en el repositorio

Estos cambios **todavía no están aplicados**: describen lo que hay que hacer en
`frontend/Dockerfile`, `frontend/package.json` y el `Jenkinsfile`.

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
stage('Calidad (tipos y formato)') {
    agent any
    steps {
        withChecks('Calidad') {
            sh 'docker build --target check ./frontend'
        }
    }
}

stage('Build') {
    agent any
    steps {
        withChecks('Build') {
            sh 'docker build -t train-view-frontend:${BUILD_NUMBER} ./frontend'
        }
    }
}
```

`withChecks('<nombre>')` crea un check con ese nombre y lo marca como en curso,
correcto o fallido según cómo termine el bloque. `junit` dentro del bloque
agrega el resumen y las annotations de los tests que fallan.

> `--output` requiere BuildKit. La imagen de Jenkins ya incluye
> `docker-buildx-plugin` (ver `jenkins/Dockerfile`), así que funciona sin
> cambios.

## 8. Comprobar que funciona

1. Haz push de una rama de trabajo y abre un PR hacia `dev`.
2. En el PR, abre la pestaña **Checks**. Deben aparecer `Calidad`, `Tests` y
   `Build`, además del check general de Jenkins.
3. Prueba el caso de error: rompe un test a propósito, haz push y confirma que
   `Tests` queda en rojo con el test fallido como annotation. Después revierte.

## Exigir los checks antes de mergear (opcional)

GitHub → **Settings → Branches → Add branch ruleset** para `dev`, `qa` y `prod`:

- Marca **Require status checks to pass**.
- Agrega `Calidad`, `Tests` y `Build`.

Los nombres deben coincidir con los de `withChecks(...)`.

## Problemas comunes

| Síntoma                                         | Causa probable                                                    |
| ----------------------------------------------- | ----------------------------------------------------------------- |
| _Test Connection_ falla en la credencial        | Clave sin convertir a PKCS#8, o App ID incorrecto.                |
| _Validate_ en el job dice que no hay acceso     | La App no está instalada en el repo `train-view`.                 |
| Los checks no aparecen en GitHub                | Falta el permiso _Checks: Read and write_ en la App.              |
| Aparece el check de Jenkins pero no `Tests`     | Falta `withChecks('Tests')` o el plugin GitHub Checks.            |
| Los tests fallan y no hay reporte               | Se sigue usando el target `test` en lugar de `test-report`.       |
| `docker build --output` da error                | BuildKit no disponible; revisa `docker buildx version`.           |
| "Details" no abre                               | Normal fuera de tu máquina: apunta a `localhost:8080`.            |
| Cambiaste los permisos de la App y no surten efecto | Hay que aceptar los nuevos permisos en la instalación de la App. |

## Si más adelante expones Jenkins

Agrega un webhook en GitHub (`https://<jenkins>/github-webhook/`, eventos
_push_ y _pull_request_). Los checks siguen funcionando igual y puedes alargar
o quitar el polling.
