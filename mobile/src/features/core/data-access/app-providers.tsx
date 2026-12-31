import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { SolanaClusterId } from '@wallet-ui/react-native-kit'
import { MobileWalletProvider } from '@wallet-ui/react-native-kit'
import { HeroUINativeProvider } from 'heroui-native/provider'
import { View } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { useMemo } from 'react'
import type { PropsWithChildren, ReactNode } from 'react'

import { ClusterProvider, useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { createClusterProps } from '@/features/cluster/data-access/create-cluster-props'
import { applySavedTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiThemeStatusBar } from '@/features/shell/ui/shell-ui-theme-status-bar'
import { setOnUnauthorized } from '@/api/client'
import { DENTRO_CLUSTER } from '@/api/config'
import { hostReady, useAppHost } from '@/api/host'
import { startSession } from '@/features/core/data-access/network-change'
import { expireSession } from '@/features/session/session-store'
import { identityFor, useWalletCompat } from '@/features/wallet/data-access/wallet-identity'

const queryClient = new QueryClient()
const clusterConfig = createClusterProps()

applySavedTheme()
void startSession()
// Own domain or fallback (api/host.ts): start the check now so the first API call rarely waits.
void hostReady()
setOnUnauthorized(() => void expireSession())
// The wallet is only ever authorized for the network of this build (app.json › extra.network). A phone updated from a test
// build has the old network saved, with mainnet switched off: the reset below moves it to the right one.
try {
  clusterConfig.store.setCluster(DENTRO_CLUSTER as SolanaClusterId)
} catch {
  clusterConfig.store.resetClusters()
}

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <HeroUINativeProvider config={{ devInfo: { stylingPrinciples: false } }}>
        <QueryClientProvider client={queryClient}>
          <ClusterProvider store={clusterConfig.store}>
            <AppWalletProviders>{children}</AppWalletProviders>
          </ClusterProvider>
        </QueryClientProvider>
      </HeroUINativeProvider>
    </GestureHandlerRootView>
  )
}

function AppWalletProviders({ children }: PropsWithChildren) {
  const { cluster } = useAppCluster()
  // Standard identity, or name only when the user turned on wallet compatibility mode (wallet-identity.ts).
  const compat = useWalletCompat()
  const { web } = useAppHost()
  const identity = useMemo(() => identityFor(compat, web), [compat, web])

  return (
    <MobileWalletProvider cluster={cluster} identity={identity}>
      <View className="flex-1 bg-background">
        {children}
        <ShellUiThemeStatusBar />
      </View>
    </MobileWalletProvider>
  )
}
