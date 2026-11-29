import { REGISTRY_ABI } from './abis/RegistryABI';
import { TENDER_MANAGER_ABI } from './abis/TenderManagerABI';
import deployedContracts from './deployedContracts.json';

const envChainId = Number(import.meta.env.VITE_CHAIN_ID || deployedContracts.chainId || 11155111);

export const SEPOLIA_CHAIN_ID = envChainId;
export const SEPOLIA_HEX_CHAIN_ID = `0x${SEPOLIA_CHAIN_ID.toString(16)}`;
export const DEFAULT_SEPOLIA_RPC_URL =
  import.meta.env.VITE_SEPOLIA_RPC_URL ||
  (SEPOLIA_CHAIN_ID === 31337
    ? 'http://127.0.0.1:8545'
    : 'https://ethereum-sepolia-rpc.publicnode.com');

const rawRegistryAddress =
  import.meta.env.VITE_REGISTRY_ADDRESS || deployedContracts.registryAddress || '';
const rawTenderManagerAddress =
  import.meta.env.VITE_TENDER_MANAGER_ADDRESS || deployedContracts.tenderManagerAddress || '';

export const CONTRACTS_CONFIG = {
  chainId: SEPOLIA_CHAIN_ID,
  rpcUrl: DEFAULT_SEPOLIA_RPC_URL,
  registry: {
    address: rawRegistryAddress,
    abi: REGISTRY_ABI,
  },
  tenderManager: {
    address: rawTenderManagerAddress,
    abi: TENDER_MANAGER_ABI,
  },
  sepoliaParams: {
    chainId: SEPOLIA_HEX_CHAIN_ID,
    chainName:
      SEPOLIA_CHAIN_ID === 31337 ? 'Hardhat Localhost' : 'Ethereum Sepolia Testnet',
    nativeCurrency: {
      name: SEPOLIA_CHAIN_ID === 31337 ? 'Ether' : 'Sepolia Ether',
      symbol: SEPOLIA_CHAIN_ID === 31337 ? 'ETH' : 'SEP',
      decimals: 18,
    },
    rpcUrls:
      SEPOLIA_CHAIN_ID === 31337
        ? ['http://127.0.0.1:8545']
        : ['https://ethereum-sepolia-rpc.publicnode.com', 'https://rpc.sepolia.org'],
    blockExplorerUrls:
      SEPOLIA_CHAIN_ID === 31337 ? [] : ['https://sepolia.etherscan.io'],
  },
};
