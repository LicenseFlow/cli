# Changelog

All notable changes to the LicenseFlow CLI (`@licenseflowplus/cli`) will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.4.0](https://github.com/Lade007/seamless-ux-studio/compare/sdk-cli-vv2.3.1...sdk-cli-vv2.4.0) (2026-12-07)


### Features

* **horizon:** implement go sdk parity, cli bundle test fixture, and operator docs ([6dc9b49](https://github.com/Lade007/seamless-ux-studio/commit/6dc9b49e173f2e2008ad6fa0c4b7c3e688b42f29))
* implement core authorization and governance control plane in Supabase edge function and tests ([e540f2c](https://github.com/Lade007/seamless-ux-studio/commit/e540f2c074a471faf5802acd7f1e2c8584bfc394))
* **milestone-5:** implement rust/java revocation parity, soc2 verify-bundle cli, prometheus alerts, and mutating webhook ([c5f8d7a](https://github.com/Lade007/seamless-ux-studio/commit/c5f8d7a4dc2111b7a1142c48fe4711d98f7e2eca))
* **platform:** consolidate duplicate pages, modernize sidebar, enforce tier gating, and align CLI/SDK canonical endpoints ([e2d2d68](https://github.com/Lade007/seamless-ux-studio/commit/e2d2d68404960b9e555cb8af56379cba28ae5bb9))
* real-time revocation listener in JS SDK, CLI kill-switch diagnostic test, and self-hosted telemetry profile ([e6b83f1](https://github.com/Lade007/seamless-ux-studio/commit/e6b83f1d959ce33921adc5134d03b3075122d554))


### Bug Fixes

* **security:** Update axios from 1.13.6 to 1.13.6-aikido.6 ([94d9f45](https://github.com/Lade007/seamless-ux-studio/commit/94d9f454466e1bf44a6a698065a61736092e3bc2))
* **security:** update systeminformation from 5.31.4 to 5.33.15 ([aabeeaf](https://github.com/Lade007/seamless-ux-studio/commit/aabeeaf665c10fd54344fec82558e20144a2cf13))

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
