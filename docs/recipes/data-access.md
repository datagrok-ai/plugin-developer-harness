# Data access: connections, queries, scripts, containers

Public skills: **create-docker-container**, **manage-credentials**, **cache-function-results**,
**create-script-handler**. Help: `help/develop/how-to/db/access-data.md`, `help/develop/how-to/db/db-in-plugin.md`,
`help/develop/how-to/packages/docker-containers.md`, `help/develop/how-to/packages/python-functions.md` and
`help/develop/how-to/packages/manage-credentials.md`.

## Connections and queries

- **All in one plugin:** `public/packages/SureChembl/`. It has a database container (`dockerfiles/`), a connection
  pointing to it (`connections/surechembl.json`, with `"server": "${Surechembl<DockerContainer>}"`), and annotated
  queries with caching (`queries/queries.sql`: `--name`, `--connection`, `--input`, `--meta.cache`).
- **The simplest query file:** `public/packages/Samples/queries/postgres-northwind.sql`.
- **Calling a query from code:** `await grok.data.query('Pkg:queryName', {params})`.
- **Placeholders:** `${VAR}` in a connection file is filled from environment variables at publish time, and the
  publish fails if one is missing. Never commit passwords: use placeholders or credentials.
- **A plugin's own Postgres schema:** `public/packages/Biologics/databases/biologics/` (forward-only migrations),
  and `help/develop/how-to/db/db-in-plugin.md`.

## Scripts in a plugin

- Python: `public/packages/Samples/scripts/python/bmi.py` (`#name`, `#language`, `#input`, `#output`, `#test`).
  `public/packages/Dendrogram/scripts/distance.py` is a realistic one, and
  `public/packages/Curves/scripts/calculateMSR.py` adds `#environment` and `#top-menu`.
- R: `public/packages/NLP/scripts/sentiment.R`. JS: `public/packages/Samples/scripts/js/validate-email.js`.
- Call one with `await grok.functions.call('Pkg:scriptName', {...})`.
- Python and R scripts need the stand's scripting containers. BDD features must not run them (see the BDD rules in
  [../testing.md](../testing.md)), so test them with package tests.

## Docker containers

- **The smallest:** `public/packages/ApiTests/dockerfiles/apitests-docker-test1/`. A Flask app, a `Dockerfile` with
  a non-root user, and `container.json` (`{"memory": 256, "cpu": 1}`).
- **Calling it:** `public/packages/Boltz1/src/utils/boltz-service.ts`:
  `grok.dapi.docker.dockerContainers.filter('<name>').first()`, then `fetchProxy(id, '/path', params)`.
- `grok publish` builds and pushes the image. The stand needs a registry and permission, so ask the developer
  before relying on containers.

## Credentials

- Package and connection credentials live on the server. `public/packages/ApiSamples/scripts/misc/package-credentials.js`
  shows reading them.
- Never put a key or password in code, settings, tests or logs.

## Caching

- `meta.cache` on a function or query caches its results (`help/develop/how-to/functions/cache-function-results.md`).
- Cache what is slow and stable. Invalidate on a schedule (`meta.cache.invalidateOn`).
