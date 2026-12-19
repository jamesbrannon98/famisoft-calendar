package config

type EnvironmentConfig struct {
	Addr string `env:"FAMISOFT_CALENDAR_ADDR" envDefault:"127.0.0.1:8484"`
	DB   string `env:"FAMISOFT_CALENDAR_DB" envDefault:"famisoft-calendar.db"`
}
