import { ethers } from "ethers";

export interface NetworkJuryConfig {
  sepolia: string[];
  localhost: string[];
}

/**
 * Configuration dédiée des membres du jury prédéfinis au déploiement.
 *
 * - `localhost` : Comptes Hardhat standards #1, #2 et #3 (le compte #0 étant le déployeur/owner,
 *   et les comptes #4+ servant d'entreprises soumissionnaires).
 * - `sepolia` : Adresses Ethereum des membres du jury sur Sepolia.
 *   Vous pouvez modifier directement le tableau `sepolia` ci-dessous OU définir la variable
 *   d'environnement `SEPOLIA_JURY_MEMBERS` (adresses séparées par des virgules dans `.env`)
 *   sans jamais modifier le code Solidity.
 */
export const PREDEFINED_JURY_CONFIG: NetworkJuryConfig = {
  localhost: [
    "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
    "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC",
    "0x90F79bf6EB2c4f870365E785982E1f101E93b906",
  ],
  sepolia: [
    "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
    "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC",
    "0x90F79bf6EB2c4f870365E785982E1f101E93b906",
  ],
};

function parseEnvAddressList(raw?: string): string[] | null {
  if (!raw || !raw.trim()) {
    return null;
  }
  return raw
    .split(",")
    .map((addr) => addr.trim())
    .filter((addr) => addr.length > 0);
}

/**
 * Récupère la liste brute des membres du jury selon le réseau ciblé.
 */
export function getRawJuryMembersForNetwork(chainId: number, networkName: string): string[] {
  const isSepolia = chainId === 11155111 || networkName.toLowerCase() === "sepolia";

  if (isSepolia) {
    const fromEnv = parseEnvAddressList(process.env.SEPOLIA_JURY_MEMBERS);
    return fromEnv ?? PREDEFINED_JURY_CONFIG.sepolia;
  }

  const fromLocalEnv = parseEnvAddressList(process.env.LOCAL_JURY_MEMBERS);
  return fromLocalEnv ?? PREDEFINED_JURY_CONFIG.localhost;
}

/**
 * Valide strictement la liste des adresses des membres du jury avant déploiement :
 * - Aucune liste vide
 * - Aucune adresse invalide (format Ethereum requis)
 * - Aucune adresse nulle (0x0000000000000000000000000000000000000000)
 * - Aucun doublon (insensible à la casse)
 */
export function validateJuryMembers(addresses: string[], contextLabel = "déploiement"): string[] {
  if (!Array.isArray(addresses) || addresses.length === 0) {
    throw new Error(
      `Validation du jury échouée (${contextLabel}) : au moins une adresse de membre du jury doit être configurée.`
    );
  }

  const seen = new Set<string>();
  const checksummed: string[] = [];

  for (let i = 0; i < addresses.length; i++) {
    const candidate = (addresses[i] ?? "").trim();

    if (!candidate || !ethers.isAddress(candidate)) {
      throw new Error(
        `Validation du jury échouée (${contextLabel}) : adresse invalide à l'index ${i} ("${candidate}").`
      );
    }

    const normalized = ethers.getAddress(candidate);

    if (normalized === ethers.ZeroAddress) {
      throw new Error(
        `Validation du jury échouée (${contextLabel}) : l'adresse nulle (${ethers.ZeroAddress}) est interdite à l'index ${i}.`
      );
    }

    const lower = normalized.toLowerCase();
    if (seen.has(lower)) {
      throw new Error(
        `Validation du jury échouée (${contextLabel}) : adresse dupliquée détectée (${normalized}).`
      );
    }

    seen.add(lower);
    checksummed.push(normalized);
  }

  return checksummed;
}
