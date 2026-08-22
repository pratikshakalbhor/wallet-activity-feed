import fs from "fs";
import path from "path";
import { validateEthereumAddress, normalizeAddress } from "./validation";
import {
  REQUIRED_CATEGORIES,
  fetchOutgoingTransfers,
  fetchIncomingTransfers,
  getWalletActivityFeed,
  sortTransfersChronologically,
  getTransferKey
} from "./transfers";
import { formatSingleTransfer, formatTimestamp, formatWalletFeed } from "./formatter";
import {
  AlchemyAssetTransfer,
  AlchemyGetAssetTransfersParams,
  AlchemyGetAssetTransfersResponse,
  ProcessedTransfer
} from "./types";

const TEST_WALLET = "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045";

describe("Wallet Activity Feed Tests", () => {
  // Requirement 1: Explicit Category Array
  test("1. Explicit categories include external, erc20, erc721, erc1155, and internal", () => {
    expect(REQUIRED_CATEGORIES).toContain("external");
    expect(REQUIRED_CATEGORIES).toContain("erc20");
    expect(REQUIRED_CATEGORIES).toContain("erc721");
    expect(REQUIRED_CATEGORIES).toContain("erc1155");
    expect(REQUIRED_CATEGORIES).toContain("internal");
    expect(REQUIRED_CATEGORIES.length).toBeGreaterThanOrEqual(5);
  });

  // Requirement 2: Both Directions
  test("2. Both fromAddress and toAddress requests occur", async () => {
    const mockFetcher = jest.fn(
      async (params: AlchemyGetAssetTransfersParams): Promise<AlchemyGetAssetTransfersResponse> => {
        return { transfers: [], pageKey: undefined };
      }
    );

    await getWalletActivityFeed(TEST_WALLET, mockFetcher);

    // Ensure at least 2 calls were made (one outgoing, one incoming)
    expect(mockFetcher).toHaveBeenCalledTimes(2);

    const callParams = mockFetcher.mock.calls.map((c) => c[0]);
    const hasFromAddressCall = callParams.some((p) => p.fromAddress === TEST_WALLET);
    const hasToAddressCall = callParams.some((p) => p.toAddress === TEST_WALLET);

    expect(hasFromAddressCall).toBe(true);
    expect(hasToAddressCall).toBe(true);
  });

  // Requirement 3: Full Pagination
  test("3. Pagination drains page 1 -> page 2 -> page 3 completely", async () => {
    const mockFetcher = jest.fn(
      async (params: AlchemyGetAssetTransfersParams): Promise<AlchemyGetAssetTransfersResponse> => {
        if (!params.pageKey) {
          return {
            transfers: [
              {
                blockNum: "0x1",
                hash: "0xhash1",
                from: TEST_WALLET,
                to: "0x1111111111111111111111111111111111111111",
                value: 1,
                asset: "ETH",
                category: "external",
                metadata: { blockTimestamp: "2026-08-22T10:00:00.000Z" }
              }
            ],
            pageKey: "page2"
          };
        } else if (params.pageKey === "page2") {
          return {
            transfers: [
              {
                blockNum: "0x2",
                hash: "0xhash2",
                from: TEST_WALLET,
                to: "0x2222222222222222222222222222222222222222",
                value: 2,
                asset: "ETH",
                category: "external",
                metadata: { blockTimestamp: "2026-08-22T11:00:00.000Z" }
              }
            ],
            pageKey: "page3"
          };
        } else if (params.pageKey === "page3") {
          return {
            transfers: [
              {
                blockNum: "0x3",
                hash: "0xhash3",
                from: TEST_WALLET,
                to: "0x3333333333333333333333333333333333333333",
                value: 3,
                asset: "ETH",
                category: "external",
                metadata: { blockTimestamp: "2026-08-22T12:00:00.000Z" }
              }
            ],
            pageKey: undefined
          };
        }
        return { transfers: [], pageKey: undefined };
      }
    );

    const outgoing = await fetchOutgoingTransfers(TEST_WALLET, mockFetcher);

    expect(mockFetcher).toHaveBeenCalledTimes(3);
    expect(outgoing.length).toBe(3);
    expect(outgoing.map((t) => t.hash)).toEqual(["0xhash1", "0xhash2", "0xhash3"]);
  });

  // Requirement 4: Correct Timestamps
  test("4. withMetadata=true is requested and ISO timestamp is parsed and displayed", async () => {
    const mockFetcher = jest.fn(
      async (params: AlchemyGetAssetTransfersParams): Promise<AlchemyGetAssetTransfersResponse> => {
        expect(params.withMetadata).toBe(true);
        return {
          transfers: [
            {
              blockNum: "0x100",
              hash: "0xtimestamp_hash",
              from: "0x1111111111111111111111111111111111111111",
              to: TEST_WALLET,
              value: 100,
              asset: "USDC",
              category: "erc20",
              metadata: { blockTimestamp: "2026-08-22T18:42:10.000Z" }
            }
          ],
          pageKey: undefined
        };
      }
    );

    const feed = await getWalletActivityFeed(TEST_WALLET, mockFetcher);
    expect(feed.length).toBe(1);
    expect(feed[0].timestamp).toBe("2026-08-22T18:42:10.000Z");

    const formatted = formatSingleTransfer(feed[0]);
    expect(formatted).toContain("2026-08-22 18:42:10");
    // Ensure block number is NOT printed in timestamp field
    expect(formatted).not.toContain("0x100 18:42:10");
  });

  // Requirement 5: Chronological Ordering
  test("5. Merged transfers are chronologically sorted (newest first)", () => {
    const rawTransfers: ProcessedTransfer[] = [
      {
        raw: {
          blockNum: "0x1",
          hash: "0xoldest",
          from: TEST_WALLET,
          to: "0x1111111111111111111111111111111111111111",
          value: 1,
          asset: "ETH",
          category: "external"
        },
        direction: "SEND",
        timestamp: "2021-01-01T00:00:00.000Z",
        blockNumber: 1
      },
      {
        raw: {
          blockNum: "0x3",
          hash: "0xnewest",
          from: TEST_WALLET,
          to: "0x3333333333333333333333333333333333333333",
          value: 3,
          asset: "ETH",
          category: "external"
        },
        direction: "SEND",
        timestamp: "2026-08-22T18:42:10.000Z",
        blockNumber: 3
      },
      {
        raw: {
          blockNum: "0x2",
          hash: "0xmiddle",
          from: TEST_WALLET,
          to: "0x2222222222222222222222222222222222222222",
          value: 2,
          asset: "ETH",
          category: "external"
        },
        direction: "SEND",
        timestamp: "2024-05-15T12:00:00.000Z",
        blockNumber: 2
      }
    ];

    const sorted = sortTransfersChronologically(rawTransfers);
    expect(sorted[0].raw.hash).toBe("0xnewest");
    expect(sorted[1].raw.hash).toBe("0xmiddle");
    expect(sorted[2].raw.hash).toBe("0xoldest");
  });

  // Requirement 6: Zero-Value NFT Transfers (ERC-721)
  test("6. ERC-721 value=0 is preserved and displayed", async () => {
    const mockFetcher = jest.fn(
      async (params: AlchemyGetAssetTransfersParams): Promise<AlchemyGetAssetTransfersResponse> => {
        if (params.fromAddress) {
          return {
            transfers: [
              {
                blockNum: "0xaaa",
                hash: "0xerc721_zero",
                from: TEST_WALLET,
                to: "0x5678567856785678567856785678567856785678",
                value: 0,
                tokenId: "1234",
                asset: "BAYC",
                category: "erc721",
                metadata: { blockTimestamp: "2026-08-22T18:35:02.000Z" }
              }
            ],
            pageKey: undefined
          };
        }
        return { transfers: [], pageKey: undefined };
      }
    );

    const feed = await getWalletActivityFeed(TEST_WALLET, mockFetcher);
    expect(feed.length).toBe(1);
    expect(feed[0].raw.value).toBe(0);

    const formatted = formatSingleTransfer(feed[0]);
    expect(formatted).toContain("Token ID: 1234");
    expect(formatted).toContain("Value: 0 ETH");
    expect(formatted).toContain("ERC-721");
  });

  // Requirement 7: Zero-Value NFT Transfers (ERC-1155)
  test("7. ERC-1155 value=0 is preserved and displayed", async () => {
    const mockFetcher = jest.fn(
      async (params: AlchemyGetAssetTransfersParams): Promise<AlchemyGetAssetTransfersResponse> => {
        if (params.toAddress) {
          return {
            transfers: [
              {
                blockNum: "0xbbb",
                hash: "0xerc1155_zero",
                from: "0x1234123412341234123412341234123412341234",
                to: TEST_WALLET,
                value: 0,
                erc1155Metadata: [{ tokenId: "9999", value: "1" }],
                asset: "OpenSea Shared Storefront",
                category: "erc1155",
                metadata: { blockTimestamp: "2026-08-22T19:00:00.000Z" }
              }
            ],
            pageKey: undefined
          };
        }
        return { transfers: [], pageKey: undefined };
      }
    );

    const feed = await getWalletActivityFeed(TEST_WALLET, mockFetcher);
    expect(feed.length).toBe(1);
    expect(feed[0].raw.value).toBe(0);

    const formatted = formatSingleTransfer(feed[0]);
    expect(formatted).toContain("Token ID: 9999");
    expect(formatted).toContain("Value: 0 ETH");
    expect(formatted).toContain("ERC-1155");
  });

  // Requirement 8: Security & Environment Variables (.env.example and .gitignore)
  test("8. API key is not committed and .env is ignored", () => {
    const projectRoot = path.resolve(__dirname, "..");
    const envExamplePath = path.join(projectRoot, ".env.example");
    const gitignorePath = path.join(projectRoot, ".gitignore");

    expect(fs.existsSync(envExamplePath)).toBe(true);
    const envExampleContent = fs.readFileSync(envExamplePath, "utf-8");
    expect(envExampleContent).toContain("ALCHEMY_API_KEY=");
    expect(envExampleContent).not.toMatch(/alch_[a-zA-Z0-9_-]{20,}/);

    expect(fs.existsSync(gitignorePath)).toBe(true);
    const gitignoreContent = fs.readFileSync(gitignorePath, "utf-8");
    expect(gitignoreContent).toContain(".env");
  });

  // Requirement 9: Input Validation
  test("9. Invalid address causes zero API calls and returns empty feed", async () => {
    const mockFetcher = jest.fn();
    const consoleErrorSpy = jest.spyOn(console, "error").mockImplementation(() => {});

    const result = await getWalletActivityFeed("0xinvalid_address_123", mockFetcher);

    expect(mockFetcher).toHaveBeenCalledTimes(0);
    expect(result).toEqual([]);
    expect(consoleErrorSpy).toHaveBeenCalled();

    consoleErrorSpy.mockRestore();
  });

  // Additional Test: Address Validation helper functions
  test("Address validation unit tests", () => {
    expect(validateEthereumAddress(TEST_WALLET)).toBe(true);
    expect(validateEthereumAddress("0x123")).toBe(false);
    expect(validateEthereumAddress("not-an-address")).toBe(false);
    expect(normalizeAddress(TEST_WALLET.toLowerCase())).toBe(TEST_WALLET);
  });

  // Additional Test: Deduplication of self-transfers or duplicate query results
  test("Deduplication prevents exact same transfer from appearing twice", async () => {
    const duplicateTransfer: AlchemyAssetTransfer = {
      blockNum: "0x50",
      uniqueId: "unique-id-123",
      hash: "0xdubhash",
      from: TEST_WALLET,
      to: TEST_WALLET, // Self transfer
      value: 5,
      asset: "ETH",
      category: "external",
      metadata: { blockTimestamp: "2026-08-22T10:00:00.000Z" }
    };

    const mockFetcher = jest.fn(
      async (params: AlchemyGetAssetTransfersParams): Promise<AlchemyGetAssetTransfersResponse> => {
        // Return same transfer for both outgoing and incoming queries
        return { transfers: [duplicateTransfer], pageKey: undefined };
      }
    );

    const feed = await getWalletActivityFeed(TEST_WALLET, mockFetcher);
    expect(feed.length).toBe(1);
    expect(feed[0].raw.hash).toBe("0xdubhash");
  });

  // Additional Test: Empty transfers response handling
  test("Empty transfers handling in CLI formatter", () => {
    const output = formatWalletFeed(TEST_WALLET, []);
    expect(output).toContain("Transfers: 0");
    expect(output).toContain("No transfers found");
  });
});
