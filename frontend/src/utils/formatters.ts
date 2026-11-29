import { TenderPhase, type TenderData } from '../types';

/**
 * Formate une adresse Ethereum sous la forme 0x1234...5678
 */
export function formatAddress(address: string | null | undefined, chars = 4): string {
  if (!address) return '';
  if (address.length <= chars * 2 + 2) return address;
  return `${address.substring(0, chars + 2)}...${address.substring(address.length - chars)}`;
}

/**
 * Formate un timestamp Unix (secondes) en date lisible en français
 */
export function formatDateTime(timestampInSeconds: number | bigint): string {
  if (!timestampInSeconds || Number(timestampInSeconds) === 0) return 'Non définie';
  const date = new Date(Number(timestampInSeconds) * 1000);
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date);
}

/**
 * Retourne l'échéance active correspondant à la phase courante du marché
 */
export function getActivePhaseDeadline(t: TenderData): number {
  switch (t.etat) {
    case TenderPhase.Soumission:
      return t.dateFinSoumission;
    case TenderPhase.RevelationOffres:
      return t.dateFinRevelationOffres;
    case TenderPhase.EngagementVotes:
      return t.dateFinEngagementVotes;
    case TenderPhase.RevelationVotes:
      return t.dateFinRevelationVotes;
    case TenderPhase.QuorumNonAtteint:
      return t.dateDebutPhase > 0 ? t.dateDebutPhase + 120 : 0;
    default:
      return 0;
  }
}

/**
 * Calcule et formate le temps restant avant une date limite (avec secondes pour les phases courtes)
 */
export function formatRemainingTime(deadlineTimestampInSeconds: number | bigint): string {
  if (!deadlineTimestampInSeconds || Number(deadlineTimestampInSeconds) === 0) {
    return '—';
  }

  const now = Math.floor(Date.now() / 1000);
  const diff = Number(deadlineTimestampInSeconds) - now;

  if (diff <= 0) return 'Échéance atteinte (synchronisation blockchain...)';

  const days = Math.floor(diff / 86400);
  const hours = Math.floor((diff % 86400) / 3600);
  const minutes = Math.floor((diff % 3600) / 60);
  const seconds = diff % 60;

  if (days > 0) {
    return `${days}j ${hours}h restants`;
  }
  if (hours > 0) {
    return `${hours}h ${minutes}min restants`;
  }
  if (minutes > 0) {
    return `${minutes}m ${seconds < 10 ? `0${seconds}` : seconds}s restants`;
  }
  return `${seconds}s restantes`;
}

/**
 * Formate un montant en Wei en ETH lisible
 */
export function formatEth(weiAmount: bigint | string | number): string {
  try {
    const wei = BigInt(weiAmount);
    const eth = Number(wei) / 1e18;
    return `${eth.toLocaleString('fr-FR', { maximumFractionDigits: 4 })} ETH`;
  } catch {
    return `${weiAmount} Wei`;
  }
}

/**
 * Déclenche le téléchargement d'un fichier JSON local (ex: sauvegarde de secret salt/engagement)
 */
export function downloadJsonFile(filename: string, data: object): void {
  const jsonString = `data:text/json;charset=utf-8,${encodeURIComponent(JSON.stringify(data, null, 2))}`;
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute('href', jsonString);
  downloadAnchor.setAttribute('download', filename);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
}

/**
 * Lit un fichier JSON sélectionné par l'utilisateur
 */
export function readJsonFile<T = unknown>(file: File): Promise<T> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        resolve(json);
      } catch {
        reject(new Error("Le fichier fourni n'est pas un JSON valide."));
      }
    };
    reader.onerror = () => reject(new Error('Erreur de lecture du fichier.'));
    reader.readAsText(file);
  });
}
