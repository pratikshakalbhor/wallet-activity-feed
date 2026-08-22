# Wallet Activity Feed

A read-only command-line utility for Ethereum wallet activity explanation built with TypeScript, Node.js, ethers, and Alchemy's JSON-RPC `alchemy_getAssetTransfers` API.

---

## Problem

Ethereum wallets often fail to explain their activity history clearly. Raw transactions and third-party indexers can be inaccurate, truncated, or incomplete. This project fetches and formats a complete, human-readable historical transfer feed for any Ethereum wallet address, accurately reporting ETH, ERC-20, ERC-721, ERC-1155, and internal transfers across both incoming and outgoing directions.

---

## Features

- **Explicit Multi-Category Fetching**: Explicitly queries `external`, `erc20`, `erc721`, `erc1155`, and `internal` asset categories without relying on defaults.
- **Bi-Directional Querying**: Independently fetches sent (`fromAddress`) and received (`toAddress`) transfers and labels each item as `SEND` or `RECEIVE`.
- **Complete Pagination**: Recursively drains every page returned by Alchemy using `pageKey` without arbitrary page caps or silent truncation.
- **Accurate Timestamps**: Requests `withMetadata: true` to display formatted UTC block timestamps instead of block numbers.
- **Chronological Sorting**: Merges all pages, directions, and categories before sorting the final output chronologically (newest to oldest).
- **Zero-Value NFT Preservation**: Retains ERC-721 and ERC-1155 transfers with zero ETH value (`value = 0`).
- **Input Validation**: Uses `ethers.isAddress` to validate wallet addresses before sending RPC requests.
- **Security & Credentials**: Loads Alchemy credentials securely via environment variables (`.env`) with `.env` listed in `.gitignore`.

---

## Architecture

```
wallet-activity-feed/
├── src/
│   ├── api.ts           # Alchemy JSON-RPC endpoint setup and call implementation with backoff retries
│   ├── transfers.ts     # Category config, directional pagination, merging, deduplication & sorting
│   ├── formatter.ts     # Human-readable CLI output formatter for transfers and feed summary
│   ├── validation.ts    # Ethereum address validation and checksum normalization using ethers
│   ├── types.ts         # TypeScript interfaces for Alchemy API payloads and formatted transfers
│   ├── index.ts         # CLI entry point parsing process args and printing formatted feed
│   └── tests.test.ts    # Automated test suite covering all requirements and edge cases
├── .env.example         # Environment template placeholder file
├── .gitignore            # Git ignore configuration ensuring .env is never tracked
├── package.json         # Package configuration, scripts, dependencies
├── tsconfig.json        # TypeScript compiler options
└── README.md            # Project documentation and challenge verification
```

---

## Challenge Requirements Matrix

| # | Requirement | Implementation Details | Source Location |
|---|-------------|------------------------|-----------------|
| 1 | **Explicit Multi-Category Request** | Explicitly defines `REQUIRED_CATEGORIES = ["external", "erc20", "erc721", "erc1155", "internal"]` and passes them to every RPC call. | `src/transfers.ts` |
| 2 | **Both Directions** | Queries `fetchOutgoingTransfers` (`fromAddress`) and `fetchIncomingTransfers` (`toAddress`) separately, merging and tagging results with `SEND` or `RECEIVE`. | `src/transfers.ts` |
| 3 | **Full Pagination** | Implements `do ... while (pageKey)` loops independently for outgoing and incoming queries, draining all pages. | `src/transfers.ts` |
| 4 | **Correct Timestamps** | Requests `withMetadata: true` and parses `metadata.blockTimestamp` into human-readable date strings (`YYYY-MM-DD HH:mm:ss`). | `src/api.ts`, `src/formatter.ts` |
| 5 | **Chronological Order** | Merges all results and sorts them chronologically (newest first) using `sortTransfersChronologically`. | `src/transfers.ts` |
| 6 | **Zero-Value NFT Transfers** | Requests `excludeZeroValue: false` and preserves transfers where `value === 0` for ERC-721 and ERC-1155. | `src/transfers.ts`, `src/formatter.ts` |
| 7 | **Security / Credentials** | Reads `process.env.ALCHEMY_API_KEY`, creates `.env.example` with placeholder, and ignores `.env` in `.gitignore`. | `src/api.ts`, `.env.example`, `.gitignore` |
| 8 | **Input Validation** | Validates addresses using `ethers.isAddress()` BEFORE calling the API. Returns clean error if invalid. | `src/validation.ts`, `src/transfers.ts` |

---

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Copy environment template:
   ```bash
   copy .env.example .env
   ```

3. Add your Alchemy API Key in `.env`:
   ```env
   ALCHEMY_API_KEY=your_actual_alchemy_api_key
   ```

---

## Usage

Run the feed CLI for any Ethereum address:

```bash
npm start -- <wallet-address>
```

Example (vitalik.eth):
```bash
npm start -- 0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045
```

---

## Testing

Run automated Jest test suite:

```bash
npm test
```

Type-check TypeScript without emitting JS:

```bash
npx tsc --noEmit
```
