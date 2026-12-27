# syntax=docker/dockerfile:1

# ---------- Étape 1 : build Maven ----------
FROM eclipse-temurin:17-jdk-jammy AS build
WORKDIR /workspace

# Wrapper + POM d'abord pour profiter du cache des dépendances.
COPY .mvn/ .mvn/
COPY mvnw pom.xml ./
RUN chmod +x mvnw && ./mvnw -B -ntp -DskipTests dependency:go-offline

COPY src ./src
RUN ./mvnw -B -ntp -DskipTests package

# ---------- Étape 2 : runtime ----------
FROM eclipse-temurin:17-jre-jammy
ENV TZ=UTC \
    KB_TESSDATA_DIR=/opt/tessdata
WORKDIR /app

# OCR Tesseract (français + arabe) pour les PDF sans couche texte, et curl pour le healthcheck.
RUN apt-get update \
 && apt-get install -y --no-install-recommends tesseract-ocr tesseract-ocr-fra tesseract-ocr-ara curl \
 && rm -rf /var/lib/apt/lists/* \
 && ln -s "$(dirname "$(find /usr/share/tesseract-ocr -name fra.traineddata | head -n 1)")" /opt/tessdata

COPY --from=build /workspace/target/security-0.0.1-SNAPSHOT.jar /app/app.jar
RUN mkdir -p /data/kb-documents \
 && chown -R 1000:1000 /app /data/kb-documents

USER 1000
EXPOSE 8086

# Sonde applicative : /actuator/health vérifie la base de données (et le disque).
HEALTHCHECK --interval=10s --timeout=5s --start-period=30s --retries=18 \
  CMD curl -fsS http://127.0.0.1:8086/actuator/health | grep -q '"status":"UP"' || exit 1

ENTRYPOINT ["java", "-jar", "/app/app.jar"]
