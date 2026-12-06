// Pipeline CI/CD. Cada rama se despliega en su propio entorno:
//   dev  -> DESARROLLO  (puerto 8081)
//   qa   -> QA          (puerto 8082), con aprobación manual
//   prod -> PRODUCCIÓN  (puerto 8083), con aprobación manual
// Cualquier otra rama solo ejecuta los controles de calidad y el build.

def desplegar(String entorno, String puerto) {
    withEnv(["APP_ENV=${entorno}", "FRONTEND_PORT=${puerto}"]) {
        sh "docker compose -p train-view-${entorno} up -d --build --wait"
    }
}

pipeline {
    agent any

    options {
        timestamps()
        disableConcurrentBuilds()
        buildDiscarder(logRotator(numToKeepStr: '10'))
    }

    stages {
        stage('Calidad (tipos y formato)') {
            steps {
                sh 'docker build --target check ./frontend'
            }
        }

        stage('Build') {
            steps {
                sh 'docker build -t train-view-frontend:${BUILD_NUMBER} ./frontend'
            }
        }

        stage('Desarrollo') {
            when { branch 'dev' }
            steps {
                script { desplegar('dev', '8081') }
            }
        }

        stage('QA') {
            when { branch 'qa' }
            steps {
                input message: '¿Desplegar a QA?', ok: 'Desplegar'
                script { desplegar('qa', '8082') }
            }
        }

        stage('Producción') {
            when { branch 'prod' }
            steps {
                input message: '¿Desplegar a PRODUCCIÓN?', ok: 'Desplegar'
                script { desplegar('prod', '8083') }
            }
        }
    }

    post {
        success { echo "Pipeline OK en la rama ${env.BRANCH_NAME}" }
        failure { echo "Pipeline FALLÓ en la rama ${env.BRANCH_NAME}" }
    }
}
