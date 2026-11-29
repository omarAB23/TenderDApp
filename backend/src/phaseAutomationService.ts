import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { ethers } from "ethers";
import cron, { type ScheduledTask } from "node-cron";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Charger backend/.env puis fallback sur ../.env (racine Hardhat) sans écraser l'existant
dotenv.config({ path: path.resolve(__dirname, "..", ".env") });
dotenv.config({ path: path.resolve(__dirname, "..", "..", ".env") });

const TENDER_MANAGER_AUTOMATION_ABI = [
  "function prochainAppelOffreId() view returns (uint256)",
  "function peutAvancerPhase(uint256 tenderId) view returns (bool possible, string raison)",
  "function avancerPhase(uint256 tenderId)",
  "function getAppelOffre(uint256 tenderId) view returns (tuple(uint256 id, string cidCahierDesCharges, uint256 dateDebutPhase, uint256 dateFinSoumission, uint256 dateFinRevelationOffres, uint256 dateFinEngagementVotes, uint256 dateFinRevelationVotes, uint256 dureeRevelationOffres, uint256 dureeEngagementVotes, uint256 dureeRevelationVotes, uint256 dureeDeuxiemeSession, uint8 etat, uint256 nombreOffres, uint256 totalMembres, uint256 quorumRequis, uint256 nombreVotesEngages, uint256 votesSessionCourante, uint256 nombreVotesReveles, uint256 numeroSession, uint256 offreGagnanteId, bool estCloture))",
  "event QuorumReached(uint256 indexed tenderId, uint256 numeroSession, uint256 nombreVotesEngages, uint256 quorumRequis)",
  "event VoteCommitted(uint256 indexed tenderId, address indexed membre, uint256 nombreVotesEngages, uint256 quorumRequis, uint256 numeroSession)",
  "event PhaseChanged(uint256 indexed tenderId, uint8 nouvelEtat, uint256 dateDebutPhase, uint256 dateFinPhase)",
] as const;

export interface TransitionLogEntry {
  tenderId: number;
  previousEtat: number;
  numeroSession: number;
  reason: string;
  txHash: string;
  blockNumber: number;
  timestamp: string;
}

export interface AutomationStatusSnapshot {
  enabled: boolean;
  cronSchedule: string;
  relayerAddress: string | null;
  contractAddress: string | null;
  chainId: number;
  isScanning: boolean;
  inFlightTenders: number[];
  lastCheckAt: string | null;
  lastError: string | null;
  recentTransitions: TransitionLogEntry[];
}

interface ResolvedConfig {
  rpcUrl: string;
  privateKey: string;
  contractAddress: string;
  chainId: number;
}

const STALE_LOCK_MS = 180_000; // Sécurité 3 min si un RPC bloque

export class PhaseAutomationService {
  private task: ScheduledTask | null = null;
  private cronExpression: string;
  private isScanning = false;

  // Verrou par (contrat + tenderId + etat + session) pour interdire tout appel en double
  private inFlightLocks = new Map<string, { tenderId: number; startedAt: number; txHash: string | null }>();
  private lastCheckAt: string | null = null;
  private lastError: string | null = null;
  private recentTransitions: TransitionLogEntry[] = [];

  private watchedContractAddress: string | null = null;
  private eventProvider: ethers.JsonRpcProvider | null = null;
  private eventContract: ethers.Contract | null = null;

  constructor(cronExpression = process.env.AUTOMATION_CRON || "*/15 * * * * *") {
    this.cronExpression = cronExpression;
  }

  private resolveConfig(): ResolvedConfig | null {
    const deployedJsonPath = path.resolve(
      __dirname,
      "..",
      "..",
      "frontend",
      "src",
      "config",
      "deployedContracts.json"
    );

    let jsonContractAddress = "";
    let jsonChainId = 11155111;

    if (fs.existsSync(deployedJsonPath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(deployedJsonPath, "utf8")) as {
          tenderManagerAddress?: string;
          chainId?: number;
        };
        if (parsed.tenderManagerAddress) {
          jsonContractAddress = parsed.tenderManagerAddress.trim();
        }
        if (parsed.chainId) {
          jsonChainId = Number(parsed.chainId);
        }
      } catch {
        // Ignorer JSON illisible
      }
    }

    const contractAddress = (
      process.env.TENDER_MANAGER_ADDRESS ||
      process.env.VITE_TENDER_MANAGER_ADDRESS ||
      jsonContractAddress
    ).trim();

    const chainId = Number(process.env.AUTOMATION_CHAIN_ID || jsonChainId || 11155111);

