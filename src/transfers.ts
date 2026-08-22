import { alchemy_getAssetTransfers } from "./api";
import {
  AlchemyAssetTransfer,
  AlchemyGetAssetTransfersParams,
  AlchemyGetAssetTransfersResponse,
  ProcessedTransfer,
  TransferDirection
} from "./types";
import { validateEthereumAddress, normalizeAddress, printInvalidAddressError } from "./validation";

/**
 * EXPLICIT CATEGORY ARRAY REQUIREMENT
 * Must contain at minimum: external, erc20, erc721, erc1155, internal
 */
export const REQUIRED_CATEGORIES = [
  "external",
  "erc20",
  "erc721",
  "erc1155",
  "internal"
] as const;

export type ApiFetcher = (
  params: AlchemyGetAssetTransfersParams
) => Promise<AlchemyGetAssetTransfersResponse>;

/**
 * Fetches all outgoing transfers for a wallet address using pagination.
 */
export async function fetchOutgoingTransfers(
  walletAddress: string,
  fetcher: ApiFetcher = alchemy_getAssetTransfers
): Promise<AlchemyAssetTransfer[]> {
  const allTransfers: AlchemyAssetTransfer[] = [];
  let pageKey: string | undefined = undefined;

  do {
    const params: AlchemyGetAssetTransfersParams = {
      fromBlock: "0x0",
      toBlock: "latest",
      fromAddress: walletAddress,
      category: [...REQUIRED_CATEGORIES],
      withMetadata: true,
      excludeZeroValue: false,
      maxCount: "0x3e8",
      ...(pageKey ? { pageKey } : {})
    };

    const response = await fetcher(params);
    if (process.env.NODE_ENV !== "test") {
      console.log(
        `📤 Outgoing page: ${allTransfers.length + (response.transfers?.length ?? 0)} transfers fetched`
      );
    }
    if (response.transfers && response.transfers.length > 0) {
      allTransfers.push(...response.transfers);
    }
    pageKey = response.pageKey;
  } while (pageKey);

  return allTransfers;
}

/**
 * Fetches all incoming transfers for a wallet address using pagination.
 */
export async function fetchIncomingTransfers(
  walletAddress: string,
  fetcher: ApiFetcher = alchemy_getAssetTransfers
): Promise<AlchemyAssetTransfer[]> {
  const allTransfers: AlchemyAssetTransfer[] = [];
  let pageKey: string | undefined = undefined;

  do {
    const params: AlchemyGetAssetTransfersParams = {
      fromBlock: "0x0",
      toBlock: "latest",
      toAddress: walletAddress,
      category: [...REQUIRED_CATEGORIES],
      withMetadata: true,
      excludeZeroValue: false,
      maxCount: "0x3e8",
      ...(pageKey ? { pageKey } : {})
    };

    const response = await fetcher(params);
    if (process.env.NODE_ENV !== "test") {
      console.log(
        `📥 Incoming page: ${allTransfers.length + (response.transfers?.length ?? 0)} transfers fetched`
      );
    }
    if (response.transfers && response.transfers.length > 0) {
      allTransfers.push(...response.transfers);
    }
    pageKey = response.pageKey;
  } while (pageKey);

  return allTransfers;
}

/**
 * Computes a unique deterministic identifier for a raw transfer to deduplicate.
 */
export function getTransferKey(transfer: AlchemyAssetTransfer): string {
  if (transfer.uniqueId) {
    return transfer.uniqueId;
  }
  const tokenId =
    transfer.tokenId ||
    transfer.erc721TokenId ||
    (transfer.erc1155Metadata && transfer.erc1155Metadata.length > 0
      ? transfer.erc1155Metadata.map((m) => m.tokenId).join(",")
      : "");
  const contract = transfer.rawContract?.address || "";
  const val = transfer.value !== null && transfer.value !== undefined ? transfer.value : "";
  return `${transfer.hash}-${transfer.category}-${transfer.from}-${transfer.to}-${val}-${tokenId}-${contract}`;
}

/**
 * Sorts transfers chronologically (newest -> oldest).
 */
export function sortTransfersChronologically(
  transfers: ProcessedTransfer[]
): ProcessedTransfer[] {
  return [...transfers].sort((a, b) => {
    const timeA = a.timestamp ? new Date(a.timestamp).getTime() : 0;
    const timeB = b.timestamp ? new Date(b.timestamp).getTime() : 0;
    if (timeB !== timeA) {
      return timeB - timeA; // Descending: newest first
    }
    // Secondary sort: block number descending
    if (b.blockNumber !== a.blockNumber) {
      return b.blockNumber - a.blockNumber;
    }
    return 0;
  });
}

/**
 * Main function to fetch, merge, deduplicate, and chronologically sort all wallet activity.
 * Validates address BEFORE making any API call.
 */
export async function getWalletActivityFeed(
  walletAddress: string,
  fetcher: ApiFetcher = alchemy_getAssetTransfers
): Promise<ProcessedTransfer[]> {
  // Step 1: Input Validation BEFORE API Call
  if (!validateEthereumAddress(walletAddress)) {
    printInvalidAddressError(walletAddress);
    return [];
  }

  const normalizedWallet = normalizeAddress(walletAddress);

  // Step 2: Query BOTH directions independently
  const [outgoingRaw, incomingRaw] = await Promise.all([
    fetchOutgoingTransfers(normalizedWallet, fetcher),
    fetchIncomingTransfers(normalizedWallet, fetcher)
  ]);

  // Step 3: Merge & Deduplicate
  const seenKeys = new Set<string>();
  const mergedTransfers: ProcessedTransfer[] = [];

  const addTransfer = (raw: AlchemyAssetTransfer, isOutgoingQuery: boolean) => {
    const key = getTransferKey(raw);
    if (seenKeys.has(key)) {
      return;
    }
    seenKeys.add(key);

    const fromAddr = (raw.from || "").toLowerCase();
    const toAddr = (raw.to || "").toLowerCase();
    const walletLower = normalizedWallet.toLowerCase();

    let direction: TransferDirection;
    if (fromAddr === walletLower) {
      direction = "SEND";
    } else if (toAddr === walletLower) {
      direction = "RECEIVE";
    } else {
      direction = isOutgoingQuery ? "SEND" : "RECEIVE";
    }

    const timestamp = raw.metadata?.blockTimestamp || new Date(0).toISOString();
    const blockNumber = raw.blockNum ? parseInt(raw.blockNum, 16) : 0;

    mergedTransfers.push({
      raw,
      direction,
      timestamp,
      blockNumber
    });
  };

  for (const transfer of outgoingRaw) {
    addTransfer(transfer, true);
  }

  for (const transfer of incomingRaw) {
    addTransfer(transfer, false);
  }

  // Step 4: Chronological Sorting (Newest to Oldest)
  return sortTransfersChronologically(mergedTransfers);
}
