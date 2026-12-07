// Pipeline CI/CD. Cada rama se despliega en su propio entorno:
//   dev  -> DESARROLLO  (puerto 8081)
//   qa   -> QA          (puerto 8082), con aprobación manual
//   prod -> PRODUCCIÓN  (puerto 8083), con aprobación manual
// Cualquier otra rama solo ejecuta los controles de calidad y el build.
//
// Las aprobaciones (input) se hacen con "agent none" para esperar sin ocupar
// un executor; solo se reserva uno mientras se construye o se despliega.

def desplegar(String entorno, String puerto) {
    withEnv(["APP_ENV=${entorno}", "FRONTEND_PORT=${puerto}"]) {
        sh "docker compose -p train-view-${entorno} up -d --build --wait"
    }
}

pipeline {
    agent none

    options {
        timestamps()
        disableConcurrentBuilds()
        buildDiscarder(logRotator(numToKeepStr: '10'))
    }

    stages {
        stage('Quality (types and format)') {
            agent any
            steps {
                withChecks('Quality') {
                    sh 'docker build --target check ./frontend'
                    publishChecks name: 'Quality', title: 'Passed'
                }
            }
        }

        stage('Tests') {
            agent any
            steps {
                sh '''
                    rm -rf reports
                    docker build --target test-report --output type=local,dest=reports ./frontend
                '''
                withChecks('Tests') {
                    junit 'reports/test-results.xml'
                    script {
                        def ok = readFile('reports/exit-code').trim() == '0'
                        publishChecks name: 'Tests',
                            title: ok ? 'Passed' : 'Failed',
                            conclusion: ok ? 'SUCCESS' : 'FAILURE',
                            text: readFile('reports/summary.md')
                    }
                }
                // Falla la etapa si Vitest terminó con error.
                sh 'test "$(cat reports/exit-code)" = 0'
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

        stage('Development') {
            agent any
            when {
                beforeAgent true
                branch 'dev'
            }
            steps {
                script { desplegar('dev', '8081') }
            }
        }

        stage('Approve QA') {
            agent none
            when { branch 'qa' }
            options { timeout(time: 1, unit: 'HOURS') }
            steps {
                input message: '¿Desplegar a QA?', ok: 'Desplegar'
            }
        }

        stage('QA') {
            agent any
            when {
                beforeAgent true
                branch 'qa'
            }
            steps {
                script { desplegar('qa', '8082') }
            }
        }

        stage('Approve Production') {
            agent none
            when { branch 'prod' }
            options { timeout(time: 1, unit: 'HOURS') }
            steps {
                input message: '¿Desplegar a PRODUCCIÓN?', ok: 'Desplegar'
            }
        }

        stage('Production') {
            agent any
            when {
                beforeAgent true
                branch 'prod'
            }
            steps {
                script { desplegar('prod', '8083') }
            }
        }
    }

    post {
        success { echo "Pipeline OK en la rama ${env.BRANCH_NAME}" }
        failure { echo "Pipeline FALLÓ en la rama ${env.BRANCH_NAME}" }
    }
}
