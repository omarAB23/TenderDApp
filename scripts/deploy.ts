import { network } from "hardhat";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import {
  getRawJuryMembersForNetwork,
  validateJuryMembers,
} from "../config/jury.config.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface DeployedNetworkRecord {
  chainId: number;
  networkName: string;
  registryAddress: string;
  tenderManagerAddress: string;
  deployedAt: string;
}

interface DeployedContractsConfig {
  activeNetwork: string;
  chainId: number;
  registryAddress: string;
  tenderManagerAddress: string;
  networks: Record<string, DeployedNetworkRecord>;
}

/**
 * Met à jour uniquement les variables publiques VITE_* dans frontend/.env
 * sans jamais exposer de clé privée ni écraser les autres variables frontend.
 */
function updateFrontendEnvFile(
  envPath: string,
  chainId: number,
  registryAddress: string,
  tenderManagerAddress: string
): void {
  const existingLines = fs.existsSync(envPath)
    ? fs.readFileSync(envPath, "utf8").split(/\r?\n/)
    : [];

  const preservedMap = new Map<string, string>();
  for (const line of existingLines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    // Sécurité : n'inclure que les variables publiques VITE_*
    if (key.startsWith("VITE_")) {
      preservedMap.set(key, val);
    }
  }

  if (!preservedMap.has("VITE_API_BASE_URL")) {
    preservedMap.set("VITE_API_BASE_URL", "http://localhost:4000");
  }
  preservedMap.set("VITE_CHAIN_ID", String(chainId));
  preservedMap.set("VITE_REGISTRY_ADDRESS", registryAddress);
  preservedMap.set("VITE_TENDER_MANAGER_ADDRESS", tenderManagerAddress);

  const orderedKeys = [
    "VITE_API_BASE_URL",
    "VITE_CHAIN_ID",
    "VITE_REGISTRY_ADDRESS",
    "VITE_TENDER_MANAGER_ADDRESS",
    ...Array.from(preservedMap.keys()).filter(
      (k) =>
        ![
          "VITE_API_BASE_URL",
          "VITE_CHAIN_ID",
          "VITE_REGISTRY_ADDRESS",
          "VITE_TENDER_MANAGER_ADDRESS",
        ].includes(k)
    ),
  ];

  const content =
    orderedKeys.map((k) => `${k}=${preservedMap.get(k)}`).join("\n") + "\n";

  fs.writeFileSync(envPath, content, "utf8");
}

function updateFrontendDeployedContractsJson(
  jsonPath: string,
  networkKey: string,
  chainId: number,
  registryAddress: string,
  tenderManagerAddress: string
): void {
  let existing: DeployedContractsConfig = {
    activeNetwork: networkKey,
    chainId,
    registryAddress,
    tenderManagerAddress,
    networks: {},
  };

  if (fs.existsSync(jsonPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
      if (parsed && typeof parsed === "object" && parsed.networks) {
        existing.networks = parsed.networks;
      }
    } catch {
      // Recréation propre si JSON invalide
    }
  }

  existing.activeNetwork = networkKey;
  existing.chainId = chainId;
  existing.registryAddress = registryAddress;
  existing.tenderManagerAddress = tenderManagerAddress;
  existing.networks[networkKey] = {
    chainId,
    networkName: networkKey,
    registryAddress,
    tenderManagerAddress,
    deployedAt: new Date().toISOString(),
  };

  fs.mkdirSync(path.dirname(jsonPath), { recursive: true });
  fs.writeFileSync(jsonPath, JSON.stringify(existing, null, 2) + "\n", "utf8");
}

function syncFrontendAbis(rootDir: string): void {
  const pairs = [
    {
      artifactPath: path.join(rootDir, "artifacts", "contracts", "Registry.sol", "Registry.json"),
      targetPath: path.join(rootDir, "frontend", "src", "config", "abis", "RegistryABI.ts"),
      exportName: "REGISTRY_ABI",
    },
    {
      artifactPath: path.join(
        rootDir,
        "artifacts",
        "contracts",
        "TenderManager.sol",
        "TenderManager.json"
      ),
      targetPath: path.join(
        rootDir,
        "frontend",
        "src",
        "config",
        "abis",
        "TenderManagerABI.ts"
      ),
      exportName: "TENDER_MANAGER_ABI",
    },
  ];

  for (const { artifactPath, targetPath, exportName } of pairs) {
    if (fs.existsSync(artifactPath)) {
      const artifact = JSON.parse(fs.readFileSync(artifactPath, "utf8"));
      const tsContent = `export const ${exportName} = ${JSON.stringify(
        artifact.abi,
        null,
        2
      )} as const;\n`;
      fs.writeFileSync(targetPath, tsContent, "utf8");
    }
  }
}

