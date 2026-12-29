PYTHON ?= python3.11
VENV := analytics/.venv
PIP := $(VENV)/bin/pip

.PHONY: help env install lint format test test-api test-web test-analytics migrate seed up down logs clean

help:
	@echo "ctv-ad-inspector"
	@echo ""
	@echo "  make env              Copy .env.example to .env if missing"
	@echo "  make install          Install API, web, and analytics dependencies"
	@echo "  make lint             Lint all packages"
	@echo "  make format           Format all packages"
	@echo "  make test             Run tests for all packages"
	@echo "  make migrate          Apply SQL migrations with DATABASE_URL"
	@echo "  make seed             Load SYNTHETIC delivery events into Postgres"
	@echo "  make up               Start postgres, api, and web with Docker Compose"
	@echo "  make down             Stop Docker Compose services"
	@echo "  make logs             Follow Docker Compose logs"

env:
	@if [ ! -f .env ]; then cp .env.example .env; echo "Created .env from .env.example"; else echo ".env already exists"; fi

install: env
	npm --prefix api install
	npm --prefix web install
	$(PYTHON) -m venv $(VENV)
	$(PIP) install --upgrade pip
	$(PIP) install -e "./analytics[dev]"

lint:
	npm --prefix api run lint
	npm --prefix api run format:check
	npm --prefix web run lint
	npm --prefix web run format:check
	cd analytics && .venv/bin/ruff check .
	cd analytics && .venv/bin/ruff format --check .

format:
	npm --prefix api run format
	npm --prefix web run format
	cd analytics && .venv/bin/ruff check --fix .
	cd analytics && .venv/bin/ruff format .

test: test-api test-web test-analytics

test-api:
	npm --prefix api test

test-web:
	npm --prefix web test

test-analytics:
	cd analytics && .venv/bin/pytest

migrate:
	npm --prefix api run migrate

seed:
	cd analytics && .venv/bin/python -m ctv_analytics.seed

up: env
	docker compose up --build

down:
	docker compose down

logs:
	docker compose logs -f

clean:
	rm -rf api/dist api/node_modules api/coverage
	rm -rf web/.next web/node_modules web/coverage
	rm -rf analytics/.venv analytics/.pytest_cache analytics/.ruff_cache
	docker compose down -v
