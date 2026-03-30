pipeline {
    agent any

    environment {
        DOCKERHUB_REPO_BACK = "feresadouani/backend"
        DOCKERHUB_REPO_FRONT = "feresadouani/frontend"
        IMAGE_TAG = "${env.BUILD_NUMBER}"
        DOCKERHUB_CRED_ID = "dockerhub"
        
    }

    stages {

        /* ========================= */
        /*         CHECKOUT          */
        /* ========================= */
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        /* ========================= */
        /*     BUILD BACKEND         */
        /* ========================= */
        stage('Build Backend Image') {
            steps {
                dir('backend') {
                    sh "docker build -t ${DOCKERHUB_REPO_BACK}:${IMAGE_TAG} ."
                }
            }
        }

        /* ========================= */
        /*     BUILD FRONTEND        */
        /* ========================= */
        stage('Build Frontend Image') {
            steps {
                dir('frontend') {
                    sh "docker build -t ${DOCKERHUB_REPO_FRONT}:${IMAGE_TAG} ."
                }
            }
        }

        /* ========================= */
        /*     LOGIN DOCKER HUB      */
        /* ========================= */
        stage('Login to Docker Hub') {
            steps {
                withCredentials([
                    usernamePassword(
                        credentialsId: "${DOCKERHUB_CRED_ID}",
                        usernameVariable: 'DOCKER_USER',
                        passwordVariable: 'DOCKER_PASS'
                    )
                ]) {
                    sh 'echo "$DOCKER_PASS" | docker login -u "$DOCKER_USER" --password-stdin'
                }
            }
        }

        /* ========================= */
        /*       PUSH BACKEND        */
        /* ========================= */
        stage('Push Backend Image') {
            steps {
                sh "docker push ${DOCKERHUB_REPO_BACK}:${IMAGE_TAG}"
                sh "docker tag ${DOCKERHUB_REPO_BACK}:${IMAGE_TAG} ${DOCKERHUB_REPO_BACK}:latest"
                sh "docker push ${DOCKERHUB_REPO_BACK}:latest"
            }
        }

        /* ========================= */
        /*       PUSH FRONTEND       */
        /* ========================= */
        stage('Push Frontend Image') {
            steps {
                sh "docker push ${DOCKERHUB_REPO_FRONT}:${IMAGE_TAG}"
                sh "docker tag ${DOCKERHUB_REPO_FRONT}:${IMAGE_TAG} ${DOCKERHUB_REPO_FRONT}:latest"
                sh "docker push ${DOCKERHUB_REPO_FRONT}:latest"
            }
        }
    }
    post {
        success {
            echo "✅ Pipeline succeeded — images pushed successfully"
        }
        failure {
            echo "❌ Pipeline failed at stage: ${env.STAGE_NAME}"
        }
    }
}