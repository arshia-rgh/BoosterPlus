SHELL := /bin/sh
# CI and runs by hand call preparation-check without the root Makefile (card #1032).
export GOSUMDB := sum.golang.org
.DEFAULT_GOAL := help
GOVULNCHECK_DATABASE ?= https://vuln.go.dev
# Without -trimpath Go keys its build cache on the source directory, so every
# card worktree would compile and store these packages again (card #1035).
export GOFLAGS := $(strip $(filter-out -trimpath,$(GOFLAGS)) -trimpath)
.PHONY: help host-check validate preflight config-check pull up status logs smoke migrate-status migrate-plan migrate-up release rollback backup backup-verify restore-drill restore-point-drill pre-commit staging-test docker-build
.PHONY: data-prepare artifact-sign artifact-verify release-resume rollback-resume backup-init backup-recover
.PHONY: monitor monitor-notify monitor-status monitor-test monitor-quiet dashboard mail-prepare data-tls-renew mail-tls-reload data-tls-rehearsal
.PHONY: webmail-prepare webmail-open
webmail-prepare:
	python3 deploy/manage.py webmail-prepare
webmail-open:
	python3 deploy/open_webmail.py
.PHONY: media-backup pitr-start pitr-status pitr-snapshot
.PHONY: backup-scheduled
backup-scheduled:
	python3 deploy/manage.py backup-scheduled

.PHONY: backup-retention
backup-retention:
	python3 deploy/manage.py backup-retention
.PHONY: media-config
media-config:
	python3 deploy/manage.py media-config
help host-check data-prepare mail-prepare artifact-sign artifact-verify validate preflight config-check pull up status logs smoke migrate-status migrate-plan migrate-up release release-resume rollback rollback-resume backup backup-init backup-verify backup-recover restore-drill restore-point-drill monitor monitor-notify monitor-status monitor-test monitor-quiet dashboard media-backup pitr-start pitr-status pitr-snapshot data-tls-renew mail-tls-reload:
	python3 deploy/manage.py $@
docker-build:
	docker build -t boosterplus-gateway:local gateway
staging-test:
	python3 -u deploy/staging.py
.PHONY: self-hosted-test self-hosted-smoke
# Disposable local containers only; set GATEWAY_IMAGE to a locally built gateway image.
data-tls-rehearsal:
	python3 -u deploy/tls_rehearsal.py
self-hosted-test:
	python3 -u deploy/self_hosted_test.py
self-hosted-smoke:
	python3 -u deploy/self_hosted_test.py --protocol-only
.PHONY: preparation-check config-test runtime-config-test infrastructure-audit
infrastructure-audit:
	python3 -u deploy/scan_infrastructure.py
config-test:
	python3 -u deploy/config_test.py
runtime-config-test:
	python3 -u deploy/config_test.py --runtime
preparation-check: webmail-template-test outside-check-test media-transfer-check
	python3 -m unittest discover -s deploy -p 'test_*.py'
	PYTHONPYCACHEPREFIX=$(CURDIR)/.cache/python python3 -m compileall -q deploy
	$(MAKE) config-test
.PHONY: media-transfer-check
media-transfer-check:
	cd media-transfer && go mod tidy -diff && go mod verify
	cd media-transfer && go vet ./... && ../../.tools/gosec -quiet ./...
	@case "$(GOVULNCHECK_DATABASE)" in https://vuln.go.dev|https://storage.googleapis.com/go-vulndb) ;; *) printf '%s\n' 'Use an official live Go vulnerability database endpoint.' >&2; exit 1 ;; esac
	cd media-transfer && ../../.tools/govulncheck -db "$(GOVULNCHECK_DATABASE)" ./...
	cd media-transfer && go test -race -count=1 ./...
	cd media-transfer && go build -trimpath -o ../.cache/media-transfer .
pre-commit: webmail-template-test outside-check-test
	python3 -m unittest discover -s deploy -p 'test_*.py'
	$(MAKE) docker-build
	python3 ../scripts/scan-image.py boosterplus-gateway:local
	$(MAKE) staging-test
	$(MAKE) runtime-config-test infrastructure-audit self-hosted-test

.PHONY: watchdog
watchdog:
	python3 deploy/watchdog.py

.PHONY: load-test
load-test:
	python3 deploy/load.py

.PHONY: qualification-init qualification-check initial-launch-check
qualification-init:
	python3 deploy/qualification.py init
qualification-check:
	python3 deploy/qualification.py check
initial-launch-check:
	python3 deploy/qualification.py initial-launch-check

.PHONY: webmail-template-test
webmail-template-test:
	node webmail/test_template.cjs

.PHONY: outside-check-test
outside-check-test:
	node --test --test-timeout=20000 outside-check/outside-check.test.mjs

.PHONY: webmail-browser-test
# Requires the explicitly prepared isolated .test mailbox; never target live mail.
webmail-browser-test:
	node webmail/browser_test.cjs

.PHONY: webmail-cache-test
webmail-cache-test:
	python3 webmail/cache_test.py
