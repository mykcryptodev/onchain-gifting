import { useAccount, useBalance, useConnect, useDisconnect } from "wagmi";
import { formatEther } from "viem";
import { Avatar, Name, shortenAddress } from './Profile';
import Image from 'next/image';
import { useState } from 'react';
import { COINBASE_CONNECTOR_ID } from '~/constants/wagmi';
import { ConnectWalletModal } from './ConnectWalletModal';

type Props = {
  btnClassName?: string;
  hideText?: boolean;
}

export function WalletComponents({ btnClassName, hideText }: Props) {
  const { isConnected, address } = useAccount();
  const { connect, connectors } = useConnect();
  const { disconnect } = useDisconnect();
  const { data: balance } = useBalance({ address });
  const [isConnectModalOpen, setIsConnectModalOpen] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const copyAddress = () => {
    if (!address) return;
    void navigator.clipboard.writeText(address);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  // "Create Wallet" keeps the Coinbase smart wallet (passkey) onboarding path.
  const createWallet = () => {
    const coinbase = connectors.find((c) => c.id === COINBASE_CONNECTOR_ID);
    if (coinbase) connect({ connector: coinbase });
  };

  const createButtonColor = isConnected ? "bg-gray-200" : "bg-blue-600 hover:bg-blue-700";
  const connectButtonColor = isConnected ? "bg-gray-200" : "bg-gray-200 hover:bg-gray-300";
  const connectButtonTextSize = isConnected ? "text-md" : "text-md";

  return (
    <div className="flex flex-col gap-2 text-center justify-center items-center">
      <div className="flex items-center gap-2">
        {isConnected && address ? (
          <div className="relative">
            <button
              onClick={() => setIsDropdownOpen((open) => !open)}
              className={`p-2 ${connectButtonTextSize} font-bold text-black ${createButtonColor} rounded-md flex items-center gap-2 ${btnClassName}`}
            >
              <Avatar address={address} size={6} />
              <Name address={address} />
            </button>
            {isDropdownOpen && (
              <div className="absolute left-1/2 -translate-x-1/2 mt-2 w-64 z-20 bg-white rounded-lg shadow-lg border border-gray-100 p-4 flex flex-col gap-3 text-left">
                <div className="flex items-center gap-2">
                  <Avatar address={address} size={10} />
                  <div className="flex flex-col min-w-0">
                    <span className="font-bold truncate"><Name address={address} /></span>
                    <button onClick={copyAddress} className="text-sm text-gray-500 hover:text-gray-700 text-left">
                      {copied ? "Copied!" : shortenAddress(address)}
                    </button>
                  </div>
                </div>
                {balance && (
                  <p className="text-sm text-gray-700">
                    {Number(formatEther(balance.value)).toLocaleString(undefined, { maximumFractionDigits: 5 })} ETH
                  </p>
                )}
                <button
                  onClick={() => { setIsDropdownOpen(false); disconnect(); }}
                  className="text-sm font-medium text-red-600 border border-red-600 rounded-md px-3 py-1 hover:bg-red-50"
                >
                  Disconnect
                </button>
              </div>
            )}
          </div>
        ) : (
          <>
            <button
              onClick={createWallet}
              className={`p-2 ${connectButtonTextSize} font-bold text-white ${createButtonColor} rounded-md flex items-center gap-2 ${btnClassName}`}
            >
              Create Wallet
            </button>
            <button
              onClick={() => setIsConnectModalOpen(true)}
              className={`p-2 ${connectButtonTextSize} font-bold text-black whitespace-nowrap ${connectButtonColor} rounded-md flex items-center gap-2`}
            >
              Connect Wallet
            </button>
          </>
        )}
      </div>
      {isConnectModalOpen && !isConnected && (
        <ConnectWalletModal onClose={() => setIsConnectModalOpen(false)} />
      )}
      {!isConnected && !hideText && (
        <p className="text-center text-gray-600 max-w-xs text-sm">
          Create a wallet with 
          <span className="font-bold mx-1">
            <Image 
              src="/images/faceid.svg" 
              className="inline h-4 w-4" 
              alt="Face ID" 
              width={16}
              height={16}
            /> Face ID 
          </span>or 
          <span className="font-bold mx-1">
            <Image 
              src="/images/touchid.svg" 
              className="inline h-4 w-4" 
              alt="Touch ID" 
              width={16}
              height={16}
            /> Touch ID 
          </span>
        </p>
      )}
    </div>
  );
}

export default WalletComponents;
