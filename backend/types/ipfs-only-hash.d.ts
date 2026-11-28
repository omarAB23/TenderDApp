declare module "ipfs-only-hash" {
  const Hash: {
    of(data: Buffer | Uint8Array): Promise<string>;
  };

  export default Hash;
}