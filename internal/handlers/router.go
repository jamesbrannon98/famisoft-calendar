package handlers

import (
	"context"
	"fmt"
	"log/slog"
	"net"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"famisoft-calendar/internal/resources"
	"famisoft-calendar/internal/service"
	"famisoft-calendar/web"
)

var (
	gracefulShutdownDelay = 10 * time.Second
	hardShutdownDelay     = 5 * time.Second
)

func StartRouter(ctx context.Context, service *service.Service, resources *resources.Resources) error {
	ctx, cancel := signal.NotifyContext(ctx, os.Interrupt, syscall.SIGINT, syscall.SIGTERM)
	defer cancel()

	ln, err := net.Listen("tcp", service.Config.Addr)
	if err != nil {
		return fmt.Errorf("listen on %q: %w", service.Config.Addr, err)
	}

	ongoingCtx, stopOngoing := context.WithCancel(context.WithoutCancel(ctx))
	defer stopOngoing()

	handler, err := New(resources.Repository, web.Dist(), service.Logger)
	if err != nil {
		return err
	}
	server := &http.Server{
		Handler:           handler,
		BaseContext:       func(net.Listener) context.Context { return ongoingCtx },
		ErrorLog:          slog.NewLogLogger(service.Logger.Handler(), slog.LevelWarn),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       30 * time.Second,
		WriteTimeout:      30 * time.Second,
		IdleTimeout:       2 * time.Minute,
	}

	errCh := make(chan error, 1)
	go func() {
		errCh <- server.Serve(ln)
	}()

	service.Logger.Info("Starting http server", "name", service.Name, "addr", ln.Addr().String(), "db", service.Config.DB)
	for _, u := range openURLs(ln.Addr()) {
		service.Logger.Info("Open in a browser", "url", u)
	}

	select {
	case err := <-errCh:
		return fmt.Errorf("serve: %w", err)
	case <-ctx.Done():
	}
	cancel()

	service.Logger.Info("Shutting down", "grace", gracefulShutdownDelay)
	shutdownCtx, cancelShutdown := context.WithTimeout(context.Background(), gracefulShutdownDelay)
	defer cancelShutdown()
	err = server.Shutdown(shutdownCtx)
	stopOngoing()
	if err != nil {
		service.Logger.Warn("Requests still running after the grace period; cancelled them", "err", err)
		time.Sleep(hardShutdownDelay)
		return fmt.Errorf("graceful shutdown: %w", err)
	}

	service.Logger.Info("Http server stopped")
	return nil
}

func openURLs(a net.Addr) []string {
	tcp, ok := a.(*net.TCPAddr)
	if !ok {
		return nil
	}
	if !tcp.IP.IsUnspecified() {
		return []string{fmt.Sprintf("http://%s", tcp.String())}
	}
	urls := []string{fmt.Sprintf("http://localhost:%d", tcp.Port)}
	addrs, err := net.InterfaceAddrs()
	if err != nil {
		return urls
	}
	for _, ia := range addrs {
		ipNet, ok := ia.(*net.IPNet)
		if !ok {
			continue
		}
		ip := ipNet.IP.To4()
		if ip == nil {
			continue
		}
		tailscale := ip[0] == 100 && ip[1]&0xC0 == 64 // 100.64.0.0/10
		if !ip.IsPrivate() && !tailscale {
			continue
		}
		urls = append(urls, fmt.Sprintf("http://%s:%d", ip, tcp.Port))
	}
	return urls
}
