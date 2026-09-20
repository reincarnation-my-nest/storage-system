import { world } from "@minecraft/server";import { Storage } from "./storage";
;

const DB_PREFIX = "verzium_db:";

export class StorageHelper {
    private readonly CHUNK_LIMIT = 30000;

    /**
     *
     * Creating a Storage
     *
     * @param name
     */
    public createStorage(name: string): void {
        const dbs = this.getStorageList();
        if (dbs.includes(name)) {
            throw new Error("Storage " + name + " already created!");
        }
        dbs.push(name);
        world.setDynamicProperty(`${DB_PREFIX}__index`, JSON.stringify(dbs));
    }

    /**
     *
     * Delete a Storage
     *
     * @param name
     */
    public deleteStorage(name: string): void {
        const dbs = this.getStorageList();
        const index = dbs.indexOf(name);
        if (index === -1) {
            throw new Error("Storage " + name + " not finded");
        }

        const prefix = `${DB_PREFIX}${name}:`;
        for (const key of world.getDynamicPropertyIds()) {
            if (key.startsWith(prefix)) {
                world.setDynamicProperty(key, undefined);
            }
        }

        dbs.splice(index, 1);
        world.setDynamicProperty(`${DB_PREFIX}__index`, JSON.stringify(dbs));
    }

    /**
     *
     * Checking if a Storage exists
     *
     * @param name
     * @returns Storage exists value
     */
    public storageExists(name: string): boolean {
        return this.getStorageList().includes(name);
    }

    public listStorages(): string[] {
        return this.getStorageList();
    }

    public getStorage(name: string): Storage {
        return new Storage(this, name);
    }

/*public set<T>(Storage: string, table: string, key: string, value: T): void {
        this.ensureStorageExists(Storage);
        const fullKey = this.buildKey(Storage, table, key);

        const rawJson = JSON.stringify(value);
        const compressed = this.lzwEncode(rawJson);

        if (compressed.length <= this.CHUNK_LIMIT) {
            this.clearChunks(fullKey);
            world.setDynamicProperty(fullKey, "LZW:" + compressed);
            return;
        }

        this.clearChunks(fullKey);

        let chunkIndex = 0;
        for (let offset = 0; offset < compressed.length; offset += this.CHUNK_LIMIT) {
            const chunk = compressed.slice(offset, offset + this.CHUNK_LIMIT);
            world.setDynamicProperty(`${fullKey}_ch${chunkIndex}`, chunk);
            chunkIndex++;
        }

        world.setDynamicProperty(fullKey, `CHUNKED:${chunkIndex}`);
        this.updateTableIndex(Storage, table, key, "add");
    }*/

    public set<T>(Storage: string, table: string, key: string, value: T): void {
        this.ensureStorageExists(Storage);
        let fullKey = this.buildKey(Storage, table, key);

        let rawJson = JSON.stringify(value);
        let compressed = this.lzwEncode(rawJson);

        this.clearChunks(fullKey);

        if (compressed.length <= this.CHUNK_LIMIT) {
            world.setDynamicProperty(fullKey, "LZW:" + compressed);
        } else {
            let chunkIndex = 0;
            for (let offset = 0; offset < compressed.length; offset += this.CHUNK_LIMIT) {
                let chunk = compressed.slice(offset, offset + this.CHUNK_LIMIT);
                world.setDynamicProperty(`${fullKey}_ch${chunkIndex}`, chunk);
                chunkIndex++;
            }
            world.setDynamicProperty(fullKey, `CHUNKED:${chunkIndex}`);
        }

        this.updateTableIndex(Storage, table, key, "add");
    }

    public get<T = any>(Storage: string, table: string, key: string): T | undefined {
        const fullKey = this.buildKey(Storage, table, key);
        const meta = world.getDynamicProperty(fullKey) as string | undefined;

        if (meta === undefined) return undefined;

        let compressedData = "";

        if (meta.startsWith("LZW:")) {
            compressedData = meta.slice(4);
        } else if (meta.startsWith("CHUNKED:")) {
            const chunkCount = parseInt(meta.split(":")[1], 10);

            for (let i = 0; i < chunkCount; i++) {
                const chunk = world.getDynamicProperty(`${fullKey}_ch${i}`) as string | undefined;
                if (chunk === undefined) return undefined; // data error (uncorrupted)
                compressedData += chunk;
            }
        } else {
            try {
                return JSON.parse(meta) as T;
            } catch {
                return undefined;
            }
        }

        try {
            const decompressedJson = this.lzwDecode(compressedData);
            return JSON.parse(decompressedJson) as T;
        } catch {
            return undefined;
        }
    }

