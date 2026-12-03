# Changelog

All notable changes to the LicenseFlow CLI (`@licenseflowplus/cli`) will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [2.3.1] - 2026-12-03

### Changed
- Published as `@licenseflowplus/cli`: the `@licenseflow` npm scope is not available. Install with `npm i -g @licenseflowplus/cli`; the `lf` and `licenseflow` commands are unchanged.

### Fixed
- `lf` / `licenseflow` start again. The CLI is now built as a Node ES module (`"type": "module"`, `NodeNext` resolution, `.js` import extensions); 2.3.0 failed on launch with `ERR_MODULE_NOT_FOUND` and could not load at all on Node 18 or 20.
- `npm publish` now runs a smoke check (`lf --version` from the built `dist`), so a CLI that cannot start is never published.

### Changed
- Requires `axios` ^1.21.1 (installed from the public npm registry instead of a private-registry build) and `systeminformation` ^5.33.16, which include current security fixes.

## [2.3.0] - 2026-10-13

- Previous release (not published to npm).
