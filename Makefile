
# Do we do EXE or naw?
ifeq ($(OS),Windows_NT)
EXE := .exe
endif

NAME := famisoft-web
BIN     := bin/$(NAME)$(EXE)

.PHONY: build build-web build-server run-server

build: build-web build-server

build-web:
	cd web && npm install

build-server:
	go build -o $(BIN) .

run-server: 
	$(BIN) http

