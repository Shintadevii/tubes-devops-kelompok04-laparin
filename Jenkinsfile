pipeline {
    agent any

    options {
        skipDefaultCheckout(true)
    }

    parameters {
        choice(
            name: 'TARGET',
            choices: ['staging', 'production'],
            description: 'Pilih environment deployment (staging: 8001, production: 8000)'
        )
    }

    environment {
        DOCKERHUB_USER = 'shintadevi'
        IMAGE_NAME     = 'laparin'
        IMAGE_TAG      = "${BUILD_NUMBER}"
    }

    stages {

        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Test') {
            steps {
                sh '''
                    docker build \
                        --target test \
                        -t laparin-test:${BUILD_NUMBER} .

                    container_id=$(docker create laparin-test:${BUILD_NUMBER})

                    trap 'docker rm -f "$container_id" >/dev/null 2>&1 || true' EXIT

                    mkdir -p reports

                    docker cp "$container_id":/app/reports/junit.xml reports/junit.xml
                '''

                junit testResults: 'reports/junit.xml'
            }
        }

        stage('Build Image') {
            steps {
                sh '''
                    docker build \
                        --target production \
                        -t ${DOCKERHUB_USER}/${IMAGE_NAME}:${IMAGE_TAG} \
                        -t ${DOCKERHUB_USER}/${IMAGE_NAME}:latest .
                '''
            }
        }

        stage('Push Image to Docker Hub') {
            steps {
                withCredentials([
                    usernamePassword(
                        credentialsId: 'dockerhub-credentials',
                        usernameVariable: 'DOCKER_USER',
                        passwordVariable: 'DOCKER_TOKEN'
                    )
                ]) {
                    sh '''
                        echo "$DOCKER_TOKEN" | docker login \
                            -u "$DOCKER_USER" --password-stdin

                        docker push ${DOCKER_USER}/${IMAGE_NAME}:${IMAGE_TAG}
                        docker push ${DOCKER_USER}/${IMAGE_NAME}:latest

                        docker logout
                    '''
                }
            }
        }

       stage('Deploy') {
            steps {
                withCredentials([
                    file(
                        credentialsId: 'laparin-env',
                        variable: 'ENV_FILE'
                    ),
                    usernamePassword(
                        credentialsId: 'dockerhub-credentials',
                        usernameVariable: 'DOCKER_USER',
                        passwordVariable: 'DOCKER_TOKEN'
                    )
                ]) {
                    sh '''
                        cp "$ENV_FILE" .env

                        DEPLOY_TARGET="${TARGET:-staging}"

                        if [ "$DEPLOY_TARGET" = "production" ]; then
                            export COMPOSE_PROJECT_NAME="laparin-production"
                            export APP_PORT="8000"
                            export POSTGRES_DB="laparin_prod"
                            export NODE_ENV="production"
                        else
                            export COMPOSE_PROJECT_NAME="laparin-staging"
                            export APP_PORT="8001"
                            export POSTGRES_DB="laparin_staging"
                            export NODE_ENV="production"
                        fi

                        export DOCKERHUB_USER="$DOCKER_USER"
                        export IMAGE_TAG="${BUILD_NUMBER}"

                        echo "$DOCKER_TOKEN" | docker login \
                            -u "$DOCKER_USER" --password-stdin

                        docker compose -p "$COMPOSE_PROJECT_NAME" pull app
                        docker compose -p "$COMPOSE_PROJECT_NAME" up -d --no-build

                        docker logout
                    '''
                }
            }
        }

        stage('Smoke Test') {
            steps {
                sh '''
                    DEPLOY_TARGET="${TARGET:-staging}"

                    if [ "$DEPLOY_TARGET" = "production" ]; then
                        APP_PORT="8000"
                    else
                        APP_PORT="8001"
                    fi

                    for attempt in $(seq 1 24); do
                        if curl --fail --silent --show-error \
                            http://host.docker.internal:${APP_PORT}/health; then
                            echo ""
                            echo "Smoke test berhasil pada environment ${DEPLOY_TARGET} (port ${APP_PORT})"
                            exit 0
                        fi

                        echo "Percobaan ${attempt}/24: Menunggu aplikasi ${DEPLOY_TARGET} siap di port ${APP_PORT}..."
                        sleep 5
                    done

                    echo "Smoke test gagal pada environment ${DEPLOY_TARGET}"
                    exit 1
                '''
            }
        }
    }

    post {
        always {
            sh 'rm -f .env'
        }
        success {
            echo "Pipeline sukses: aplikasi ter-deploy ke ${params.TARGET}"
        }
        failure {
            echo "Pipeline gagal: cek stage yang merah"
        }
    }
}