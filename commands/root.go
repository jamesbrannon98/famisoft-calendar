package commands

import (
	"log/slog"
	"os"

	"github.com/caarlos0/env/v11"
	"github.com/spf13/cobra"

	"famisoft-calendar/internal/config"
	"famisoft-calendar/internal/service"
)

func Execute() {
	logger := slog.New(slog.NewTextHandler(os.Stderr, nil))

	config, err := getConfig()
	if err != nil {
		logger.Error("Error getting environment config", "err", err)
		os.Exit(1)
	}

	service := service.NewService(config, logger)
	rootCommand := newRootCommand(service)

	if err := rootCommand.Execute(); err != nil {
		os.Exit(1)
	}
}

func newRootCommand(svc *service.Service) *cobra.Command {
	rootCommand := &cobra.Command{
		Use:          svc.Name,
		Short:        "A family calendar for the family's own devices",
		SilenceUsage: true,
	}

	rootCommand.AddCommand(NewHTTPCommand(svc))
	rootCommand.AddCommand(NewUserCommand(svc))

	return rootCommand
}

func getConfig() (config.EnvironmentConfig, error) {
	config := config.EnvironmentConfig{}

	if err := env.ParseWithOptions(&config, env.Options{
		RequiredIfNoDef: true,
	}); err != nil {
		return config, err
	}

	return config, nil
}
