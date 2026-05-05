/**
 * CI + CD — Service ML (Python / FastAPI) dans un seul pipeline.
 * - CI : conteneur Python, dépendances, compileall, pytest + couverture (XML compatible plugin Cobertura).
 * - CD : build image Docker, push Docker Hub, apply k8s + rollout ml-api.
 *
 * Prérequis Jenkins : Docker, credentials dockerhub + kubeconfig (comme les autres CD).
 * Adapter DOCKERHUB_REPO si besoin.
 */
pipeline {
    agent any

    environment {
        CI_PYTHON_IMAGE = 'python:3.12-bookworm'
        DOCKERHUB_REPO = 'feresadouani/ml-service'
        IMAGE_TAG = "${env.BUILD_NUMBER}"
        DOCKERHUB_CRED_ID = 'dockerhub'
        VAGRANT_NODE_IP = '192.168.1.194'
        PROMETHEUS_NODEPORT = '31443'
        GRAFANA_NODEPORT = '31272'
        PROMETHEUS_URL = "http://${VAGRANT_NODE_IP}:${PROMETHEUS_NODEPORT}"
        GRAFANA_URL = "http://${VAGRANT_NODE_IP}:${GRAFANA_NODEPORT}"
    }

    options {
        timestamps()
        disableConcurrentBuilds(abortPrevious: true)
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('CI — Python (tests & couverture)') {
            steps {
                sh '''
                    set -e
                    docker run --rm \
                      -v "$WORKSPACE:/workspace" \
                      -w /workspace/ml_service \
                      "$CI_PYTHON_IMAGE" \
                      bash -ce "pip install --no-cache-dir -r requirements.txt -r requirements-dev.txt && mkdir -p reports coverage && python -m compileall -q . && pytest --tb=short -q --junitxml=reports/junit.xml --cov=. --cov-report=term --cov-report=xml:coverage/coverage.xml"
                '''
            }
        }

        stage('CD — Image Docker') {
            steps {
                dir('ml_service') {
                    sh "docker build -t ${DOCKERHUB_REPO}:${IMAGE_TAG} ."
                }
            }
        }

        stage('CD — Login Docker Hub') {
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

        stage('CD — Push image') {
            steps {
                sh "docker push ${DOCKERHUB_REPO}:${IMAGE_TAG}"
                sh "docker tag ${DOCKERHUB_REPO}:${IMAGE_TAG} ${DOCKERHUB_REPO}:latest"
                sh "docker push ${DOCKERHUB_REPO}:latest"
            }
        }
/*
        stage('CD — Déploiement Kubernetes') {
            steps {
                withCredentials([file(credentialsId: 'kubeconfig', variable: 'KUBECONFIG')]) {
                    sh '''
                        kubectl apply -f k8s/ml-deployment.yaml
                        kubectl apply -f k8s/ml-service.yaml
                        if kubectl get crd servicemonitors.monitoring.coreos.com >/dev/null 2>&1; then
                          kubectl apply -f monitoring/servicemonitor-pi-apps.yaml
                        else
                          echo "CRD ServiceMonitor absent — scrape manuel ml-api-service:8000/metrics"
                        fi
                        kubectl rollout restart deployment/ml-api
                        kubectl rollout status deployment/ml-api --timeout=180s
                    '''
                }
            }
        }
*/
        stage('Monitoring endpoints') {
            steps {
                echo "Prometheus: ${PROMETHEUS_URL}"
                echo "Grafana: ${GRAFANA_URL}"
                echo "Métriques ML: GET /metrics sur le service ml-api (NodePort 30009)."
                echo "Dashboard: monitoring/grafana-pi-apps-dashboard.json"
            }
        }
    }

    post {
        always {
            junit allowEmptyResults: true, testResults: 'ml_service/reports/junit.xml'
            archiveArtifacts allowEmptyArchive: true, artifacts: 'ml_service/coverage/**'
            recordCoverage(
                tools: [[parser: 'COBERTURA', pattern: 'ml_service/coverage/coverage.xml']],
                sourceCodeRetention: 'EVERY_BUILD'
            )
        }
        success {
            echo "✅ CI+CD ML — ${DOCKERHUB_REPO}:${IMAGE_TAG}"
        }
        failure {
            echo "❌ Pipeline ML — échec : ${env.STAGE_NAME}"
        }
    }
}
