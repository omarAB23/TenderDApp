import axios from "axios";
import FormData from "form-data";
import Hash from "ipfs-only-hash";

export async function computeOfflineCid(
  fileBuffer: Buffer
): Promise<string> {
  return await Hash.of(fileBuffer);
}

export async function uploadBufferToPinata(
  fileBuffer: Buffer,
  originalName: string
): Promise<string> {
  if (!process.env.PINATA_JWT) {
    throw new Error("La variable d'environnement PINATA_JWT est manquante.");
  }

  const formData = new FormData();

  formData.append("file", fileBuffer, {
    filename: originalName,
  });

  formData.append(
    "pinataMetadata",
    JSON.stringify({
      name: `${Date.now()}_${originalName}`,
    })
  );

  const response = await axios.post(
    "https://api.pinata.cloud/pinning/pinFileToIPFS",
    formData,
    {
      maxBodyLength: Infinity,
      headers: {
        ...formData.getHeaders(),
        Authorization: `Bearer ${process.env.PINATA_JWT}`,
      },
    }
  );

  return response.data.IpfsHash;
}