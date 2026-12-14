export interface IStorageDriver {
    get<T>(table: string, key: string): Promise<T | undefined>;
    set<T>(table: string, key: string, value: T): Promise<void>;
    delete(table: string, key: string): Promise<boolean>;
    has(table: string, key: string): Promise<boolean>;
    keys(table: string): Promise<string[]>;
    clear(table: string): Promise<void>;
}
