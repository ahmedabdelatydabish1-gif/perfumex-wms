# API image. The official ASP.NET runtime image includes ICU, which Arabic culture support needs,
# so do not set InvariantGlobalization in this image.
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY . .
RUN dotnet publish src/PerfumexWms.Api/PerfumexWms.Api.csproj -c Release -o /app/publish --no-self-contained

FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS final
WORKDIR /app
COPY --from=build /app/publish .
ENV ASPNETCORE_URLS=http://+:8080
EXPOSE 8080
ENTRYPOINT ["dotnet", "PerfumexWms.Api.dll"]
   