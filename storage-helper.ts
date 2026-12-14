import { IStorageDriver } from "./drivers/storage-driver.interface";

export class StorageTable<T> {
    constructor(
        private readonly name: string,
        private readonly getDriver: () => IStorageDriver
    ) {}

    public get(key: string): Promise<T | undefined> {
        return this.getDriver().get<T>(this.name, key);
    }

    public set(key: string, value: T): Promise<void> {
        return this.getDriver().set<T>(this.name, key, value);
    }

    public delete(key: string): Promise<boolean> {
        return this.getDriver().delete(this.name, key);
    }

    public has(key: string): Promise<boolean> {
        return this.getDriver().has(this.name, key);
    }

    public keys(): Promise<string[]> {
        return this.getDriver().keys(this.name);
    }

    public clear(): Promise<void> {
        return this.getDriver().clear(this.name);
    }
}

export class CachedStorageTable<T> {
    private readonly cache: Map<string, T> = new Map();

    constructor(
        private readonly name: string,
        private readonly getDriver: () => IStorageDriver
    ) {}

    public async load(key: string): Promise<T | undefined> {
        const value = await this.getDriver().get<T>(this.name, key);
        if (value !== undefined) {
            this.cache.set(key, value);
        } else {
            this.cache.delete(key);
        }
        return value;
    }

    public async loadAll(): Promise<void> {
        const driver = this.getDriver();
        const allKeys = await driver.keys(this.name);

        for (const key of allKeys) {
            const value = await driver.get<T>(this.name, key);
            if (value !== undefined) {
                this.cache.set(key, value);
            }
        }
    }

    public get(key: string): T | undefined {
        return this.cache.get(key);
    }

    public has(key: string): boolean {
        return this.cache.has(key);
    }

    public getAll(): Map<string, T> {
        return new Map(this.cache);
    }

    public set(key: string, value: T): Promise<void> {
        this.cache.set(key, value);
        return this.getDriver().set<T>(this.name, key, value);
    }

    public delete(key: string): Promise<boolean> {
        this.cache.delete(key);
        return this.getDriver().delete(this.name, key);
    }

    public unload(key: string): void {
        this.cache.delete(key);
    }

    public clearCache(): void {
        this.cache.clear();
    }
}

export class StorageHelper {
    private static driver: IStorageDriver | null = null;

    public static setDriver(driver: IStorageDriver): void {
        this.driver = driver;
    }

    public static getDriver(): IStorageDriver {
        if (!this.driver) {
            throw new Error("[StorageHelper] Storage driver is not initialized. Call StorageHelper.setDriver() first.");
        }
        return this.driver;
    }

    public static getTable<T>(tableName: string): StorageTable<T> {
        return new StorageTable<T>(tableName, () => this.getDriver());
    }

    public static getCachedTable<T>(tableName: string): CachedStorageTable<T> {
        return new CachedStorageTable<T>(tableName, () => this.getDriver());
    }
}
