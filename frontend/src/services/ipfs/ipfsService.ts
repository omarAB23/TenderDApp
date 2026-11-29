import { apiClient } from '../api/apiClient';
import type { IpfsHashOnlyResponse, IpfsUploadResponse } from '../../types';

export const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 Mo

export class IpfsService {
  /**
   * Valide qu'un fichier est bien un PDF et ne dépasse pas la taille maximale.
   */
  static validatePdf(file: File): { valid: boolean; error?: string } {
    if (!file) {
      return { valid: false, error: 'Aucun fichier sélectionné.' };
    }
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      return { valid: false, error: 'Seuls les fichiers PDF sont acceptés.' };
    }
    if (file.size > MAX_FILE_SIZE) {
      return { valid: false, error: 'La taille du fichier ne doit pas dépasser 10 Mo.' };
    }
    return { valid: true };
  }

  /**
   * Calcule le CID IPFS hors ligne sans envoyer le fichier sur Pinata.
   * Utilisé lors de la soumission de l'offre (Commitment) par les entreprises.
   */
  static async computeOfflineCid(file: File): Promise<string> {
    const validation = this.validatePdf(file);
    if (!validation.valid) {
      throw new Error(validation.error);
    }

    const formData = new FormData();
    formData.append('file', file);

    const response = await apiClient.post<IpfsHashOnlyResponse>('/api/ipfs/hash-only', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });

    return response.data.cid;
  }

  /**
   * Envoie le fichier PDF vers Pinata IPFS et récupère son CID ainsi que l'URL passerelle.
   * Utilisé lors de la création d'un appel d'offres (cahier des charges) et lors de la révélation.
   */
  static async uploadPdf(file: File): Promise<IpfsUploadResponse> {
    const validation = this.validatePdf(file);
    if (!validation.valid) {
      throw new Error(validation.error);
    }

    const formData = new FormData();
    formData.append('file', file);

    const response = await apiClient.post<IpfsUploadResponse>('/api/ipfs/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });

    return response.data;
  }

  /**
   * Retourne l'URL de consultation d'un CID via une passerelle IPFS publique
   */
  static getGatewayUrl(cid: string): string {
    if (!cid) return '';
    return `https://gateway.pinata.cloud/ipfs/${cid}`;
  }
}