async function main() {
  const connection = await network.create();
  const { ethers } = connection;
  const signers = await ethers.getSigners();

  if (signers.length === 0) {
    throw new Error(
      "Aucun compte déployeur disponible. Vérifiez SEPOLIA_PRIVATE_KEY dans le fichier .env racine."
    );
  }

  const deployer = signers[0];
  const initialOwner = deployer.address;
  const providerNetwork = await ethers.provider.getNetwork();
  const chainId = Number(providerNetwork.chainId);
  const networkName =
    chainId === 11155111
      ? "sepolia"
      : chainId === 31337
      ? "localhost"
      : providerNetwork.name || "unknown";

  // Récupération et validation stricte des adresses prédéfinies du jury
  const rawJuryMembers = getRawJuryMembersForNetwork(chainId, networkName);
  const initialJuryMembers = validateJuryMembers(rawJuryMembers, `réseau ${networkName}`);

  const balance = await ethers.provider.getBalance(initialOwner);

  console.log("==========================================================");
  console.log(`Déploiement TenderChain sur : ${networkName} (Chain ID: ${chainId})`);
  console.log(`Administrateur (initialOwner) : ${initialOwner}`);
  console.log(`Solde du déployeur            : ${ethers.formatEther(balance)} ETH`);
  console.log(`Membres du jury prédéfinis (${initialJuryMembers.length}) :`);
  initialJuryMembers.forEach((member, idx) => {
    console.log(`   [${idx + 1}] ${member}`);
  });
  console.log("==========================================================");

  // 1. Déploiement de Registry.sol
  console.log("1/2 Déploiement du contrat Registry...");
  const RegistryFactory = await ethers.getContractFactory("Registry", deployer);
  const registry = await RegistryFactory.deploy(initialOwner, initialJuryMembers);
  await registry.waitForDeployment();
  const registryAddress = await registry.getAddress();
  console.log(`Registry déployé à l'adresse      : ${registryAddress}`);

  // 2. Déploiement de TenderManager.sol connecté à Registry
  console.log("2/2 Déploiement du contrat TenderManager...");
  const TenderManagerFactory = await ethers.getContractFactory("TenderManager", deployer);
  const tenderManager = await TenderManagerFactory.deploy(initialOwner, registryAddress);
  await tenderManager.waitForDeployment();
  const tenderManagerAddress = await tenderManager.getAddress();
  console.log(`TenderManager déployé à l'adresse : ${tenderManagerAddress}`);

  // 3. Sauvegarde automatique dans les fichiers de configuration du frontend
  const rootDir = path.join(__dirname, "..");
  const frontendEnvPath = path.join(rootDir, "frontend", ".env");
  const deployedContractsJsonPath = path.join(
    rootDir,
    "frontend",
    "src",
    "config",
    "deployedContracts.json"
  );

  updateFrontendEnvFile(frontendEnvPath, chainId, registryAddress, tenderManagerAddress);
  updateFrontendDeployedContractsJson(
    deployedContractsJsonPath,
    networkName,
    chainId,
    registryAddress,
    tenderManagerAddress
  );
  syncFrontendAbis(rootDir);

  console.log("----------------------------------------------------------");
  console.log("Récapitulatif des contrats déployés :");
  console.log(`   Réseau        : ${networkName} (Chain ID: ${chainId})`);
  console.log(`   Owner (Admin) : ${initialOwner}`);
  console.log(`   Registry      : ${registryAddress}`);
  console.log(`   TenderManager : ${tenderManagerAddress}`);
  console.log("Fichiers de configuration frontend mis à jour :");
  console.log("   - frontend/.env");
  console.log("   - frontend/src/config/deployedContracts.json");
  console.log("   - frontend/src/config/abis/{RegistryABI,TenderManagerABI}.ts");
  console.log("==========================================================");
}

main().catch((error) => {
  console.error("Erreur lors du déploiement :", error);
  process.exitCode = 1;
});
