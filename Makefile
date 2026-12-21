
# Do we do EXE or naw?
ifeq ($(OS),Windows_NT)
EXE := .exe
endif

NAME := famisoft-web
BIN     := bin/$(NAME)$(EXE)

.PHONY: build build-web build-server build-rpi run-server run-web

build: build-web build-server

build-web:
	cd web && npm install

build-server:
	go build -o $(BIN) .

build-rpi:
	$env:GOOS="linux"; $env:GOARCH="arm64"; go build -o bin/famisoft-web-linux-arm64 .; Remove-Item Env:GOOS, Env:GOARCH

run-server: 
	$(BIN) http

run-web:
	cd web && npm run dev
