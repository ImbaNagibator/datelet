# Changesets

This directory is managed by [Changesets](https://github.com/changesets/changesets).

Run `pnpm changeset` to describe a user-facing change, pick a semver bump (`patch`, `minor` or
`major`) and write a short summary — that summary becomes the changelog entry. Commit the generated
markdown file with your PR.

Do not edit `CHANGELOG.md` or bump versions by hand: every push to `main` with pending changesets
runs `changeset version`, builds, publishes any unpublished version to npm and pushes the version
commit and tag back to `main`.
