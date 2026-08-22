import { isAddress, getAddress } from "ethers";

/**
 * Validates whether the given string is a valid Ethereum address.
 */
export function validateEthereumAddress(address: string): boolean {
  if (!address || typeof address !== "string") {
    return false;
  }
  return isAddress(address.trim());
}

/**
 * Normalizes an Ethereum address to its checksummed representation.
 * Throws if the address is invalid.
 */
export function normalizeAddress(address: string): string {
  if (!validateEthereumAddress(address)) {
    throw new Error(`Invalid Ethereum address: ${address}`);
  }
  return getAddress(address.trim());
}

/**
 * Prints a clear, standardized error message for invalid addresses.
 */
export function printInvalidAddressError(address: string): void {
  console.error(`❌ Invalid Ethereum address.`);
  console.error(`Provided address: "${address}"`);
}
