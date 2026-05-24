#!/bin/sh
set -e

CONN="${CENTRALMIND_DATABASE_URL:-postgresql://${DB_USER}:${DB_PASSWORD}@db:5432/${DB_NAME}?sslmode=disable}"
export CONN

awk '/^  connection:/ { print "  connection: " ENVIRON["CONN"]; next } { print }' \
  /config/gateway.yaml.template > /tmp/gateway.yaml

exec gateway start --config /tmp/gateway.yaml --addr ":9090"
