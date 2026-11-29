import { ethers } from 'ethers';

/**
 * Génère un secret aléatoire (salt) cryptographiquement sécurisé de 32 octets (bytes32).
 */
export function generateSalt(): string {
  const randomBytes = ethers.randomBytes(32);
  return ethers.hexlify(randomBytes);
}

/**
 * Calcule le hash Keccak256 d'un fichier (ArrayBuffer ou Uint8Array)
 */
export function computeDocumentHash(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = new Uint8Array(buffer);
  return ethers.keccak256(bytes);
}

/**
 * Calcule l'engagement cryptographique (Commitment) pour une offre d'entreprise.
 * 
 * Formule Solidity dans TenderManager.sol :
 * bytes32 hashCalcule = keccak256(
 *     abi.encode(
 *         address(this),
 *         block.chainid,
 *         tenderId,
 *         msg.sender,
 *         montant,
 *         delai,
 *         o.hashDocument,
 *         salt
 *     )
 * );
 */
export function computeOfferCommitment(
  contractAddress: string,
  chainId: number | bigint,
  tenderId: number | bigint,
  companyAddress: string,
  montant: bigint | string | number,
  delai: number | bigint,
  hashDocument: string,
  salt: string
): string {
  const coder = ethers.AbiCoder.defaultAbiCoder();
  const encoded = coder.encode(
    ['address', 'uint256', 'uint256', 'address', 'uint256', 'uint256', 'bytes32', 'bytes32'],
    [
      ethers.getAddress(contractAddress),
      BigInt(chainId),
      BigInt(tenderId),
      ethers.getAddress(companyAddress),
      BigInt(montant),
      BigInt(delai),
      hashDocument,
      salt
    ]
  );
  return ethers.keccak256(encoded);
}

/**
 * Calcule l'engagement cryptographique (Commitment) pour le vote d'un membre du jury.
 * 
 * Formule Solidity dans TenderManager.sol :
 * bytes32 hashCalcule = keccak256(
 *     abi.encode(
 *         address(this),
 *         block.chainid,
 *         tenderId,
 *         msg.sender,
 *         offerId,
 *         salt
 *     )
 * );
 */
export function computeVoteCommitment(
  contractAddress: string,
  chainId: number | bigint,
  tenderId: number | bigint,
  juryAddress: string,
  offerId: number | bigint,
  salt: string
): string {
  const coder = ethers.AbiCoder.defaultAbiCoder();
  const encoded = coder.encode(
    ['address', 'uint256', 'uint256', 'address', 'uint256', 'bytes32'],
    [
      ethers.getAddress(contractAddress),
      BigInt(chainId),
      BigInt(tenderId),
      ethers.getAddress(juryAddress),
      BigInt(offerId),
      salt
    ]
  );
  return ethers.keccak256(encoded);
}

/**
 * Vérifie si une chaîne est une adresse Ethereum valide.
 */
export function isValidEthereumAddress(address: string): boolean {
  try {
    return ethers.isAddress(address);
  } catch {
    return false;
  }
}
