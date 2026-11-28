export interface PageInfo {
  hasNextPage: boolean;
  endCursor: string;
}

export interface TokenBalance {
  address: string;
  network: string;
  token: {
    balanceUSD: number;
    /** Human-readable balance (already divided by decimals) */
    balance: string;
    baseToken: {
      address: string;
      symbol: string;
      network: string;
      imgUrl: string;
      name: string;
      decimals: number;
    };
  };
}

export interface WalletNft {
  tokenId: string;
  tokenType: "erc721" | "erc1155";
  name: string;
  description: string;
  imageUrl?: string;
  collection: {
    name: string;
    address: string;
  };
}

export interface WalletBalancesResponse {
  tokenBalances: TokenBalance[];
  nfts: WalletNft[];
  nftPageInfo: PageInfo;
}

export interface WalletBalancesProps {
  address: string;
}
