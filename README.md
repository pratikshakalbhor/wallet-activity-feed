# 👛 Wallet Activity Feed

A reliable TypeScript CLI tool that retrieves a wallet's complete historical transfer activity using Alchemy's Transfers API (`alchemy_getAssetTransfers`).

It captures both incoming and outgoing transfers across:
- External ETH transfers
- ERC-20 transfers
- ERC-721 NFT transfers
- ERC-1155 NFT transfers
- Internal ETH transfers

The tool handles pagination completely, preserves zero-value NFT transfers, validates wallet addresses before making API calls, deduplicates overlapping results, attaches real blockchain timestamps, and produces a human-readable chronological activity feed.

---

## 🎯 Problem

Wallet explorers often require users to manually inspect endless pages of transactions. A busy wallet can have tens of thousands of transfers, and simple scripts frequently return only a single transfer category, omit one direction (incoming vs. outgoing), or silently stop after fetching only the first page of results.

This project solves that by programmatically fetching the complete, multi-category, bi-directional transfer history for any Ethereum wallet address without silent truncation.

---

## ✨ Features

- **Explicit Multi-Category Requests**: Queries `external`, `erc20`, `erc721`, `erc1155`, and `internal` asset categories explicitly without relying on default API behavior.
- **Bi-Directional Querying**: Queries sent (`fromAddress`) and received (`toAddress`) transfers independently, labeling each entry as `SEND` or `RECEIVE`.
- **Full Pagination**: Continuously supplies `pageKey` in subsequent requests until all pages are fully drained.
- **Timestamp Metadata**: Uses `withMetadata=true` to display real ISO/UTC block timestamps instead of raw block numbers.
- **Chronological Sorting**: Merges all categories, directions, and pages, then orders transfers chronologically (newest → oldest).
- **Zero-Value NFT Preservation**: Retains ERC-721 and ERC-1155 transfers even when ETH value is `0` (`excludeZeroValue=false`).
- **Duplicate Prevention**: Computes deterministic transfer hashes to eliminate overlap when transactions appear in both directional queries.
- **Ethereum Address Validation**: Validates addresses using `ethers.isAddress` before invoking API calls.
- **Environment-Based API Credentials**: Securely manages credentials via environment variables (`.env`).
- **Human-Readable CLI Output**: Formats complex transfer data into a clean text interface.

---

## 🏗️ Architecture

```
Wallet Address
      ↓
Validate Ethereum Address
      ↓
Fetch Outgoing Transfers
      ↓
Fetch Incoming Transfers
      ↓
Drain All Pagination Pages
      ↓
Merge + Deduplicate
      ↓
Parse Metadata / Timestamp
      ↓
Sort Newest → Oldest
      ↓
Human-Readable Activity Feed
```

---

## 🔑 Alchemy API Usage

The project utilizes Alchemy's `alchemy_getAssetTransfers` JSON-RPC method.

### 1. Explicit Categories
The request explicitly supplies an array containing:
- `external`
- `erc20`
- `erc721`
- `erc1155`
- `internal`

### 2. Dual Direction Queries
Two independent queries are dispatched:
- **Outgoing**: `fromAddress = walletAddress`
- **Incoming**: `toAddress = walletAddress`

### 3. Full Pagination Draining
When Alchemy returns a `pageKey`, the application recursively passes `pageKey` in the next request until `pageKey` is `undefined`.

### 4. Timestamp Metadata
By passing `withMetadata: true`, Alchemy returns `metadata.blockTimestamp`, enabling accurate UTC date formatting (`YYYY-MM-DD HH:mm:ss`).

---

## 📁 Project Structure

```
wallet-activity-feed/
├── src/
│   ├── index.ts          # CLI entry point parsing process arguments
│   ├── api.ts            # Alchemy JSON-RPC API client with rate-limit retry logic
│   ├── transfers.ts      # Fetching, pagination, merging, deduplication, and sorting
│   ├── formatter.ts      # Human-readable CLI text feed formatting
│   ├── validation.ts     # Ethers address validation and checksum normalization
│   ├── types.ts          # TypeScript type definitions and interfaces
│   └── tests.test.ts     # Comprehensive automated test suite
├── screenshots/
│   └── tests-and-pagination.png  # Verification screenshot (tests & live execution)
├── .env.example          # Environment variables template
├── .gitignore             # Git ignore file ensuring .env is never committed
├── package.json          # Dependencies and script definitions
├── tsconfig.json         # TypeScript compiler configuration
└── README.md             # Project documentation
```

