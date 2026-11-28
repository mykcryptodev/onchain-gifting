import { useMemo, type FC } from "react";
import { useGiftItems } from "~/contexts/GiftItemsContext";
import { type WalletNft } from "~/types/balances";
import { ImageWithFallback } from "../utils/ImageWithFallback";

interface NftOptionProps {
  nft: WalletNft;
}

export const NftOption: FC<NftOptionProps> = ({ nft }) => {
  const imageUrl = nft.imageUrl;
  const { addERC721, removeERC721, addERC1155, removeERC1155, selectedAssets } = useGiftItems();
  const isErc1155 = nft.tokenType === "erc1155";
  const assetIsSelected = useMemo(() => {
    const list = isErc1155 ? selectedAssets.erc1155 : selectedAssets.erc721;
    const asset = list.find((item) => 
      item.token === nft.collection.address && item.tokenId === nft.tokenId
    );
    return !!asset;
  }, [selectedAssets, nft, isErc1155]);

  return (
    <div className="flex flex-col gap-2 w-full max-w-[200px]">
      {imageUrl ? (
        <ImageWithFallback url={imageUrl} alt={nft.name} />
      ) : (
        <div className="bg-gray-100 h-full w-full relative aspect-square rounded-lg overflow-hidden" />
      )}
      <div className="w-full">
        <p className="text-sm font-medium truncate" title={nft.name}>
          {nft.name}
        </p>
        <p className="text-xs text-gray-500 truncate" title={nft.collection.name}>
          {nft.collection.name}
        </p>
        
        {assetIsSelected ? (
          <button 
            className="mt-1 px-3 py-1 text-xs font-medium text-red-600 border border-red-600 rounded-md hover:bg-red-50 w-full text-center"
            onClick={() => {
              if (isErc1155) {
                removeERC1155(nft.collection.address, nft.tokenId);
              } else {
                removeERC721(nft.collection.address, nft.tokenId);
              }
            }}
          >
            Remove
          </button>
        ) : (
          <button 
            className="mt-1 px-3 py-1 text-xs font-medium text-blue-600 border border-blue-600 rounded-md hover:bg-blue-50 w-full text-center"
            onClick={() => {
              if (isErc1155) {
                addERC1155(nft.collection.address, nft.tokenId, "1");
              } else {
                addERC721(nft.collection.address, nft.tokenId);
              }
            }}
          >
            Add
          </button>
        )}
      </div>
    </div>
  );
};
