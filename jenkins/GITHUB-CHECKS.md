# Checks de Jenkins en GitHub (sin exponer Jenkins)

Guía para que Jenkins corra Calidad, Tests y Build en cada push y muestre el
resultado (check verde o rojo) en los commits y PR de GitHub.

Como Jenkins corre en local (`localhost:8080`) y no se puede hacer público,
**no se usa webhook**. Jenkins consulta a GitHub cada minuto (polling) y le
envía el estado del build por la API. Todo el tráfico sale desde Jenkins hacia
GitHub, así que no hace falta abrir puertos ni usar túneles.

## Requisitos

- Jenkins levantado con `docker compose up -d` desde esta carpeta.
- El repositorio en GitHub y el `Jenkinsfile` en la raíz.
- Acceso a internet desde el contenedor de Jenkins.

## 1. Instalar el plugin

1. Entra a `http://localhost:8080`.
2. **Manage Jenkins → Plugins → Available plugins**.
3. Busca **GitHub Branch Source** e instálalo (si ya aparece en _Installed_,
   sáltate este paso).
4. Reinicia Jenkins si lo pide.

## 2. Crear el token en GitHub

1. GitHub → **Settings → Developer settings → Personal access tokens →
   Fine-grained tokens → Generate new token**.
2. **Repository access:** _Only select repositories_ y elige `train-view`.
3. **Repository permissions:**

   | Permiso         | Acceso         | Para qué                      |
   | --------------- | -------------- | ----------------------------- |
   | Contents        | Read-only      | Clonar y leer el `Jenkinsfile` |
   | Metadata        | Read-only      | Obligatorio                   |
   | Pull requests   | Read-only      | Detectar los PR               |
   | Commit statuses | Read and write | Publicar el check             |

4. Copia el token (solo se muestra una vez).

## 3. Guardar el token en Jenkins

1. **Manage Jenkins → Credentials → System → Global credentials →
   Add Credentials**.
2. Configura:
   - **Kind:** Username with password
   - **Username:** tu usuario de GitHub
   - **Password:** el token
   - **ID:** `github-token`
3. **Create**.

## 4. Crear el job Multibranch

Si ya existe un job con fuente _Git_, créalo de nuevo o edita su fuente. El
`Jenkinsfile` no cambia.

1. **New Item** → nombre `train-view` → **Multibranch Pipeline** → OK.
2. En **Branch Sources → Add source → GitHub**:
   - **Credentials:** `github-token`
   - **Repository HTTPS URL:** la URL de tu repo, por ejemplo
     `https://github.com/<usuario>/train-view`
   - Pulsa **Validate** y comprueba que diga _Credentials ok_.
3. En **Behaviours** deja estos:
   - **Discover branches** → _Exclude branches that are also filed as PRs_
   - **Discover pull requests from origin** → _Merging the pull request with
     the current target branch revision_
4. En **Build Configuration**: _by Jenkinsfile_, ruta `Jenkinsfile`.
5. En **Scan Repository Triggers** marca **Periodically if not otherwise run**
   y elige **1 minute**.
6. **Save**. Jenkins hace un primer escaneo y crea un job por rama y por PR.

> No actives ninguna opción de webhook. Si en _Manage Jenkins → System →
> GitHub_ aparece _Manage hooks_, desmárcala: Jenkins no es alcanzable desde
> GitHub y fallaría.

## 5. Comprobar que funciona

1. Crea o actualiza una rama de trabajo y haz push:

   ```
   git push origin feature/<nombre-corto>
   ```

2. Espera hasta 1 minuto. En Jenkins aparece el build de esa rama.
3. En GitHub, en el commit o en el PR, aparece el check
   `continuous-integration/jenkins/branch` (o `.../pr-merge` en un PR).

Los PR de `feature/*` hacia `dev` solo corren Calidad, Tests y Build. Los
`when { branch 'dev' }` del `Jenkinsfile` no se cumplen en un PR, así que no se
despliega nada.

## 6. Exigir el check antes de mergear (opcional)

GitHub → **Settings → Branches → Add branch ruleset** para `dev`, `qa` y
`prod`:

- Marca **Require status checks to pass**.
- Agrega `continuous-integration/jenkins/pr-merge`.

Así un PR no se puede mergear si los tests fallan.

## Limitaciones

- **Retraso:** el build empieza hasta 1 minuto después del push. Para reducirlo
  baja el intervalo; con 1 minuto sobra margen para el límite de la API de
  GitHub (5000 peticiones por hora con token).
- **Enlace "Details":** el check apunta a `http://localhost:8080/...`, así que
  solo se abre desde tu máquina. Es normal y no afecta al estado del check.
- **Jenkins apagado:** si el contenedor está detenido, los pushes no se
  construyen. Al volver a levantarlo, el siguiente escaneo los recoge.
- **Si más adelante expones Jenkins:** agrega un webhook en GitHub
  (`https://<jenkins>/github-webhook/`, evento _push_ y _pull_request_) y
  puedes quitar o alargar el polling.

## Problemas comunes

| Síntoma                                       | Causa probable                                                 |
| --------------------------------------------- | -------------------------------------------------------------- |
| _Validate_ da error 401 o 403                 | Token vencido o sin acceso al repo.                            |
| El build corre pero no aparece el check       | Al token le falta _Commit statuses: Read and write_.           |
| No aparecen los PR                            | Falta el comportamiento _Discover pull requests from origin_.  |
| Dos builds por push (rama y PR)               | Falta _Exclude branches that are also filed as PRs_.           |
| No detecta pushes nuevos                      | Revisa _Scan Repository Triggers_ y el log del escaneo.        |
