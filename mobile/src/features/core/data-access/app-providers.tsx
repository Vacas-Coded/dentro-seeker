import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { AppIdentity, SolanaClusterId } from '@wallet-ui/react-native-kit'
import { MobileWalletProvider } from '@wallet-ui/react-native-kit'
import { HeroUINativeProvider } from 'heroui-native/provider'
import { View } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import type { PropsWithChildren, ReactNode } from 'react'

import { ClusterProvider, useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { createClusterProps } from '@/features/cluster/data-access/create-cluster-props'
import { applySavedTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiThemeStatusBar } from '@/features/shell/ui/shell-ui-theme-status-bar'
import { setOnUnauthorized } from '@/api/client'
import { APP_IDENTITY_URI, DENTRO_CLUSTER } from '@/api/config'
import { expireSession, loadSession } from '@/features/session/session-store'

const identity: AppIdentity = {
  name: 'Dentro',
  uri: APP_IDENTITY_URI,
  icon: 'icons/apple-touch-icon.png',
}
const queryClient = new QueryClient()
const clusterConfig = createClusterProps()

applySavedTheme()
void loadSession()
setOnUnauthorized(() => void expireSession())
// Dentro runs on devnet only (escrow + test USDC): the wallet must never be authorized for another cluster.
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

  return (
    <MobileWalletProvider cluster={cluster} identity={identity}>
      <View className="flex-1 bg-background">
        {children}
        <ShellUiThemeStatusBar />
      </View>
    </MobileWalletProvider>
  )
}