    const defaultRpc =
      chainId === 31337
        ? "http://127.0.0.1:8545"
        : "https://ethereum-sepolia-rpc.publicnode.com";

    const rpcUrl = (
      process.env.AUTOMATION_RPC_URL ||
      process.env.SEPOLIA_RPC_URL ||
      defaultRpc
    ).trim();

    const rawKey = (
      process.env.AUTOMATION_PRIVATE_KEY ||
      process.env.SEPOLIA_PRIVATE_KEY ||
      ""
    ).trim();

    if (!contractAddress || !ethers.isAddress(contractAddress) || contractAddress === ethers.ZeroAddress) {
      this.lastError =
        "Adresse TenderManager non configurée. Déployez le contrat pour activer la surveillance automatique.";
      return null;
    }

    if (!rawKey) {
      this.lastError =
        "Clé privée d'automatisation absente (SEPOLIA_PRIVATE_KEY ou AUTOMATION_PRIVATE_KEY).";
      return null;
    }

    const normalizedKey = rawKey.startsWith("0x") ? rawKey : `0x${rawKey}`;

    return {
      rpcUrl,
      privateKey: normalizedKey,
      contractAddress: ethers.getAddress(contractAddress),
      chainId,
    };
  }

  public start(): void {
    if (this.task) return;

    console.log(
      `[AutoPhase] Service d'automatisation des phases démarré (cron: "${this.cronExpression}")`
    );

    this.task = cron.schedule(this.cronExpression, () => {
      void this.scanAndAdvanceTenders("cron");
    });

    // Vérification immédiate au démarrage (rattrapage si une deadline a expiré pendant un arrêt du serveur)
    void this.scanAndAdvanceTenders("startup");
  }

  public stop(): void {
    if (this.task) {
      this.task.stop();
      this.task = null;
    }
    this.teardownEventListeners();
  }

  private teardownEventListeners(): void {
    if (this.eventContract) {
      void this.eventContract.removeAllListeners();
      this.eventContract = null;
    }
    if (this.eventProvider) {
      this.eventProvider.destroy();
      this.eventProvider = null;
    }
    this.watchedContractAddress = null;
  }

  private ensureEventListeners(cfg: ResolvedConfig): void {
    if (this.watchedContractAddress === cfg.contractAddress && this.eventContract) {
      return;
    }

    this.teardownEventListeners();

    try {
      const provider = new ethers.JsonRpcProvider(cfg.rpcUrl, cfg.chainId);
      provider.on("error", () => {
        // Éviter qu'une coupure temporaire du filtre RPC ne fasse planter le serveur Express
      });

      const contract = new ethers.Contract(
        cfg.contractAddress,
        TENDER_MANAGER_AUTOMATION_ABI,
        provider
      );

      // Aucun arrêt anticipé sur QuorumReached : le scrutin reste ouvert jusqu'à la date limite
      // afin de permettre à tous les membres du jury de voter.

      this.eventProvider = provider;
      this.eventContract = contract;
      this.watchedContractAddress = cfg.contractAddress;
    } catch (err: any) {
      console.warn("[AutoPhase] Écoute temps réel indisponible sur ce RPC, repli sur le cron :", err?.message || err);
    }
  }

  private cleanupStaleLocks(): void {
    const now = Date.now();
    for (const [key, info] of this.inFlightLocks.entries()) {
      if (now - info.startedAt > STALE_LOCK_MS) {
        this.inFlightLocks.delete(key);
      }
    }
  }

  public async scanAndAdvanceTenders(triggerSource = "manual"): Promise<void> {
    if (this.isScanning) {
      return;
    }

    this.cleanupStaleLocks();
    const cfg = this.resolveConfig();
    this.lastCheckAt = new Date().toISOString();

    if (!cfg) {
      return;
    }

    this.ensureEventListeners(cfg);
    this.isScanning = true;

    try {
      const provider = new ethers.JsonRpcProvider(cfg.rpcUrl, cfg.chainId);
      const code = await provider.getCode(cfg.contractAddress);
      if (!code || code === "0x") {
        this.lastError = `Aucun bytecode trouvé à l'adresse TenderManager ${cfg.contractAddress} (Chain ID ${cfg.chainId}).`;
        provider.destroy();
        return;
      }

      const wallet = new ethers.Wallet(cfg.privateKey, provider);
      const contract = new ethers.Contract(
        cfg.contractAddress,
        TENDER_MANAGER_AUTOMATION_ABI,
        wallet
      );

      const getNextIdFn = contract.getFunction("prochainAppelOffreId");
      const getAppelOffreFn = contract.getFunction("getAppelOffre");
      const peutAvancerFn = contract.getFunction("peutAvancerPhase");
      const avancerPhaseFn = contract.getFunction("avancerPhase");

      const nextIdBig: bigint = await getNextIdFn();
      const totalTenders = Number(nextIdBig) - 1;

      this.lastError = null;

      for (let tenderId = 1; tenderId <= totalTenders; tenderId++) {
        try {
          const ao = await getAppelOffreFn(BigInt(tenderId));
          const etat = Number(ao.etat);
          const numeroSession = Number(ao.numeroSession);

          // États terminaux : Cloture (4) et QuorumNonAtteintFinal (6)
          if (etat === 4 || etat === 6) {
            continue;
          }

          const lockKey = `${cfg.contractAddress.toLowerCase()}:${tenderId}:${etat}:${numeroSession}`;
          if (this.inFlightLocks.has(lockKey)) {
            continue;
          }

          // 1. Vérification on-chain basée sur block.timestamp réel de la blockchain
          const [possible, raison] = (await peutAvancerFn(BigInt(tenderId))) as [
            boolean,
            string
          ];
          if (!possible) {
            continue;
          }

          // 2. Simulation sèche (staticCall) avant envoi réel pour éviter tout revert / gas perdu
          await avancerPhaseFn.staticCall(BigInt(tenderId));

          this.inFlightLocks.set(lockKey, {
            tenderId,
            startedAt: Date.now(),
            txHash: null,
          });

          console.log(
            `[AutoPhase][${triggerSource}] Marché #${tenderId} prêt (${raison}) -> envoi de avancerPhase(${tenderId})...`
          );

          try {
            const tx = await avancerPhaseFn(BigInt(tenderId));
            this.inFlightLocks.set(lockKey, {
              tenderId,
              startedAt: Date.now(),
              txHash: tx.hash as string,
            });

            const receipt = await tx.wait(1);
            if (receipt && receipt.status === 1) {
              const entry: TransitionLogEntry = {
                tenderId,
                previousEtat: etat,
                numeroSession,
                reason: raison,
                txHash: receipt.hash as string,
                blockNumber: Number(receipt.blockNumber),
                timestamp: new Date().toISOString(),
              };
              this.recentTransitions.unshift(entry);
              if (this.recentTransitions.length > 30) {
                this.recentTransitions.length = 30;
              }
              console.log(
                `[AutoPhase] Marché #${tenderId} avancé avec succès ! Tx: ${receipt.hash}`
              );
            }
          } finally {
            this.inFlightLocks.delete(lockKey);
          }
        } catch (tenderErr: any) {
          const msg = tenderErr?.shortMessage || tenderErr?.reason || tenderErr?.message || String(tenderErr);
          if (msg.includes("could not decode result data") || tenderErr?.code === "BAD_DATA") {
            const abiMsg =
              `Contrat TenderManager obsolète à l'adresse ${cfg.contractAddress} (ancienne structure sans quorum). Exécutez "npm run deploy:sepolia" pour déployer la nouvelle version.`;
            console.warn(`[AutoPhase] ${abiMsg}`);
            this.lastError = abiMsg;
            break;
          }
          if (!msg.includes("Transition not available")) {
            console.warn(`[AutoPhase] Erreur sur le marché #${tenderId} : ${msg}`);
            this.lastError = `Marché #${tenderId} : ${msg}`;
          }
        }
      }

      provider.destroy();
    } catch (err: any) {
      const msg = err?.shortMessage || err?.message || String(err);
      console.warn(`[AutoPhase] Erreur de surveillance RPC : ${msg}`);
      this.lastError = msg;
    } finally {
      this.isScanning = false;
    }
  }

  public getStatus(): AutomationStatusSnapshot {
    const cfg = this.resolveConfig();
    let relayerAddress: string | null = null;

    if (cfg) {
      try {
        relayerAddress = new ethers.Wallet(cfg.privateKey).address;
      } catch {
        relayerAddress = null;
      }
    }

    const inFlightIds = Array.from(
      new Set(Array.from(this.inFlightLocks.values()).map((v) => v.tenderId))
    );

    return {
      enabled: Boolean(this.task && cfg),
      cronSchedule: this.cronExpression,
      relayerAddress,
      contractAddress: cfg ? cfg.contractAddress : null,
      chainId: cfg ? cfg.chainId : 11155111,
      isScanning: this.isScanning,
      inFlightTenders: inFlightIds,
      lastCheckAt: this.lastCheckAt,
      lastError: this.lastError,
      recentTransitions: this.recentTransitions,
    };
  }
}
