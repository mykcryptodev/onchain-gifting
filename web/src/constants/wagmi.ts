import { http, cookieStorage, createConfig, createStorage } from 'wagmi';
import { coinbaseWallet, metaMask, walletConnect} from 'wagmi/connectors';
import { farcasterMiniApp } from '@farcaster/miniapp-wagmi-connector';
import { WAGMI_CHAIN } from '.';
import { env } from '~/env';

export const FARCASTER_CONNECTOR_ID = 'farcaster';
export const COINBASE_CONNECTOR_ID = 'coinbaseWalletSDK';

// Injected browser wallets (Rabby, Rainbow, Phantom, MetaMask extension, ...)
// are discovered automatically via EIP-6963 (`multiInjectedProviderDiscovery`).
export function getConfig() {
  return createConfig({
    chains: [WAGMI_CHAIN], // add baseSepolia for testing
    multiInjectedProviderDiscovery: true,
    connectors: [
      farcasterMiniApp(),
      coinbaseWallet({
        appName: 'Onchain Gifting',
        preference: 'all',
        version: '4',
        appLogoUrl: 'https://onchaingift.com/images/logo.png',
      }),
      metaMask(),
      walletConnect({
        projectId: 'c4d3090a956c5b2d21f433c265a76830'
      }),
    ],
    storage: createStorage({
      storage: cookieStorage,
    }),
    ssr: true,
    transports: {
      [WAGMI_CHAIN.id]: http(`https://${WAGMI_CHAIN.id}.rpc.thirdweb.com/${env.NEXT_PUBLIC_THIRDWEB_CLIENT_ID}`),
    },
  });
}
 
declare module 'wagmi' {
  interface Register {
    config: ReturnType<typeof getConfig>;
  }
}
