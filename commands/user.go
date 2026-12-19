package commands

import (
	"bufio"
	"errors"
	"fmt"
	"os"
	"strings"

	"github.com/spf13/cobra"
	"golang.org/x/term"

	"famisoft-calendar/internal/auth"
	"famisoft-calendar/internal/repository"
	"famisoft-calendar/internal/resources"
	"famisoft-calendar/internal/service"
)

func NewUserCommand(service *service.Service) *cobra.Command {
	command := &cobra.Command{
		Use:   "user",
		Short: "List accounts, reset a password, or remove an account",
	}

	list := &cobra.Command{
		Use:   "list",
		Short: "List the accounts",
		Args:  cobra.NoArgs,
		RunE: func(command *cobra.Command, args []string) error {
			return withRepository(service, func(repo repository.RepositoryInterface) error {
				users, err := repo.ListUsers(command.Context())
				if err != nil {
					return err
				}
				if len(users) == 0 {
					fmt.Fprintln(command.OutOrStdout(), "No accounts yet. Start the server in a terminal to create the admin's.")
				}
				for _, u := range users {
					admin := ""
					if u.IsAdmin {
						admin = "\t(admin)"
					}
					fmt.Fprintf(command.OutOrStdout(), "%s%s\n", u.Username, admin)
				}
				return nil
			})
		},
	}

	passwd := &cobra.Command{
		Use:   "passwd <username>",
		Short: "Change an account's password (signs it out everywhere)",
		Args:  cobra.ExactArgs(1),
		RunE: func(command *cobra.Command, args []string) error {
			username := auth.NormalizeUsername(args[0])
			return withRepository(service, func(repo repository.RepositoryInterface) error {
				user, _, err := repo.GetUserByUsername(command.Context(), username)
				if err != nil {
					return err
				}
				hash, err := askNewPassword(command, username)
				if err != nil {
					return err
				}
				if err := repo.SetPasswordHash(command.Context(), user.ID, hash, true); err != nil {
					return err
				}
				fmt.Fprintf(command.OutOrStdout(), "Changed the password for %s and signed it out everywhere.\n", username)
				return nil
			})
		},
	}

	var yes bool
	remove := &cobra.Command{
		Use:   "remove <username>",
		Short: "Remove an account (its events stay)",
		Args:  cobra.ExactArgs(1),
		RunE: func(command *cobra.Command, args []string) error {
			username := auth.NormalizeUsername(args[0])
			return withRepository(service, func(repo repository.RepositoryInterface) error {
				user, _, err := repo.GetUserByUsername(command.Context(), username)
				if err != nil {
					return err
				}
				if user.IsAdmin {
					return errors.New("the admin's account can't be removed")
				}
				if !yes {
					answer, err := prompt(command, fmt.Sprintf("Remove %s? Their events stay. [y/N] ", user.Username))
					if err != nil {
						return err
					}
					if a := strings.ToLower(strings.TrimSpace(answer)); a != "y" && a != "yes" {
						fmt.Fprintln(command.OutOrStdout(), "Nothing removed.")
						return nil
					}
				}
				if err := repo.DeleteUser(command.Context(), user.ID); err != nil {
					return err
				}
				fmt.Fprintf(command.OutOrStdout(), "Removed %s.\n", user.Username)
				return nil
			})
		},
	}
	remove.Flags().BoolVarP(&yes, "yes", "y", false, "don't ask for confirmation")

	command.AddCommand(list, passwd, remove)
	return command
}

func withRepository(service *service.Service, run func(repository.RepositoryInterface) error) error {
	res, err := resources.New(service)
	if err != nil {
		return err
	}
	defer res.Close()
	return run(res.Repository)
}

func createAdmin(command *cobra.Command, repo repository.RepositoryInterface) error {
	out := command.ErrOrStderr()
	fmt.Fprintln(out, "No accounts yet. Create the admin's account.")
	var username string
	for {
		answer, err := prompt(command, "Username: ")
		if err != nil {
			return err
		}
		username = auth.NormalizeUsername(answer)
		if err := auth.CheckUsername(username); err != nil {
			fmt.Fprintf(out, "%s. Try again.\n", capitalize(err.Error()))
			continue
		}
		break
	}
	hash, err := askNewPassword(command, username)
	if err != nil {
		return err
	}
	user, err := repo.CreateUser(command.Context(), username, hash, true)
	if err != nil {
		return err
	}
	fmt.Fprintf(out, "Created %s, the admin. Sign in, then use Family code in the sidebar to let others join.\n",
		user.Username)
	return nil
}

func askNewPassword(command *cobra.Command, username string) (string, error) {
	fmt.Fprintf(command.ErrOrStderr(), "Passwords need at least %d characters; a few unrelated words make a good one.\n", auth.MinPasswordLength)
	for {
		password, err := readSecret(command, "New password: ")
		if err != nil {
			return "", err
		}
		if err := auth.CheckPassword(password, username); err != nil {
			if !isTerminal() {
				return "", err
			}
			fmt.Fprintf(command.ErrOrStderr(), "%s. Try again.\n", capitalize(err.Error()))
			continue
		}
		if isTerminal() {
			again, err := readSecret(command, "Same password again: ")
			if err != nil {
				return "", err
			}
			if again != password {
				fmt.Fprintln(command.ErrOrStderr(), "The passwords don't match. Try again.")
				continue
			}
		}
		return auth.HashPassword(command.Context(), password)
	}
}

var stdinLines = bufio.NewReader(os.Stdin)

func isTerminal() bool { return term.IsTerminal(int(os.Stdin.Fd())) }

func readSecret(command *cobra.Command, label string) (string, error) {
	if !isTerminal() {
		line, err := stdinLines.ReadString('\n')
		if err != nil && line == "" {
			return "", err
		}
		return strings.TrimRight(line, "\r\n"), nil
	}
	fmt.Fprint(command.ErrOrStderr(), label)
	b, err := term.ReadPassword(int(os.Stdin.Fd()))
	fmt.Fprintln(command.ErrOrStderr())
	if err != nil {
		return "", fmt.Errorf("read password: %w", err)
	}
	return string(b), nil
}

func prompt(command *cobra.Command, label string) (string, error) {
	fmt.Fprint(command.ErrOrStderr(), label)
	line, err := stdinLines.ReadString('\n')
	if err != nil && line == "" {
		return "", err
	}
	return line, nil
}

func capitalize(s string) string {
	if s == "" {
		return s
	}
	return strings.ToUpper(s[:1]) + s[1:]
}
