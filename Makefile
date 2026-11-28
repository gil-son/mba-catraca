.PHONY: up down gates seed logs ps load-test

# Sobe tudo a partir de um clone limpo, com a seed carregada, sem nenhum passo extra.
up:
	./scripts/up.sh

# Derruba tudo que a subida iniciou (containers e rede do projeto).
down:
	./scripts/down.sh

# Roda os gates do projeto (typecheck + testes automatizados) dentro de container.
gates:
	./scripts/gates.sh

# Recarrega a seed (idempotente).
seed:
	docker compose exec -T app npm run seed

logs:
	docker compose logs -f app

ps:
	docker compose ps

# Rajada de concorrência do passo 15 do Fluxo do avaliador. Uso: make load-test E=<eventId>
load-test:
	./scripts/load-test.sh $(E)
