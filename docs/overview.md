---
title: Overview
description: What this project is, its mission, and what is still undecided.
---

# Overview

## Mission

An experiment: use Claude to talk about the game **Path of Exile 2** (PoE2) and to build
helper-tools for it. *(Source: the user, at project start, 2026-11-28.)*

## Scope (current)

- **Knowledge:** collect game information and organise it in `docs/`. Facts come mostly
  from official websites and popular community databases; see [sources](sources.md).
- **Helper-tools:** listed in [tools](tools/_index.md). The first one is the
  [passive tree viewer](tools/passive-tree-viewer.md).

## Tech

Plain ES modules with no build step. Everything runs in Docker; see
[how to run](how-to-run.md).

## Not decided yet

These gaps stay open until we agree on them:

- Who uses the tools beyond the user. The code and docs are public on GitHub
  (<https://github.com/vatvit/poe2>, decided 2026-11-29), but there's no hosted version:
  you run it locally.
- License. None chosen yet, so all rights are reserved by default.
