import { StorageHelper } from "./storage-helper";
import { Table } from "./table";

export class Storage {
    constructor(
        private helper: StorageHelper,
        private storageName: string,
    ) {}

    /**
     *
     * Getting an existing table
     *
     * @param tableName
     * @returns
     */
    public table(tableName: string): Table {
        return new Table(this.helper, this.storageName, tableName);
    }

    /**
     *
     * Clearing an existing table
     *
     * @param tableName
     */
    public clearTable(tableName: string): void {
        this.helper.clearTable(this.storageName, tableName);
    }

    /**
     * Clears the entire storage
     */
    public clear(): void {
        this.helper.clearStorage(this.storageName);
    }

    /**
     *
     * Deletes the entire storage
     *
     */
    public delete(): void {
        this.helper.deleteStorage(this.storageName);
    }

    /**
     *
     * Checks if a storage exists
     *
     * @returns
     */
    public exists(): boolean {
        return this.helper.storageExists(this.storageName);
    }
}
