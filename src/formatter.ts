import { ProcessedTransfer } from "./types";

/**
 * Formats an ISO 8601 timestamp string into human-readable YYYY-MM-DD HH:mm:ss string.
 */
export function formatTimestamp(isoString: string): string {
  if (!isoString) return "Unknown Date/Time";
  const date = new Date(isoString);
  if (isNaN(date.getTime())) return isoString;

  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  const hours = String(date.getUTCHours()).padStart(2, "0");
  const minutes = String(date.getUTCMinutes()).padStart(2, "0");
  const seconds = String(date.getUTCSeconds()).padStart(2, "0");

  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}

/**
 * Maps raw Alchemy category string to standard human-readable display string.
 */
export function formatCategory(rawCategory: string): string {
  switch (rawCategory.toLowerCase()) {
    case "external":
      return "EXTERNAL";
    case "internal":
      return "INTERNAL";
    case "erc20":
      return "ERC-20";
    case "erc721":
      return "ERC-721";
    case "erc1155":
      return "ERC-1155";
    default:
      return rawCategory.toUpperCase();
  }
}

/**
 * Formats a single transfer item for CLI output.
 */
export function formatSingleTransfer(transfer: ProcessedTransfer): string {
  const { raw, direction, timestamp, blockNumber } = transfer;

  const formattedDate = formatTimestamp(timestamp);
  const categoryStr = formatCategory(raw.category);

  let assetName = raw.asset || "";
  if (!assetName) {
    if (raw.category === "erc721" || raw.category === "erc1155") {
      assetName = "NFT";
    } else {
      assetName = "ETH";
    }
  }

  const fromAddr = raw.from || "0x0000000000000000000000000000000000000000";
  const toAddr = raw.to || "0x0000000000000000000000000000000000000000";

  const lines: string[] = [
    "----------------------------------------",
    formattedDate,
    direction,
    categoryStr,
    assetName,
    `From: ${fromAddr}`,
    `To:   ${toAddr}`
  ];

  const isNft = raw.category === "erc721" || raw.category === "erc1155";

  if (isNft) {
    let tokenId = raw.tokenId || raw.erc721TokenId;
    if (!tokenId && raw.erc1155Metadata && raw.erc1155Metadata.length > 0) {
      tokenId = raw.erc1155Metadata.map((m) => m.tokenId).join(", ");
    }
    lines.push(`Token ID: ${tokenId || "N/A"}`);

    // Explicit Zero-Value preservation & formatting
    const numVal = raw.value !== null && raw.value !== undefined ? raw.value : 0;
    lines.push(`Value: ${numVal} ETH`);
  } else {
    const val = raw.value !== null && raw.value !== undefined ? raw.value : 0;
    const formattedVal = typeof val === "number" ? val.toLocaleString("en-US") : val;
    lines.push(`Amount: ${formattedVal} ${assetName}`);
  }

  lines.push(`Tx: ${raw.hash}`);
  lines.push(`Block: ${blockNumber}`);

  return lines.join("\n");
}

/**
 * Formats the entire wallet activity feed.
 */
export function formatWalletFeed(
  walletAddress: string,
  transfers: ProcessedTransfer[]
): string {
  const header = [
    "========================================",
    "WALLET ACTIVITY",
    "========================================",
    "",
    "Address:",
    walletAddress,
    "",
    `Transfers: ${transfers.length}`,
    ""
  ].join("\n");

  if (transfers.length === 0) {
    return `${header}\n----------------------------------------\nNo transfers found.\n----------------------------------------`;
  }

  const transferItems = transfers.map(formatSingleTransfer).join("\n\n");

  return `${header}\n${transferItems}\n\n----------------------------------------`;
}
