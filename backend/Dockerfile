FROM python:3.12.13-slim-bookworm AS base

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

# System libraries needed by OpenCV / MediaPipe.
RUN apt-get update \
    && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY pyproject.toml ./
COPY app ./app
RUN pip install --no-cache-dir .

# Only for `docker compose run backend-test`, which mounts the repository over it.
FROM base AS test

RUN pip install --no-cache-dir ".[dev]"
CMD ["python", "-m", "pytest", "-q", "-p", "no:cacheprovider"]

# Last, so it is the stage that is built and deployed by default.
FROM base AS runtime

COPY alembic.ini ./
COPY alembic ./alembic

COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

EXPOSE 8000

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
