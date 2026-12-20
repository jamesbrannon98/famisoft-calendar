package service

import (
	"log/slog"

	"famisoft-web/internal/config"
)

type Service struct {
	Config config.EnvironmentConfig
	Logger *slog.Logger
	Name   string
}

func NewService(config config.EnvironmentConfig, logger *slog.Logger) *Service {
	return &Service{
		Config: config,
		Logger: logger,
		Name: "famisoft-web",
	}
}