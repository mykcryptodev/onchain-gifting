'use client';

import { OnchainKitProvider } from '@coinbase/onchainkit';
import { type ReactNode, useState } from 'react';
import { type State, WagmiProvider } from 'wagmi';
import { APP_NAME, WAGMI_CHAIN } from '~/constants';
import { getConfig } from '~/constants/wagmi';
import { env } from '~/env';
 
// The QueryClientProvider comes from tRPC (`api.withTRPC`) further up the tree.
// Passing our own WagmiProvider makes OnchainKit use our connectors instead of
// its default Coinbase-only config.
export default function OnchainProviders(props: {
  children: ReactNode;
  initialState?: State;
}) {
  const [wagmiConfig] = useState(() => getConfig());

  return (
    <WagmiProvider config={wagmiConfig} initialState={props.initialState}>
      <OnchainKitProvider
        apiKey={env.NEXT_PUBLIC_ONCHAIN_API_KEY}
        chain={WAGMI_CHAIN}
        config={{
          appearance: {
            name: APP_NAME,
            logo: "https://onchaingift.com/images/logo.png",
            mode: 'auto',
            theme: 'light',
          },
        }}
      >
        {props.children}
      </OnchainKitProvider>
    </WagmiProvider>
  );
}
