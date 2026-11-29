export interface StoredTenderMeta {
  title: string;
  reference: string;
  description: string;
  cid: string;
  createdAt: number;
}

const TENDER_META_KEY = 'tenderchain_metadata_by_cid';
const TENDER_ID_META_KEY = 'tenderchain_metadata_by_id';
const ENTITY_NAMES_KEY = 'tenderchain_entity_names';

export class TenderMetadataStore {
  static saveByCid(cid: string, meta: Omit<StoredTenderMeta, 'cid' | 'createdAt'>): void {
    if (!cid) return;
    try {
      const all = this.getAll();
      // Ne pas écraser un ancien marché partageant le même PDF de test s'il existe déjà
      if (!all[cid]) {
        all[cid] = {
          ...meta,
          cid,
          createdAt: Date.now(),
        };
        localStorage.setItem(TENDER_META_KEY, JSON.stringify(all));
      }
    } catch (e) {
      console.warn('Impossible de sauvegarder les métadonnées locales:', e);
    }
  }

  static saveByTenderId(
    contractAddress: string,
    tenderId: number,
    cid: string,
    meta: Omit<StoredTenderMeta, 'cid' | 'createdAt'>
  ): void {
    if (!contractAddress || !tenderId) return;
    try {
      const raw = localStorage.getItem(TENDER_ID_META_KEY);
      const map: Record<string, StoredTenderMeta> = raw ? JSON.parse(raw) : {};
      const key = `${contractAddress.toLowerCase()}_${tenderId}`;
      map[key] = {
        ...meta,
        cid,
        createdAt: Date.now(),
      };
      localStorage.setItem(TENDER_ID_META_KEY, JSON.stringify(map));
    } catch (e) {
      console.warn('Impossible de sauvegarder les métadonnées par tenderId:', e);
    }
  }

  static getForTender(
    contractAddress: string,
    tenderId: number,
    cid: string
  ): StoredTenderMeta | null {
    if (contractAddress && tenderId) {
      try {
        const raw = localStorage.getItem(TENDER_ID_META_KEY);
        if (raw) {
          const map: Record<string, StoredTenderMeta> = JSON.parse(raw);
          const byId = map[`${contractAddress.toLowerCase()}_${tenderId}`];
          if (byId) return byId;
        }
      } catch {}
    }
    return this.getByCid(cid);
  }

  static getByCid(cid: string): StoredTenderMeta | null {
    if (!cid) return null;
    const all = this.getAll();
    return all[cid] || null;
  }

  static getAll(): Record<string, StoredTenderMeta> {
    try {
      const raw = localStorage.getItem(TENDER_META_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  static saveEntityName(address: string, name: string): void {
    if (!address || !name.trim()) return;
    try {
      const raw = localStorage.getItem(ENTITY_NAMES_KEY);
      const map: Record<string, string> = raw ? JSON.parse(raw) : {};
      map[address.toLowerCase()] = name.trim();
      localStorage.setItem(ENTITY_NAMES_KEY, JSON.stringify(map));
    } catch {}
  }

  static getEntityName(address: string): string | undefined {
    if (!address) return undefined;
    try {
      const raw = localStorage.getItem(ENTITY_NAMES_KEY);
      const map: Record<string, string> = raw ? JSON.parse(raw) : {};
      return map[address.toLowerCase()];
    } catch {
      return undefined;
    }
  }
}
