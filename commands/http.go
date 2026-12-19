package commands

import (
	"errors"
	"io"

	"github.com/spf13/cobra"

	"famisoft-calendar/internal/handlers"
	"famisoft-calendar/internal/resources"
	"famisoft-calendar/internal/service"
)

func NewHTTPCommand(service *service.Service) *cobra.Command {
	return &cobra.Command{
		Use:   "http",
		Short: "Start the http server",
		Args:  cobra.NoArgs,
		RunE: func(command *cobra.Command, args []string) error {
			if err := startHTTPServer(command, service); err != nil {
				service.Logger.Error("Failed to start http server", "err", err)
			}
			return nil
		},
	}
}

func startHTTPServer(command *cobra.Command, service *service.Service) error {
	resources, err := resources.New(service)
	if err != nil {
		return err
	}
	defer resources.Close()

	users, err := resources.Repository.CountUsers(command.Context())
	if err != nil {
		return err
	}
	if users == 0 {
		if err := createAdmin(command, resources.Repository); errors.Is(err, io.EOF) {
			return errors.New("there are no accounts yet: run `famisoft-calendar http` once in a terminal to create the admin's account")
		} else if err != nil {
			return err
		}
	}

	return handlers.StartRouter(command.Context(), service, resources)
}
