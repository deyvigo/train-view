# Checks de Jenkins en GitHub (sin exponer Jenkins)

Guía para que Jenkins corra Calidad, Tests y Build en cada push y muestre el
resultado (check verde o rojo) en los commits y PR de GitHub.

Como Jenkins corre en local (`localhost:8080`) y no se puede hacer público,
**no se usa webhook**. Jenkins consulta a GitHub cada minuto (polling) y le
envía el estado del build por la API. Todo el tráfico sale desde Jenkins hacia
GitHub, así que no hace falta abrir puertos ni usar túneles.

La autenticación es con una **GitHub App**, no con un token personal. Sirve
para leer el repo, publicar el estado del build y, en el
[nivel 2](GITHUB-CHECKS-NIVEL2.md), mostrar un check por etapa con el resumen de
los tests.

## Requisitos

- Jenkins levantado con `docker compose up -d` desde esta carpeta.
- El repositorio en GitHub y el `Jenkinsfile` en la raíz.
- Acceso a internet desde el contenedor de Jenkins.
- `openssl` en tu máquina (ya viene en macOS y Linux).

## 1. Crear la GitHub App

1. GitHub → **Settings → Developer settings → GitHub Apps → New GitHub App**.
2. Configura:
   - **Name:** `jenkins-train-view` (debe ser único en GitHub).
   - **Homepage URL:** la URL de tu repo.
   - **Webhook:** desmarca **Active**. Jenkins no es alcanzable desde GitHub.
3. **Repository permissions:**

   | Permiso         | Acceso         | Para qué                                |
   | --------------- | -------------- | --------------------------------------- |
   | Checks          | Read and write | Publicar los checks (nivel 2)           |
   | Commit statuses | Read and write | Publicar el estado del build            |
   | Contents        | Read-only      | Clonar y leer el `Jenkinsfile`          |
   | Metadata        | Read-only      | Obligatorio                             |
   | Pull requests   | Read-only      | Detectar los PR                         |

4. **Where can this GitHub App be installed?** → _Only on this account_.
5. **Create GitHub App**.
6. En la página de la app anota el **App ID**.
7. Menú lateral **Credentials → Key pairs → New key**. Guarda el `.pem` de la
   clave privada (los _Client secrets_ no se usan).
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

## 3. Instalar los plugins

Entra a `http://localhost:8080` → **Manage Jenkins → Plugins → Available
plugins** e instala:

- **GitHub Branch Source**
- **GitHub Checks**
- **JUnit** (suele venir instalado; lo usa el nivel 2)

Si alguno ya aparece en _Installed_, sáltalo. Reinicia Jenkins si lo pide.

## 4. Guardar la App en Jenkins

1. **Manage Jenkins → Credentials → System → Global credentials →
   Add Credentials**.
2. Configura:
   - **Kind:** GitHub App
   - **ID:** `github-app`
   - **App ID:** el número que anotaste
   - **Key:** pega el contenido de `jenkins-train-view.pkcs8.pem`
3. Pulsa **Test Connection**. Debe responder que la autenticación funcionó.
4. **Create**.

## 5. Configurar la URL de Jenkins

El enlace "Details" de cada check se arma con esta URL.

**Manage Jenkins → System → Jenkins Location → Jenkins URL:**
`http://localhost:8080/`

## 6. Crear el job Multibranch

Si ya existe un job con fuente _Git_, créalo de nuevo o edita su fuente. El
`Jenkinsfile` no cambia.

1. **New Item** → nombre `train-view` → **Multibranch Pipeline** → OK.
2. En **Branch Sources → Add source → GitHub**:
   - **Credentials:** `github-app`
   - **Repository HTTPS URL:** la URL de tu repo, por ejemplo
     `https://github.com/<usuario>/train-view`
   - Pulsa **Validate** y comprueba que diga _Credentials ok_.
3. En **Behaviours** deja estos:
   - **Discover branches** → _All branches_ (si se excluyen las ramas con PR,
     `dev` y `qa` dejan de desplegarse mientras su PR de promoción está abierto)
   - **Discover pull requests from origin** → _Merging the pull request with
     the current target branch revision_
4. En **Build Configuration**: _by Jenkinsfile_, ruta `Jenkinsfile`.
5. En **Scan Repository Triggers** marca **Periodically if not otherwise run**
   y elige **1 minute**.
6. **Save**. Jenkins hace un primer escaneo y crea un job por rama y por PR.

> No actives ninguna opción de webhook. Si en _Manage Jenkins → System →
> GitHub_ aparece _Manage hooks_, desmárcala: Jenkins no es alcanzable desde
> GitHub y fallaría.

## 7. Comprobar que funciona

1. Crea o actualiza una rama de trabajo y haz push:

   ```
   git push origin feature/<nombre-corto>
   ```

2. Espera hasta 1 minuto. En Jenkins aparece el build de esa rama.
3. En GitHub, en el commit o en el PR, aparece el check de Jenkins en verde o
   en rojo según el resultado del pipeline.

Los PR de `feature/*` hacia `dev` solo corren Calidad, Tests y Build. Los
`when { branch 'dev' }` del `Jenkinsfile` no se cumplen en un PR, así que no se
despliega nada.

## 8. Exigir el check antes de mergear (opcional)

Hazlo después de que corra al menos un build, para que GitHub conozca el nombre
del check.

GitHub → **Settings → Branches → Add branch ruleset** para `dev`, `qa` y
`prod`:

- Marca **Require status checks to pass**.
- Busca y agrega el check de Jenkins en la lista (aparece tras el primer
  build).

Así un PR no se puede mergear si el pipeline falla.

## Siguiente paso

Para ver un check por etapa, el resumen de tests y annotations en los fallos,
sigue con [GITHUB-CHECKS-NIVEL2.md](GITHUB-CHECKS-NIVEL2.md). Ya no hay que
crear nada en GitHub ni en Jenkins: solo cambios en el repo.

## Limitaciones

- **Retraso:** el build empieza hasta 1 minuto después del push. Con 1 minuto
  sobra margen para el límite de la API de GitHub.
- **Enlace "Details":** el check apunta a `http://localhost:8080/...`, así que
  solo se abre desde tu máquina. Es normal y no afecta al estado del check.
- **Jenkins apagado:** si el contenedor está detenido, los pushes no se
  construyen. Al volver a levantarlo, el siguiente escaneo los recoge.
- **Si más adelante expones Jenkins:** agrega un webhook en GitHub
  (`https://<jenkins>/github-webhook/`, eventos _push_ y _pull_request_) y
  puedes quitar o alargar el polling.

## Problemas comunes

| Síntoma                                   | Causa probable                                                    |
| ----------------------------------------- | ----------------------------------------------------------------- |
| _Test Connection_ falla en la credencial  | Clave sin convertir a PKCS#8, o App ID incorrecto.                |
| _Validate_ en el job da error de acceso   | La App no está instalada en el repo `train-view`.                 |
| El build corre pero no aparece el check   | Faltan los permisos _Checks_ o _Commit statuses_ en la App, o el plugin GitHub Checks. |
| Cambiaste los permisos y no surten efecto | Hay que aceptar los nuevos permisos en la instalación de la App.  |
| No aparecen los PR                        | Falta el comportamiento _Discover pull requests from origin_.     |
| Dos builds por push (rama y PR)           | Es lo esperado cuando la rama tiene un PR abierto.                |
| No detecta pushes nuevos                  | Revisa _Scan Repository Triggers_ y el log del escaneo.          |
