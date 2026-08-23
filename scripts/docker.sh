#!/usr/bin/env bash
# Run docker. Prefer the current session; if the account is in group docker but
# this process is not (typical for a runner started before usermod), use sg.
set -euo pipefail

user="$(id -un)"
account_in_docker_group() {
  id -nG "$user" 2>/dev/null | grep -qw docker
}

run_with_sg() {
  local cmd
  cmd=$(printf '%q ' docker "$@")
  exec sg docker -c "$cmd"
}

if docker info >/dev/null 2>&1; then
  exec docker "$@"
fi

if account_in_docker_group && sg docker -c 'docker info' >/dev/null 2>&1; then
  run_with_sg "$@"
fi

if sudo -n docker info >/dev/null 2>&1; then
  exec sudo -n docker "$@"
fi

echo "Permission denied connecting to unix:///var/run/docker.sock" >&2
echo "Runner user: ${user}" >&2
echo "Process groups: $(id -nG)" >&2
echo "Account groups: $(id -nG "$user" 2>/dev/null || true)" >&2
getent group docker >&2 || true
ls -l /var/run/docker.sock >&2 || true
echo "Add THIS user to docker, then restart the runner service (not only a terminal):" >&2
echo "  sudo usermod -aG docker ${user}" >&2
echo "  sudo systemctl restart 'actions.runner.*.service'" >&2
exit 1
