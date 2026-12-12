# Distributing `@willyu1007/web-workbench`

The package ships compiled JavaScript, declarations, CSS and lint presets under
`dist/` and the top-level Markdown guides. Its [manifest](./package.json) sets
public access on GitHub Packages. Keep that visibility for cross-repository installs.

## Registry access

Configure the scope in the consuming project. Put authentication in user or CI
configuration and supply the token through the environment. Keep credentials
out of version control.

```ini
@willyu1007:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}
```

For installs in GitHub Actions, use the consumer repository's `GITHUB_TOKEN`
with `packages: read`. Publishing needs an authorized account with `write:packages`.

## Publish

Use the package's own lockfile from `templates/web-workbench`.

```sh
pnpm install --ignore-workspace --frozen-lockfile
```

Set the new version in `package.json` and verify the target registry and public
access. Select one command for the approved release.

| Release | Command |
| --- | --- |
| Zinc prerelease | `pnpm publish --tag zinc` |
| Stable release | `pnpm publish` |

The `prepublishOnly` script runs the [tests](./TESTING.md) and build before
upload. The build checks generated tokens, compiles TypeScript and copies styles
and lint presets.

## Consume from the registry

Pin the approved version in the consuming project. This example matches the
source manifest.

```sh
pnpm add --save-exact @willyu1007/web-workbench@0.28.0-zinc.55
```

Follow the [installation guide](./README.md#install) for styles, fonts and
grouped imports. Remove `transpilePackages`, `turbopack.root`,
`outputFileTracingRoot` or `preserveSymlinks` overrides only if they were
introduced solely for a former local link. The registry package resolves
React and Next.js peers from the host.

## Local development

Use a published release for consumer development, with one UI-kit version per
consumer repository. An unpinned cross-repository `file:` or `link:` dependency is
unsupported. Any local dependency requires an exact upstream revision, logical
source-hash pin evidence, and a consumer CI verifier. Use published artifacts for release evidence. Follow the repository's
[Contract distribution](https://github.com/willyu1007/My-Workflow-Base/blob/main/docs/context/ecosystem/contract-distribution.md)
rules and keep application-specific adapters in the consumer.
