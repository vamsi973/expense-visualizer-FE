import { Injectable } from '@angular/core';
import { Storage } from '@ionic/storage-angular';

@Injectable({ providedIn: 'root' })
export class StorageService {
  private _storage: Storage | null = null;

  constructor(private storage: Storage) {
    this.init();
  }

  async init() {
    // If using, define drivers here: await this.storage.defineDriver(/*...*/);
    const storage = await this.storage.create();
    this._storage = storage;
  }

  // Set a key/value
  public set(key: string, value: any) {
    return this._storage?.set(key, value);
  }

  // Get a value
  public get(key: string) {
    return this._storage?.get(key);
  }

  // Remove a key
  public remove(key: string) {
    return this._storage?.remove(key);
  }

  // Clear all keys
  public clear() {
    return this._storage?.clear();
  }
}