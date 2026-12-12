import Ionicons from '@expo/vector-icons/Ionicons'
import type { SolanaClusterId } from '@wallet-ui/react-native-kit'
import { useState } from 'react'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { Input } from 'heroui-native/input'
import { Text, View } from 'react-native'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { AppClusterSwitcher } from '@/features/core/ui/app-cluster-switcher'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { useT } from '@/i18n/i18n'

export function SettingsFeatureCluster() {
  const t = useT()
  const { cluster, clusters, resetClusters, updateClusterUrl } = useAppCluster()
  const { tintColor } = useTheme()
  const [selectedClusterId, setSelectedClusterId] = useState<SolanaClusterId>(cluster.id)
  const selectedCluster = clusters.find((item) => item.id === selectedClusterId) ?? clusters[0]
  const [draftUrls, setDraftUrls] = useState<Record<string, string>>({})
  const [status, setStatus] = useState<string | null>(null)
  const url = selectedCluster ? (draftUrls[selectedCluster.id] ?? selectedCluster.url) : ''

  return (
    <ShellUiPage>
      <Card className="gap-4 p-5">
        <Card.Body className="gap-1">
          <View className="flex-row items-center gap-2">
            <Ionicons color={tintColor} name="server-outline" size={22} />
            <Card.Title className="font-sans text-xl font-bold">{t('Cluster')}</Card.Title>
          </View>
          <Card.Description className="leading-relaxed">{t('RPC and wallet authorization target.')}</Card.Description>
        </Card.Body>
        <AppClusterSwitcher
          onSelectCluster={(clusterId) => {
            setSelectedClusterId(clusterId)
            setStatus(null)
          }}
          selectedClusterId={selectedClusterId}
        />
      </Card>
      {selectedCluster ? (
        <Card className="gap-4 p-5">
          <Card.Body className="gap-1">
            <View className="flex-row items-center gap-2">
              <Ionicons color={tintColor} name="link-outline" size={22} />
              <Card.Title className="font-sans text-xl font-bold">
                {t('{cluster} URL', { cluster: selectedCluster.label })}
              </Card.Title>
            </View>
            <Card.Description className="leading-relaxed">
              {t('Leave the URL empty to keep this cluster visible but disabled.')}
            </Card.Description>
          </Card.Body>
          <Input
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            onChangeText={(value) => {
              setDraftUrls((current) => ({
                ...current,
                [selectedCluster.id]: value,
              }))
            }}
            placeholder={t('RPC URL')}
            value={url}
          />
          {status ? <Text className="font-sans text-sm text-neutral-600 dark:text-neutral-300">{status}</Text> : null}
          <View className="gap-3">
            <Button
              variant="outline"
              onPress={() => {
                try {
                  updateClusterUrl(selectedCluster.id, url)
                  setDraftUrls((current) => {
                    const next = { ...current }
                    delete next[selectedCluster.id]
                    return next
                  })
                  setStatus(t('{cluster} URL updated.', { cluster: selectedCluster.label }))
                } catch (error) {
                  setStatus(error instanceof Error ? error.message : t('Unable to update cluster URL.'))
                }
              }}
            >
              {t('Update URL')}
            </Button>
            <Button
              variant="ghost"
              onPress={() => {
                resetClusters()
                setDraftUrls({})
                setStatus(t('Cluster settings reset to default.'))
              }}
            >
              {t('Reset to Default')}
            </Button>
          </View>
        </Card>
      ) : null}
    </ShellUiPage>
  )
}
