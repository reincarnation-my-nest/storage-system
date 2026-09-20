import { StorageHelper } from "./storage-helper";

export class Table {
    constructor(
        private helper: StorageHelper,
        private storageName: string,
        private tableName: string,
    ) {}

    public set<T>(key: string, value: T): void {
        this.helper.set(this.storageName, this.tableName, key, value);
    }

    public get<T = any>(key: string): T | undefined {
        return this.helper.get<T>(this.storageName, this.tableName, key);
    }

    public delete(key: string): void {
        this.helper.delete(this.storageName, this.tableName, key);
    }

    public getAll<T = any>(): Record<string, T> {
        return this.helper.getAll<T>(this.storageName, this.tableName);
    }

    public clear(): void {
        this.helper.clearTable(this.storageName, this.tableName);
    }
}
