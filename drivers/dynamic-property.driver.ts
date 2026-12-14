import { world } from "@minecraft/server";
import { IStorageDriver } from "./storage-driver.interface";

const CHUNK_SIZE = 16000;

export class DynamicPropertyDriver implements IStorageDriver {
    private buildMetaKey(table: string, key: string): string {
        return `astro:${table}:${key}:meta`;
    }

    private buildChunkKey(table: string, key: string, index: number): string {
        return `astro:${table}:${key}:c${index}`;
    }

    public async get<T>(table: string, key: string): Promise<T | undefined> {
        const metaKey = this.buildMetaKey(table, key);
        const chunkCount = world.getDynamicProperty(metaKey);

        if (typeof chunkCount !== "number" || chunkCount <= 0) {
            return undefined;
        }

        let compressed = "";
        for (let i = 0; i < chunkCount; i++) {
            const chunk = world.getDynamicProperty(this.buildChunkKey(table, key, i));
            if (typeof chunk !== "string") {
                return undefined;
            }
            compressed += chunk;
        }

        const json = this.decompressLzw(compressed);
        return JSON.parse(json) as T;
    }

    public async set<T>(table: string, key: string, value: T): Promise<void> {
        await this.delete(table, key);

        const json = JSON.stringify(value);
        const compressed = this.compressLzw(json);
        const totalChunks = Math.ceil(compressed.length / CHUNK_SIZE) || 1;

        for (let i = 0; i < totalChunks; i++) {
            const slice = compressed.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
            world.setDynamicProperty(this.buildChunkKey(table, key, i), slice);
        }

        world.setDynamicProperty(this.buildMetaKey(table, key), totalChunks);
    }

    public async delete(table: string, key: string): Promise<boolean> {
        const metaKey = this.buildMetaKey(table, key);
        const chunkCount = world.getDynamicProperty(metaKey);

        if (typeof chunkCount !== "number") {
            return false;
        }

        for (let i = 0; i < chunkCount; i++) {
            world.setDynamicProperty(this.buildChunkKey(table, key, i), undefined);
        }

        world.setDynamicProperty(metaKey, undefined);
        return true;
    }

    public async has(table: string, key: string): Promise<boolean> {
        const chunkCount = world.getDynamicProperty(this.buildMetaKey(table, key));
        return typeof chunkCount === "number" && chunkCount > 0;
    }

    public async keys(table: string): Promise<string[]> {
        const prefix = `astro:${table}:`;
        const suffix = `:meta`;
        const result: string[] = [];

        for (const propId of world.getDynamicPropertyIds()) {
            if (propId.startsWith(prefix) && propId.endsWith(suffix)) {
                result.push(propId.slice(prefix.length, -suffix.length));
            }
        }

        return result;
    }

    public async clear(table: string): Promise<void> {
        const tableKeys = await this.keys(table);
        for (const key of tableKeys) {
            await this.delete(table, key);
        }
    }

    private compressLzw(uncompressed: string): string {
        if (!uncompressed) return "";

        const dict = new Map<string, number>();
        for (let i = 0; i < 256; i++) {
            dict.set(String.fromCharCode(i), i);
        }

        let phrase = uncompressed[0];
        const output: number[] = [];
        let code = 256;

        for (let i = 1; i < uncompressed.length; i++) {
            const currChar = uncompressed[i];
            const combined = phrase + currChar;

            if (dict.has(combined)) {
                phrase = combined;
            } else {
                output.push(dict.get(phrase)!);
                dict.set(combined, code++);
                phrase = currChar;
            }
        }

        output.push(dict.get(phrase)!);
        return output.map((c) => String.fromCharCode(c)).join("");
    }

    private decompressLzw(compressed: string): string {
        if (!compressed) return "";

        const dict = new Map<number, string>();
        for (let i = 0; i < 256; i++) {
            dict.set(i, String.fromCharCode(i));
        }

        let currChar = compressed[0];
        let oldPhrase = currChar;
        const out = [currChar];
        let code = 256;
        let phrase: string;

        for (let i = 1; i < compressed.length; i++) {
            const currCode = compressed.charCodeAt(i);
            if (currCode < 256) {
                phrase = compressed[i];
            } else {
                phrase = dict.get(currCode) ?? (oldPhrase + currChar);
            }
            out.push(phrase);
            currChar = phrase[0];
            dict.set(code++, oldPhrase + currChar);
            oldPhrase = phrase;
        }

        return out.join("");
    }
}
