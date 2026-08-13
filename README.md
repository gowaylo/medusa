<p align="center">
  <a href="https://www.medusajs.com">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://user-images.githubusercontent.com/59018053/229103275-b5e482bb-4601-46e6-8142-244f531cebdb.svg">
    <source media="(prefers-color-scheme: light)" srcset="https://user-images.githubusercontent.com/59018053/229103726-e5b529a3-9b3f-4970-8a1f-c6af37f087bf.svg">
    <img alt="Medusa logo" src="https://user-images.githubusercontent.com/59018053/229103726-e5b529a3-9b3f-4970-8a1f-c6af37f087bf.svg">
    </picture>
  </a>
</p>
<h1 align="center">
  Medusa
</h1>

<h4 align="center">
  <a href="https://docs.medusajs.com">Documentation</a> |
  <a href="https://www.medusajs.com">Website</a>
</h4>

<p align="center">
  Building blocks for digital commerce
</p>
<p align="center">
  <a href="https://github.com/medusajs/medusa/blob/develop/LICENSE">
    <img src="https://img.shields.io/badge/license-open--core-blue.svg" alt="Medusa uses an open-core licensing model." />
  </a>
  <a href="https://github.com/medusajs/medusa/blob/develop/CONTRIBUTING.md">
    <img src="https://img.shields.io/badge/PRs-welcome-brightgreen.svg?style=flat" alt="PRs welcome!" />
  </a>
 <p align="center">
  <a href="https://twitter.com/intent/follow?screen_name=medusajs">
    <img src="https://img.shields.io/twitter/follow/medusajs.svg?label=Follow%20@medusajs" alt="Follow @medusajs" />
  <a href="https://discord.gg/medusajs">
    <img src="https://img.shields.io/badge/chat-on%20discord-7289DA.svg" alt="Discord Chat" />
  </a>
</p>

## Getting Started

The fastest way to get started is with [Medusa Cloud](https://medusajs.com/cloud/). It provides a managed environment optimized for Medusa applications, with automated deployments, scaling, and maintenance. [Get started on Medusa Cloud](https://cloud.medusajs.com)

To set up a Medusa application locally, visit the [Documentation](https://docs.medusajs.com/learn).

## Waylo Local Instance

This fork can be built as the Waylo-controlled Medusa runtime image. The local
helper connects to external Postgres and Redis on the host machine, creates the
Medusa database if needed, builds this Dockerfile, and starts Medusa API + Admin.

```bash
cd /path/to/waylo/medusa
./scripts/start-local-medusa-server.sh wayloecommerce 9001
```

The default instance exposes:

- API: `http://localhost:9001`
- Admin: `http://localhost:9001/app`
- Admin user: `demo@example.com`
- Admin password: `1234`
- Database: `wayloecommerce` on external Postgres at `host.docker.internal:5432`
- Redis: external Redis at `host.docker.internal:6379`

By default this matches Waylo's local Docker services exposed on the host:

```bash
cd /path/to/waylo/waylo
docker compose up -d postgres redis
```

Override external service locations with:

```bash
POSTGRES_HOST=host.docker.internal POSTGRES_PORT=5432 \
REDIS_HOST=host.docker.internal REDIS_PORT=6379 \
  ./scripts/start-local-medusa-server.sh wayloecommerce 9001
```

Override the initial admin credentials with:

```bash
MEDUSA_ADMIN_EMAIL=admin@example.com MEDUSA_ADMIN_PASSWORD=supersecret \
  ./scripts/start-local-medusa-server.sh wayloecommerce 9001
```

Check the instance with:

```bash
curl http://localhost:9001/health
docker logs -f medusa-wayloecommerce
```

The Docker build compiles the Medusa dashboard and can be memory intensive. If
the build fails with `ResourceExhausted` or `cannot allocate memory`, increase
Docker Desktop memory to at least 6 GB; 8 GB is recommended. The Dockerfile uses
Turbo with `--concurrency=2` to reduce peak memory usage during local builds.

## About Medusa

Medusa is a commerce platform with a built-in framework for customization that allows you to build custom commerce applications without reinventing core commerce logic. The framework and modules can be used to support advanced B2B or DTC commerce stores, marketplaces, distributor platforms, PoS systems, service businesses, or similar solutions that need foundational commerce primitives. Medusa's core commerce modules are open-source and freely available on npm. Enterprise Edition features are identified separately in the repository.

Learn more about [Medusa’s architecture](https://docs.medusajs.com/learn/advanced-development/architecture/overview) and [commerce modules](https://docs.medusajs.com/resources/commerce-modules) in the Docs.

## Upgrades & Integrations

Follow the [Release Notes](https://github.com/medusajs/medusa/releases) to keep your Medusa project up-to-date.

Check out all [available Medusa integrations](https://medusajs.com/integrations/).

## Community & Contributions

The core team is available in [GitHub Discussions](https://github.com/medusajs/medusa/discussions), where you can create issues, share ideas, and discuss roadmap.

Our [Contribution Guide](https://github.com/medusajs/medusa/blob/develop/CONTRIBUTING.md) describes how to contribute to the codebase and Docs.

Join our [Discord server](https://discord.gg/medusajs) to meet and discuss with more than 14,000 other community members.

## Other channels

- [GitHub Issues](https://github.com/medusajs/medusa/issues)
- [Community Discord](https://discord.gg/medusajs)
- [Twitter](https://twitter.com/medusajs)
- [LinkedIn](https://www.linkedin.com/company/medusajs)
- [Medusa Blog](https://medusajs.com/blog/)

## License

Medusa uses an open-core model. The core is licensed under the [MIT License](https://github.com/medusajs/medusa/blob/develop/LICENSE). The RBAC-based Enterprise Edition materials identified in [ENTERPRISE-LICENSE.md](https://github.com/medusajs/medusa/blob/develop/ENTERPRISE-LICENSE.md) require a commercial agreement with MedusaJS, Inc.
