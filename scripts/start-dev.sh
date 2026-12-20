#!/usr/bin/env bash
set -euo pipefail

cleanup() {
  echo ""
  echo "Encerrando APIs..."
  kill 0 2>/dev/null || true
}
trap cleanup EXIT INT TERM

echo "Subindo Identity.API (http://localhost:5001)..."
dotnet run --project backend/src/Services/Identity.API/Identity.API.csproj --urls "http://localhost:5001" &

echo "Subindo Catalog.API (http://localhost:5002)..."
dotnet run --project backend/src/Services/Catalog.API/Catalog.API.csproj --urls "http://localhost:5002" &

echo "Subindo Commerce.API (http://localhost:5003)..."
dotnet run --project backend/src/Services/Commerce.API/Commerce.API.csproj --urls "http://localhost:5003" &

wait
