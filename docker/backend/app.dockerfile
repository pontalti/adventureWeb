# syntax=docker/dockerfile:1

# Builds the Spring Boot backend (Maven multi-module project in ../adventure).
#
# Unlike place-web, the backend is not cloned from Git: its sources come from the
# local folder passed as the `backend` build context (see docker-compose.yml,
# `additional_contexts`). Point BACKEND_DIR elsewhere if the folders are not siblings.

# ---------- build ----------
FROM maven:3-eclipse-temurin-25-alpine AS build
WORKDIR /workspace

COPY --from=backend . .

# Full build with tests (unit, slice, end-to-end and ArchUnit).
# The cache mount keeps ~/.m2 between builds, so dependencies download once.
RUN --mount=type=cache,target=/root/.m2 \
    mvn -B -ntp clean verify

# ---------- runtime ----------
FROM eclipse-temurin:25-jre-alpine
LABEL maintainer="Gustavo Pontalti"

# Remote debugging on 8000; suspend=n so the container starts without a client.
ENV JAVA_TOOL_OPTIONS="-agentlib:jdwp=transport=dt_socket,server=y,suspend=n,address=*:8000"

WORKDIR /app
COPY --from=build /workspace/adventure-bootstrap/target/adventure.jar adventure.jar
EXPOSE 8080 8000
CMD ["java", "-jar", "adventure.jar"]