### Source File Overview
- **`src/index.ts`**: Entry point that parses CLI arguments, validates the input address, calls the transfer feed pipeline, and prints the result.
- **`src/api.ts`**: Low-level client executing HTTP POST requests to Alchemy JSON-RPC endpoint with exponential backoff retries for rate limits.
- **`src/transfers.ts`**: Core business logic handling explicit categories, incoming/outgoing pagination loops, deduplication, and chronological sorting.
- **`src/formatter.ts`**: Formats raw transfer objects into clean CLI output panels.
- **`src/validation.ts`**: Uses `ethers` utilities to validate and checksum Ethereum addresses before sending network requests.
- **`src/types.ts`**: Strongly typed data structures for requests, raw API payloads, and processed transfers.
- **`src/tests.test.ts`**: Automated Jest unit tests asserting all 8 requirements.

---

## 🚀 Setup

### Prerequisites
- Node.js (v18+)
- npm
- Alchemy API Key

### Installation

1. Install dependencies:
   ```bash
   npm install
   ```

2. Configure environment variables:
   ```bash
   cp .env.example .env
   ```

3. Add your Alchemy API Key to `.env`:
   ```env
   ALCHEMY_API_KEY=your_alchemy_api_key_here
   ```

> **IMPORTANT**: Never commit `.env` or expose API keys in tracked repository files, screenshots, or documentation.

---

## ▶️ Run

Execute the CLI feed lookup:

```bash
npm start -- 0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045
```

*(Note: `0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045` is the test address specified in the challenge requirements).*

---

## 🧪 Verification

### 1. Run Automated Unit Tests

```bash
npm test
```

**Expected Output:**
```
Test Suites: 1 passed, 1 total
Tests:       12 passed, 12 total
Snapshots:   0 total
Time:        1.539 s
Ran all test suites.
```

### 2. Type-Check TypeScript

```bash
npx tsc --noEmit
```

*TypeScript compilation completes cleanly with zero errors.*

---

## 📸 Verification Screenshots

![Test Results and Live Pagination Progress](screenshots/tests-and-pagination.png)

The screenshot above demonstrates:
- **12/12 Automated Tests Passing** in Jest test runner.
- **Clean TypeScript Check** (`npx tsc --noEmit`) with 0 errors.
- **Live Wallet Activity Lookup** executing against Vitalik's address (`0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045`).
- **Real-Time Pagination Logs** showing incoming and outgoing transfer pages being continuously fetched beyond the first page.

---

## ✅ Challenge Requirements

| Requirement | Implementation | Status |
|---|---|---|
| **Explicit multi-category request** | Category array explicitly includes `external`, `erc20`, `erc721`, `erc1155`, `internal` | ✅ |
| **Both directions** | Queries `fromAddress` and `toAddress` independently, labeling entries as `SEND` or `RECEIVE` | ✅ |
| **Full pagination** | Recursively loops over `pageKey` until no `pageKey` remains | ✅ |
| **Correct timestamps** | Passes `withMetadata=true` to parse block timestamps | ✅ |
| **Consistent ordering** | Sorts merged feed chronologically (newest → oldest) | ✅ |
| **Zero-value NFTs** | Sets `excludeZeroValue=false` and preserves NFT transfers with `value = 0` | ✅ |
| **No credentials committed** | Reads `process.env.ALCHEMY_API_KEY`, ignores `.env` in `.gitignore` | ✅ |
| **Address validation** | Validates address with `ethers.isAddress` before dispatching API calls | ✅ |

---

## 🔐 Security

- **Environment Credentials**: API key is loaded via `process.env.ALCHEMY_API_KEY` using `dotenv`.
- **Git Protection**: `.env` is ignored in `.gitignore`; `.env.example` contains only template placeholders.
- **No Private Keys**: No signing keys, private keys, or write permissions are used.
- **Read-Only Scope**: The tool exclusively performs read-only JSON-RPC queries.

---

## 🧠 What This Demonstrates

- **Blockchain Data Retrieval**: Deep understanding of Ethereum transfer categories and RPC API interaction.
- **Robust Pagination Draining**: Handling large pagination states without data loss or early truncation.
- **Data Merging & Deduplication**: Combining disjoint data sets while maintaining item uniqueness.
- **Validation & Error Handling**: Gracefully validating user inputs and managing API rate limits.
- **Secure Code Practices**: Strict separation of code and environment secrets.
- **Clean Software Architecture**: Modular TypeScript implementation with comprehensive unit testing.

---

## 🏁 Conclusion

This project delivers a complete, production-ready Ethereum wallet activity feed CLI tool. By explicitly requesting all transfer categories, querying both directions, recursively draining pagination keys, and sorting by timestamp, the application provides an accurate, complete, and human-readable historical feed rather than an incomplete or truncated subset.
