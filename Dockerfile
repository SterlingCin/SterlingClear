FROM node:24-bookworm-slim AS frontend
WORKDIR /src/web
COPY web/package.json web/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY web/index.html web/main.tsx web/style.css web/tsconfig.json ./
RUN npm run build

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS backend
WORKDIR /src
COPY api/Planner.cs api/
COPY demo/Demo.csproj demo/Program.cs demo/
RUN dotnet publish demo/Demo.csproj -c Release -o /out

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=backend /out/ ./
COPY --from=frontend /src/api/wwwroot/ ./wwwroot/
USER $APP_UID
ENTRYPOINT ["dotnet", "Demo.dll"]
