import { z } from "zod";
import { toTokens, ZERO_ADDRESS } from "thirdweb";

import { createTRPCRouter, publicProcedure } from "~/server/api/trpc";
import { env } from "~/env";
import { CHAIN, UNKNOWN_TOKEN_IMAGE } from "~/constants";
import { customTokenList } from "~/constants/token_lists/custon";
import { type WalletBalancesResponse, type TokenBalance, type WalletNft } from "~/types/balances";

// Token + NFT balances come from thirdweb Insight (https://insight.thirdweb.com),
// token logos from thirdweb Bridge. Both authenticate with the existing client id.
const INSIGHT_URL = "https://insight.thirdweb.com/v1";
const BRIDGE_TOKENS_URL = "https://bridge.thirdweb.com/v1/tokens";
const NATIVE_TOKEN = "0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee";
const NFT_SEARCH_LIMIT = 200;

interface InsightToken {
  token_address: string;
  balance: string;
  name?: string;
  symbol?: string;
  decimals?: number;
  price_data?: { usd_value?: number | null };
}

interface InsightNft {
  contract_address: string;
  token_id: string;
  token_type: string;
  name?: string;
  description?: string;
  image_url?: string;
  collection?: { name?: string };
  contract?: { name?: string };
}

async function thirdwebGet<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: { "x-client-id": env.NEXT_PUBLIC_THIRDWEB_CLIENT_ID },
  });
  if (res.status === 429) {
    throw new Error("Rate limit exceeded. Please try again later.");
  }
  if (!res.ok) {
    throw new Error(`thirdweb request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

// Logo lookups are per-token, so cache them for the life of the server instance.
const logoCache = new Map<string, string>();

async function getTokenLogo(tokenAddress: string): Promise<string> {
  const key = tokenAddress.toLowerCase();
  const cached = logoCache.get(key);
  if (cached) return cached;

  const listed = customTokenList.tokens.find(
    (t) => t.chainId === CHAIN.id && t.address.toLowerCase() === key,
  );
  let logo = listed?.logoURI;
  if (!logo) {
    try {
      const { data } = await thirdwebGet<{ data: Array<{ iconUri?: string }> }>(
        `${BRIDGE_TOKENS_URL}?chainId=${CHAIN.id}&tokenAddress=${key}`,
      );
      logo = data[0]?.iconUri;
    } catch {
      // fall through to the placeholder
    }
  }
  // Bridge sometimes returns placeholders like "missing_large.png"; next/image needs absolute https URLs.
  if (!logo?.startsWith("https://")) logo = UNKNOWN_TOKEN_IMAGE;
  logoCache.set(key, logo);
  return logo;
}

async function getTokenBalances(address: string): Promise<TokenBalance[]> {
  const params = new URLSearchParams({
    owner_address: address,
    chain_id: String(CHAIN.id),
    metadata: "true",
    include_native: "true",
    include_spam: "false",
    // Only tokens with a price: hides airdropped junk. Unpriced tokens can
    // still be added by pasting the contract address.
    include_without_price: "false",
    sort_by: "usd_value",
    sort_order: "desc",
    limit: "100",
  });
  const { data } = await thirdwebGet<{ data: InsightToken[] }>(`${INSIGHT_URL}/tokens?${params.toString()}`);
  const network = CHAIN.name ?? "Base";

  const balances = await Promise.all(data.map(async (t): Promise<TokenBalance> => {
    // The app represents native ETH as the zero address.
    const isNative = t.token_address.toLowerCase() === NATIVE_TOKEN;
    const tokenAddress = isNative ? ZERO_ADDRESS : t.token_address;
    const decimals = t.decimals ?? 18;
    return {
      address,
      network,
      token: {
        balance: toTokens(BigInt(t.balance), decimals),
        balanceUSD: t.price_data?.usd_value ?? 0,
        baseToken: {
          address: tokenAddress,
          symbol: isNative ? "ETH" : t.symbol ?? "",
          name: isNative ? "Ether" : t.name ?? "",
          decimals,
          network,
          imgUrl: await getTokenLogo(t.token_address),
        },
      },
    };
  }));

  return balances.sort((a, b) => b.token.balanceUSD - a.token.balanceUSD);
}

function toWalletNft(n: InsightNft): WalletNft {
  return {
    tokenId: n.token_id,
    tokenType: n.token_type?.toLowerCase() === "erc1155" ? "erc1155" : "erc721",
    name: n.name ?? `#${n.token_id}`,
    description: n.description ?? "",
    imageUrl: n.image_url ?? undefined,
    collection: {
      name: n.collection?.name ?? n.contract?.name ?? "",
      address: n.contract_address,
    },
  };
}

async function getNfts(address: string, page: number, limit: number) {
  const params = new URLSearchParams({
    owner_address: address,
    chain_id: String(CHAIN.id),
    limit: String(limit),
    page: String(page),
  });
  const { data } = await thirdwebGet<{ data: InsightNft[] }>(`${INSIGHT_URL}/nfts?${params.toString()}`);
  return data.map(toWalletNft);
}

export const walletRouter = createTRPCRouter({
  getBalances: publicProcedure
    .input(z.object({ 
      address: z.string(),
      cursor: z.object({
        nftsAfter: z.string().optional(),
      }).optional(),
      nftsFirst: z.number().default(12),
      search: z.string().optional()
    }))
    .query(async ({ input }): Promise<WalletBalancesResponse> => {
      const page = input.cursor?.nftsAfter ? Number(input.cursor.nftsAfter) : 0;
      // Tokens are only rendered from the first page; skip refetching them when paging NFTs.
      const tokenBalancesPromise = page === 0 ? getTokenBalances(input.address) : Promise.resolve([]);

      const search = input.search?.trim().toLowerCase();
      if (search) {
        // Insight has no NFT text search, so filter one large page by name/collection.
        const [tokenBalances, nfts] = await Promise.all([
          tokenBalancesPromise,
          getNfts(input.address, 0, NFT_SEARCH_LIMIT),
        ]);
        return {
          tokenBalances,
          nfts: nfts.filter((n) =>
            n.name.toLowerCase().includes(search) || n.collection.name.toLowerCase().includes(search),
          ),
          nftPageInfo: { hasNextPage: false, endCursor: "" },
        };
      }

      const [tokenBalances, nfts] = await Promise.all([
        tokenBalancesPromise,
        getNfts(input.address, page, input.nftsFirst),
      ]);
      const hasNextPage = nfts.length === input.nftsFirst;
      return {
        tokenBalances,
        nfts,
        nftPageInfo: { hasNextPage, endCursor: hasNextPage ? String(page + 1) : "" },
      };
    }),
});
