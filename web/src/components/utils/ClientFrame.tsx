'use client';

import { useEffect } from "react";
import { useAccount, useConnect } from "wagmi";
import { FARCASTER_CONNECTOR_ID } from "~/constants/wagmi";

// Signals readiness to Farcaster clients and auto-connects the Farcaster
// wallet when the app is opened as a mini app. No-op in a normal browser.
export default function ClientFrame() {
  const { isConnected } = useAccount();
  const { connect, connectors } = useConnect();

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const { sdk } = await import('@farcaster/miniapp-sdk');
        if (!(await sdk.isInMiniApp())) return;
        await sdk.actions.ready();
        const farcaster = connectors.find((c) => c.id === FARCASTER_CONNECTOR_ID);
        if (!cancelled && farcaster && !isConnected) {
          connect({ connector: farcaster });
        }
      } catch (err) {
        console.error('Failed to load Farcaster mini app SDK:', err);
      }
    };
    void load();
    return () => { cancelled = true; };
    // Run once on mount; reconnects are handled by wagmi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
