package resources

import (
	"fmt"

	"famisoft-calendar/internal/repository"
	"famisoft-calendar/internal/service"
)

type Resources struct {
	Repository repository.RepositoryInterface
}

func New(service *service.Service) (*Resources, error) {
	repository, err := repository.NewRepository(service)
	if err != nil {
		return nil, fmt.Errorf("open database %q: %w", service.Config.DB, err)
	}
	return &Resources{Repository: repository}, nil
}

func (r *Resources) Close() error {
	return r.Repository.CloseConnection()
}
