pipeline {
    agent any
    triggers { githubPush() }
    options { disableConcurrentBuilds() }
    environment {
        PORTAL_IMAGE = "submission-portal:${env.BUILD_NUMBER}"
    }
    stages {
        stage('Check Docker') {
            steps {
                bat 'docker version'
                bat 'docker compose version'
                bat 'if exist junit-*.xml del junit-*.xml'
            }
        }
        stage('Build') {
            steps {
                bat 'docker build -t %PORTAL_IMAGE% .'
            }
        }
        stage('Test with Docker') {
            steps {
                bat 'docker run --name test-run-%BUILD_NUMBER% %PORTAL_IMAGE% npm run test:ci'
            }
            post {
                always {
                    bat returnStatus: true, script: 'docker cp test-run-%BUILD_NUMBER%:/tmp/junit.xml junit-docker.xml'
                    bat returnStatus: true, script: 'docker rm -f test-run-%BUILD_NUMBER%'
                }
            }
        }
        stage('Test with Compose') {
            steps {
                bat 'docker compose run --name compose-test-%BUILD_NUMBER% test'
            }
            post {
                always {
                    bat returnStatus: true, script: 'docker cp compose-test-%BUILD_NUMBER%:/tmp/junit.xml junit-compose.xml'
                    bat returnStatus: true, script: 'docker rm -f compose-test-%BUILD_NUMBER%'
                }
            }
        }
        stage('Deploy') {
            steps {
                bat 'docker compose up -d --no-build portal'
            }
        }
        stage('Push to Docker Hub') {
            steps {
                withCredentials([usernamePassword(credentialsId: 'dockerhub',
                        usernameVariable: 'DH_USER', passwordVariable: 'DH_PASS')]) {
                    bat '''@echo off
                    echo %DH_PASS%| docker login -u %DH_USER% --password-stdin || exit /b 1
                    docker tag %PORTAL_IMAGE% %DH_USER%/submission-portal:%GIT_COMMIT% || exit /b 1
                    docker push %DH_USER%/submission-portal:%GIT_COMMIT% || docker push %DH_USER%/submission-portal:%GIT_COMMIT% || docker push %DH_USER%/submission-portal:%GIT_COMMIT% || exit /b 1
                    docker logout'''
                }
            }
        }
        stage('Health check') {
            steps {
                bat 'docker compose up -d --no-build --wait --wait-timeout 60 portal'
                bat 'curl.exe --fail http://localhost:3000/health'
            }
        }
    }
    post {
        always {
            junit allowEmptyResults: true, testResults: 'junit-*.xml'
        }
    }
}
