// localStorage와 같은 모양의 테스트용 저장소.
export class MemoryStorage {
  #map = new Map();

  getItem(key) {
    return this.#map.has(key) ? this.#map.get(key) : null;
  }

  setItem(key, value) {
    this.#map.set(key, String(value));
  }

  removeItem(key) {
    this.#map.delete(key);
  }

  keys() {
    return [...this.#map.keys()];
  }
}
