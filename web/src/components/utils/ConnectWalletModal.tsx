import { type FC, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { type Connector, useConnect } from "wagmi";
import { FARCASTER_CONNECTOR_ID } from "~/constants/wagmi";

type Props = {
  onClose: () => void;
};

// Lists every wagmi connector: EIP-6963 browser wallets, Coinbase Wallet,
// MetaMask, WalletConnect (any mobile wallet), and Farcaster inside a mini app.
export const ConnectWalletModal: FC<Props> = ({ onClose }) => {
  const { connectors, connect, isPending, variables, error } = useConnect();
  const [isInMiniApp, setIsInMiniApp] = useState(false);

  useEffect(() => {
    void import("@farcaster/miniapp-sdk")
      .then(({ sdk }) => sdk.isInMiniApp())
      .then(setIsInMiniApp)
      .catch(() => setIsInMiniApp(false));
  }, []);

  const options = useMemo(() => {
    const seen = new Set<string>();
    return connectors.filter((c) => {
      if (c.id === FARCASTER_CONNECTOR_ID && !isInMiniApp) return false;
      // An installed extension can show up twice: once discovered via EIP-6963
      // and once as its dedicated connector. Keep the first one.
      const key = c.name.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [connectors, isInMiniApp]);

  const handleConnect = (connector: Connector) => {
    connect({ connector }, { onSuccess: onClose });
  };

  const pendingId = isPending ? (variables?.connector as Connector | undefined)?.uid : undefined;

  return createPortal(
    <div
      className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-lg p-6 max-w-sm w-full mx-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold">Connect a wallet</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700" aria-label="Close">✕</button>
        </div>
        <div className="flex flex-col gap-2">
          {options.map((connector) => (
            <button
              key={connector.uid}
              onClick={() => handleConnect(connector)}
              disabled={isPending}
              className="flex items-center gap-3 w-full p-3 rounded-md border border-gray-200 hover:bg-gray-50 disabled:opacity-50 text-left"
            >
              {connector.icon ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={connector.icon} alt="" className="h-6 w-6 rounded" />
              ) : (
                <div className="h-6 w-6 rounded bg-gray-200" />
              )}
              <span className="font-medium">{connector.name}</span>
              {pendingId === connector.uid && (
                <span className="ml-auto text-sm text-gray-500">Connecting…</span>
              )}
            </button>
          ))}
        </div>
        {error && (
          <p className="mt-3 text-sm text-red-600">{error.message.split("\n")[0]}</p>
        )}
      </div>
    </div>,
    document.getElementById("portal")!
  );
};

export default ConnectWalletModal;
