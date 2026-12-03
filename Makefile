# Common developer commands. Run `make help` for the list.
.PHONY: help up down api web migrate test test-api test-web e2e prod prod-down lint fmt check

help: ## Show this help
	@grep -E '^[a-z-]+:.*##' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  %-10s %s\n", $$1, $$2}'

up: ## Start PostgreSQL and Redis
	docker compose up -d --wait

down: ## Stop the services
	docker compose down

api: ## Run the API with auto-reload on :8000
	cd backend && uv run fastapi dev app/main.py

web: ## Run the Vite dev server on :5173
	cd frontend && pnpm dev

migrate: ## Apply database migrations
	cd backend && uv run alembic upgrade head

test: test-api test-web ## Run every test suite

test-api: ## Backend tests with coverage (needs Docker)
	cd backend && uv run pytest --cov

test-web: ## Frontend tests with coverage
	cd frontend && pnpm test:coverage

prod: ## Build and run the full stack on http://localhost:8080
	docker compose --profile prod up -d --build --wait

prod-down: ## Stop the full stack
	docker compose --profile prod down

e2e: ## End-to-end tests against the full stack (run `make prod` first)
	cd frontend && pnpm test:e2e

lint: ## Lint and type-check both apps
	cd backend && uv run ruff check . && uv run ruff format --check . && uv run mypy
	cd frontend && pnpm lint && pnpm format:check && pnpm typecheck

fmt: ## Format both apps
	cd backend && uv run ruff format . && uv run ruff check --fix .
	cd frontend && pnpm format

check: lint test ## Everything CI runs
