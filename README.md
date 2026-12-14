<div align="center">
  <img src="./assets/banner.png" alt="astro" width="480" />
</div>

# @astro-mc/storage-helper

Typed storage wrapper with driver abstraction and in-memory caching for **Minecraft Bedrock Script API**.

---

- [Installation](#installation)
- [Setup](#setup)
- [Usage](#usage)
- [Cached Tables](#cached-tables)

## Installation

```bash
npm install @astro-mc/storage-helper
```

## Setup

Initialize a storage driver once on server startup.

### Remote SQLite Server (BDS via `@minecraft/server-net`)

Requires `@astro-mc/storage-server` running on your host:

```typescript
import { StorageHelper, RemoteHttpDriver } from "@astro-mc/storage-helper";

StorageHelper.setDriver(new RemoteHttpDriver({
    url: "http://127.0.0.1:3000",
    secret: "your_generated_hex_secret"
}));
```

### Local World Properties (LZW Compression + Chunking)

```typescript
import { StorageHelper, DynamicPropertyDriver } from "@astro-mc/storage-helper";

StorageHelper.setDriver(new DynamicPropertyDriver());
```

## Usage

```typescript
import { StorageHelper } from "@astro-mc/storage-helper";

interface PlayerProfile {
    balance: number;
    rank: string;
}

const profiles = StorageHelper.getTable<PlayerProfile>("profiles");

await profiles.set("Steve", { balance: 1500, rank: "vip" });
const data = await profiles.get("Steve");
```

## Cached Tables

Use `getCachedTable` for synchronous `0ms` reads during gameplay with automatic background persistence:

```typescript
import { StorageHelper } from "@astro-mc/storage-helper";

const economy = StorageHelper.getCachedTable<number>("economy");

// 1. Load into memory on player join
await economy.load(player.name);

// 2. Synchronous read anywhere in gameplay
const balance = economy.get(player.name) ?? 0;

// 3. Updates memory immediately and syncs to driver in background
economy.set(player.name, balance + 250);

// 4. Free memory on player leave
economy.unload(player.name);
```
