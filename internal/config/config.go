package config

type EnvironmentConfig struct {
	Addr string `env:"FAMISOFT_WEB_ADDR" envDefault:"127.0.0.1:8484"`
	DB   string `env:"FAMISOFT_WEB_DB" envDefault:"famisoft-web.db"`
}
