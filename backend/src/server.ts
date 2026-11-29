import express from "express";
import type { Request, Response } from "express";
import cors from "cors";
import multer from "multer";
import dotenv from "dotenv";
import { computeOfflineCid, uploadBufferToPinata } from "./ipfsService.js";
import { PhaseAutomationService } from "./phaseAutomationService.js";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

// Démarrage du service de surveillance et d'automatisation des phases (node-cron + Ethers.js)
const phaseAutomation = new PhaseAutomationService();
phaseAutomation.start();

// Stockage temporaire en mémoire RAM (limite : 10 Mo par PDF)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === "application/pdf") {
      cb(null, true);
    } else {
      cb(new Error("Seuls les fichiers PDF sont acceptés."));
    }
  },
});

// Route 1 : Calculer le CID sans uploader (Phase Soumission Entreprise)
app.post(
  "/api/ipfs/hash-only",
  upload.single("file"),
  async (req: Request, res: Response): Promise<void> => {
    try {
      if (!req.file) {
        res.status(400).json({ error: "Aucun fichier PDF fourni." });
        return;
      }

      const cid = await computeOfflineCid(req.file.buffer);
      res.status(200).json({ cid });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Erreur calcul CID" });
    }
  }
);

// Route 2 : Uploader réellement sur Pinata (Création AO & Révélation Entreprise)
app.post(
  "/api/ipfs/upload",
  upload.single("file"),
  async (req: Request, res: Response): Promise<void> => {
    try {
      if (!req.file) {
        res.status(400).json({ error: "Aucun fichier PDF fourni." });
        return;
      }

      const cid = await uploadBufferToPinata(
        req.file.buffer,
        req.file.originalname
      );

      res.status(200).json({
        cid,
        gatewayUrl: `https://gateway.pinata.cloud/ipfs/${cid}`,
      });
    } catch (error: any) {
      console.error("Erreur Pinata:", error.response?.data || error.message);
      res.status(500).json({ error: "Échec de l'upload sur Pinata IPFS." });
    }
  }
);

// Route 3 : Statut du service d'automatisation des phases et historique des transitions
app.get("/api/automation/status", (_req: Request, res: Response): void => {
  res.status(200).json(phaseAutomation.getStatus());
});

// Route 4 : Déclenchement immédiat d'une vérification de synchronisation (ex: juste après un vote engageant le quorum)
app.post("/api/automation/check-now", async (_req: Request, res: Response): Promise<void> => {
  await phaseAutomation.scanAndAdvanceTenders("http-trigger");
  res.status(200).json(phaseAutomation.getStatus());
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`Serveur Backend IPFS & Automatisation démarré sur http://localhost:${PORT}`);
});