    public delete(Storage: string, table: string, key: string): void {
        const fullKey = this.buildKey(Storage, table, key);
        this.clearChunks(fullKey);
        world.setDynamicProperty(fullKey, undefined);

        this.updateTableIndex(Storage, table, key, "remove");
    }

    private clearChunks(fullKey: string): void {
        const meta = world.getDynamicProperty(fullKey) as string | undefined;
        if (meta && meta.startsWith("CHUNKED:")) {
            const chunkCount = parseInt(meta.split(":")[1], 10);
            for (let i = 0; i < chunkCount; i++) {
                world.setDynamicProperty(`${fullKey}_ch${i}`, undefined);
            }
        }
    }

    public getAll<T = any>(Storage: string, table: string): Record<string, T> {
        this.ensureStorageExists(Storage);

        const result: Record<string, T> = {};
        const keys = this.get<string[]>(Storage, table, "__table_keys__") || [];

        for (const key of keys) {
            const value = this.get<T>(Storage, table, key);
            if (value !== undefined) {
                result[key] = value;
            }
        }

        return result;
    }

    public clearTable(Storage: string, table: string): void {
        const keys = this.get<string[]>(Storage, table, "__table_keys__") || [];
        for (const key of keys) {
            const fullKey = this.buildKey(Storage, table, key);
            this.clearChunks(fullKey);
            world.setDynamicProperty(fullKey, undefined);
        }
        world.setDynamicProperty(this.buildKey(Storage, table, "__table_keys__"), undefined);
    }

    public clearStorage(Storage: string): void {
        this.ensureStorageExists(Storage);
        const prefix = `${DB_PREFIX}${Storage}:`;
        for (const key of world.getDynamicPropertyIds()) {
            if (key.startsWith(prefix)) {
                world.setDynamicProperty(key, undefined);
            }
        }
    }

    public clearAll(): void {
        for (const key of world.getDynamicPropertyIds()) {
            if (key.startsWith(DB_PREFIX)) {
                world.setDynamicProperty(key, undefined);
            }
        }
    }

    private buildKey(Storage: string, table: string, key: string): string {
        return `${DB_PREFIX}${Storage}:${table}:${key}`;
    }

    private ensureStorageExists(Storage: string): void {
        if (!this.storageExists(Storage)) {
            this.createStorage(Storage);
        }
    }

    private getStorageList(): string[] {
        const raw = world.getDynamicProperty(`${DB_PREFIX}__index`) as string | undefined;
        if (raw) {
            try {
                return JSON.parse(raw);
            } catch {
                return [];
            }
        }
        return [];
    }

    private lzwEncode(s: string): string {
        let dict: Record<string, number> = {};
        let data = (s + "").split("");
        let out = [];
        let currChar;
        let phrase = data[0];
        let code = 256;

        for (let i = 1; i < data.length; i++) {
            currChar = data[i];
            if (dict[phrase + currChar] != null) {
                phrase += currChar;
            } else {
                out.push(phrase.length > 1 ? dict[phrase] : phrase.charCodeAt(0));
                dict[phrase + currChar] = code;
                code++;
                phrase = currChar;

                if (code >= 4096) {
                    dict = {};
                    code = 256;
                }
            }
        }
        out.push(phrase.length > 1 ? dict[phrase] : phrase.charCodeAt(0));
        return out.map((c) => String.fromCharCode(c)).join("");
    }

    private lzwDecode(s: string): string {
        let dict: Record<number, string> = {};
        let data = (s + "").split("");
        let currChar = data[0];
        let oldPhrase = currChar;
        let out = [currChar];
        let code = 256;
        let phrase;

        for (let i = 1; i < data.length; i++) {
            let currCode = data[i].charCodeAt(0);
            if (currCode < 256) {
                phrase = data[i];
            } else {
                phrase = dict[currCode] ? dict[currCode] : oldPhrase + currChar;
            }
            out.push(phrase);
            currChar = phrase.charAt(0);
            dict[code] = oldPhrase + currChar;
            code++;
            oldPhrase = phrase;

            if (code >= 4096) {
                dict = {};
                code = 256;
            }
        }
        return out.join("");
    }

    private updateTableIndex(
        Storage: string,
        table: string,
        key: string,
        action: "add" | "remove",
    ): void {
        if (key === "__table_keys__") return;

        const indexKey = "__table_keys__";
        let keys = this.get<string[]>(Storage, table, indexKey) || [];

        if (action === "add" && !keys.includes(key)) {
            keys.push(key);
            this.set(Storage, table, indexKey, keys);
        } else if (action === "remove") {
            const index = keys.indexOf(key);
            if (index !== -1) {
                keys.splice(index, 1);
                this.set(Storage, table, indexKey, keys);
            }
        }
    }
}
