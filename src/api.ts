import { AlchemyGetAssetTransfersParams, AlchemyGetAssetTransfersResponse } from "./types";

/**
 * Retrieves the Alchemy API Key from environment variables.
 * Throws an error if not present.
 */
export function getAlchemyApiKey(): string {
  const apiKey = process.env.ALCHEMY_API_KEY;
  if (!apiKey || apiKey.trim() === "" || apiKey === "your_alchemy_api_key_here") {
    throw new Error(
      "ALCHEMY_API_KEY environment variable is not configured. Please add your real key to .env file."
    );
  }
  return apiKey.trim();
}

/**
 * Low-level function to call Alchemy JSON-RPC API endpoint for alchemy_getAssetTransfers.
 * Includes exponential backoff retry handling for rate limits (HTTP 429).
 */
export async function alchemy_getAssetTransfers(
  params: AlchemyGetAssetTransfersParams
): Promise<AlchemyGetAssetTransfersResponse> {
  const apiKey = getAlchemyApiKey();
  const url = `https://eth-mainnet.g.alchemy.com/v2/${apiKey}`;

  const requestBody = {
    jsonrpc: "2.0",
    id: 1,
    method: "alchemy_getAssetTransfers",
    params: [params]
  };

  let retries = 3;
  let delay = 1000;

  while (retries >= 0) {
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(requestBody)
      });

      if (response.status === 429) {
        if (retries === 0) {
          throw new Error("Alchemy API Rate Limit Exceeded (HTTP 429).");
        }
        await new Promise((resolve) => setTimeout(resolve, delay));
        delay *= 2;
        retries--;
        continue;
      }

      if (!response.ok) {
        throw new Error(`Alchemy HTTP Error: ${response.status} ${response.statusText}`);
      }

      const data = (await response.json()) as {
        error?: { code: number; message: string };
        result?: { transfers: any[]; pageKey?: string };
      };

      if (data.error) {
        if (data.error.code === 429 || data.error.message.includes("rate")) {
          if (retries === 0) {
            throw new Error(`Alchemy RPC Error ${data.error.code}: ${data.error.message}`);
          }
          await new Promise((resolve) => setTimeout(resolve, delay));
          delay *= 2;
          retries--;
          continue;
        }
        throw new Error(`Alchemy RPC Error ${data.error.code}: ${data.error.message}`);
      }

      if (!data.result) {
        return { transfers: [], pageKey: undefined };
      }

      return {
        transfers: data.result.transfers || [],
        pageKey: data.result.pageKey
      };
    } catch (err: any) {
      if (retries === 0) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, delay));
      delay *= 2;
      retries--;
    }
  }

  return { transfers: [], pageKey: undefined };
}
