# syntax=docker/dockerfile:1
# Builds the APK, so that nobody needs Android Studio. Use build-apk.sh, not this file directly.
# Pinned by checksum: the same tools every time, and nobody can swap them.
FROM gradle:9.9.4-jdk21-alpine@sha256:0fc337f6b63a01c3f3dc26b7b4cf8d540578e28d07b157d1aee7e0cfb9c8ac1f AS gradle

FROM ghcr.io/cirruslabs/android-sdk:36@sha256:f9b3ea9ed2b5fc9522adae82c7b4622ab7aa54207ef532c8e615a347dca08f31 AS build
COPY --from=gradle /opt/gradle /opt/gradle
ENV GRADLE_USER_HOME=/gradle-cache
WORKDIR /mobile
COPY . .

# "release" is signed with the key from signing/, "debug" is for a quick try without the key.
ARG VARIANT=release
# Another address than the one in gradle.properties.
ARG SITE_URL=

# The key is only mounted for this step: it stays in no image layer.
RUN --mount=type=cache,target=/gradle-cache \
    --mount=type=secret,id=keystore \
    --mount=type=secret,id=password \
    set -eu; \
    if [ "$VARIANT" = release ]; then \
      export KEYSTORE_FILE=/run/secrets/keystore; \
      KEYSTORE_PASSWORD="$(cat /run/secrets/password)"; \
      export KEYSTORE_PASSWORD; \
    fi; \
    /opt/gradle/bin/gradle --no-daemon --console=plain \
      ${SITE_URL:+"-PsiteUrl=$SITE_URL"} ":app:assemble$VARIANT"; \
    mkdir /out; \
    cp "app/build/outputs/apk/$VARIANT/app-$VARIANT.apk" /out/airehab.apk; \
    "$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)/apksigner" \
      verify --print-certs /out/airehab.apk > /out/certificate.txt

FROM scratch
COPY --from=build /out/ /
