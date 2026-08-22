import "dotenv/config";
import { validateEthereumAddress, printInvalidAddressError, normalizeAddress } from "./validation";
import { getWalletActivityFeed } from "./transfers";
import { formatWalletFeed } from "./formatter";

async function main() {
  const args = process.argv.slice(2);
  const rawAddress = args[0];

  if (!rawAddress) {
    console.error("Usage: npm start -- <wallet-address>");
    console.error("Example: npm start -- 0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045");
    process.exit(1);
  }

  // Requirement 8: Address Validation BEFORE API Call
  if (!validateEthereumAddress(rawAddress)) {
    printInvalidAddressError(rawAddress);
    process.exit(1);
  }

  const normalizedAddress = normalizeAddress(rawAddress);

  try {
    const transfers = await getWalletActivityFeed(normalizedAddress);
    const output = formatWalletFeed(normalizedAddress, transfers);
    console.log(output);
  } catch (error: any) {
    console.error("❌ Error running Wallet Activity Feed:", error.message || error);
    process.exit(1);
  }
}

main();
