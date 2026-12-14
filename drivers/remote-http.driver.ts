import { http, HttpHeader, HttpRequest, HttpRequestMethod } from "@minecraft/server-net";
import { IStorageDriver } from "./storage-driver.interface";

export interface RemoteDriverOptions {
    url: string;
    secret: string;
}

interface ServerResponse<T> {
    ok: boolean;
    data?: T;
    error?: string;
}

export class RemoteHttpDriver implements IStorageDriver {
    private readonly baseUrl: string;
    private readonly secret: string;

    constructor(options: RemoteDriverOptions) {
        this.baseUrl = options.url.replace(/\/+$/, "");
        this.secret = options.secret;
    }

    private async request<T>(endpoint: string, payload: Record<string, unknown>): Promise<T | undefined> {
        const req = new HttpRequest(`${this.baseUrl}/api/storage/${endpoint}`);
        req.method = HttpRequestMethod.Post;
        req.body = JSON.stringify(payload);
        req.headers = [
            new HttpHeader("Content-Type", "application/json"),
            new HttpHeader("Authorization", `Bearer ${this.secret}`)
        ];

        const response = await http.request(req);
        if (response.status !== 200) {
            throw new Error(`[RemoteHttpDriver] HTTP ${response.status}: ${response.body}`);
        }

        const parsed = JSON.parse(response.body) as ServerResponse<T>;
        if (!parsed.ok) {
            throw new Error(`[RemoteHttpDriver] Server error: ${parsed.error ?? "Unknown error"}`);
        }

        return parsed.data;
    }

    public async get<T>(table: string, key: string): Promise<T | undefined> {
        return this.request<T>("get", { table, key });
    }

    public async set<T>(table: string, key: string, value: T): Promise<void> {
        await this.request("set", { table, key, value });
    }

    public async delete(table: string, key: string): Promise<boolean> {
        return (await this.request<boolean>("delete", { table, key })) ?? false;
    }

    public async has(table: string, key: string): Promise<boolean> {
        return (await this.request<boolean>("has", { table, key })) ?? false;
    }

    public async keys(table: string): Promise<string[]> {
        return (await this.request<string[]>("keys", { table })) ?? [];
    }

    public async clear(table: string): Promise<void> {
        await this.request("clear", { table });
    }
}
