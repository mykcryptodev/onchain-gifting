import { type FC, useEffect, useRef, useState } from "react";
import { useAccount, useCapabilities, useConfig, useSendCalls, useWaitForCallsStatus } from "wagmi";
import { sendTransaction, waitForTransactionReceipt } from "@wagmi/core";
import { WAGMI_CHAIN as CHAIN } from "~/constants";
import { env } from "~/env";

export type Call = {
  to: `0x${string}`;
  data: `0x${string}`;
  value?: bigint;
};

type Props = {
  calls: Call[] | Promise<Call[]>;
  text: string;
  className?: string;
  disabled?: boolean;
  /** Request gas sponsorship (only used if the wallet supports ERC-7677 paymasters). */
  isSponsored?: boolean;
  onSuccess?: (txHash: string | undefined) => void;
  onError?: (error: Error) => void;
};

const PAYMASTER_URL = env.NEXT_PUBLIC_ONCHAIN_API_KEY
  ? `https://api.developer.coinbase.com/rpc/v1/base/${env.NEXT_PUBLIC_ONCHAIN_API_KEY}`
  : undefined;

// EIP-1193 4200: the wallet doesn't implement wallet_sendCalls. viem may wrap it.
const isUnsupportedMethod = (e: unknown) => {
  let cur = e as { code?: number; name?: string; cause?: unknown } | undefined;
  while (cur) {
    if (cur.code === 4200 || cur.name === "UnsupportedProviderMethodError") return true;
    cur = cur.cause as typeof cur;
  }
  return false;
};

// Sends one or more calls with EIP-5792 `wallet_sendCalls`. Wallets that can't
// batch get the calls one by one (`experimental_fallback`), so this works with
// any wallet.
export const TransactionButton: FC<Props> = ({
  calls,
  text,
  className,
  disabled,
  isSponsored,
  onSuccess,
  onError,
}) => {
  const { address } = useAccount();
  const config = useConfig();
  // Sequential path for wallets that reject wallet_sendCalls with an error viem's
  // built-in fallback doesn't recognise (e.g. EIP-1193 4200 "unsupported method").
  const [sequential, setSequential] = useState<{ pending: boolean; hash?: `0x${string}`; error?: Error }>({ pending: false });
  const { data: capabilities } = useCapabilities({
    account: address,
    chainId: CHAIN.id,
    query: { enabled: !!address, retry: false },
  });
  const canSponsor = !!(isSponsored && PAYMASTER_URL && capabilities?.paymasterService?.supported);

  const { sendCallsAsync, data: sent, isPending: isSigning, error: sendError, reset } = useSendCalls();
  const { data: status, isLoading: isConfirming, error: statusError } = useWaitForCallsStatus({
    id: sent?.id,
    query: { enabled: !!sent?.id },
  });

  const reportedId = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!sent?.id || !status || reportedId.current === sent.id) return;
    if (status.status === "success") {
      reportedId.current = sent.id;
      onSuccess?.(status.receipts?.at(-1)?.transactionHash);
    } else if (status.status === "failure") {
      reportedId.current = sent.id;
      onError?.(new Error("Transaction failed"));
    }
  }, [sent?.id, status, onSuccess, onError]);

  const sendSequentially = async (resolved: Call[]) => {
    setSequential({ pending: true });
    try {
      let hash: `0x${string}` | undefined;
      for (const c of resolved) {
        hash = await sendTransaction(config, { to: c.to, data: c.data, value: c.value ?? 0n, chainId: CHAIN.id });
        const receipt = await waitForTransactionReceipt(config, { hash, chainId: CHAIN.id });
        if (receipt.status !== "success") throw new Error("Transaction failed");
      }
      setSequential({ pending: false, hash });
      onSuccess?.(hash);
    } catch (e) {
      setSequential({ pending: false, error: e as Error });
      onError?.(e as Error);
    }
  };

  const handleClick = async () => {
    reset();
    setSequential({ pending: false });
    let resolved: Call[] = [];
    try {
      resolved = await calls;
      if (!resolved.length) return;
      await sendCallsAsync({
        calls: resolved.map((c) => ({ to: c.to, data: c.data, value: c.value ?? 0n })),
        chainId: CHAIN.id,
        experimental_fallback: true,
        capabilities: canSponsor
          ? { paymasterService: { url: PAYMASTER_URL, optional: true } }
          : undefined,
      });
    } catch (e) {
      if (isUnsupportedMethod(e)) {
        reset();
        await sendSequentially(resolved);
        return;
      }
      onError?.(e as Error);
    }
  };

  const error = sendError ?? statusError ?? sequential.error;
  const txHash = status?.status === "success" ? status.receipts?.at(-1)?.transactionHash : sequential.hash;
  const busy = isSigning || isConfirming || sequential.pending;
  const label = isSigning || sequential.pending ? "Confirm in wallet…" : isConfirming ? "Processing…" : text;

  return (
    <div className="flex flex-col items-center gap-1">
      <button
        type="button"
        onClick={() => void handleClick()}
        disabled={(disabled ?? false) || busy || !address}
        className={className}
      >
        {label}
      </button>
      {error && (
        <p className="text-xs text-red-600 max-w-xs text-center">
          {("shortMessage" in error ? (error as { shortMessage: string }).shortMessage : error.message).split("\n")[0]}
        </p>
      )}
      {txHash && (
        <a
          href={`https://basescan.org/tx/${txHash}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs text-blue-600 underline"
        >
          View transaction
        </a>
      )}
    </div>
  );
};

export default TransactionButton;
