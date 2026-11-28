'use client';

import { type ReactNode, useState } from 'react';
import { type State, WagmiProvider } from 'wagmi';
import { getConfig } from '~/constants/wagmi';

// The QueryClientProvider comes from tRPC (`api.withTRPC`) further up the tree.
export default function OnchainProviders(props: {
  children: ReactNode;
  initialState?: State;
}) {
  const [wagmiConfig] = useState(() => getConfig());

  return (
    <WagmiProvider config={wagmiConfig} initialState={props.initialState}>
      {props.children}
    </WagmiProvider>
  );
}
