import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import { MapPinIcon, PhoneIcon, SearchIcon } from '../../components/AppIcons';
import { EmptyOrErrorState } from '../../components/EmptyOrErrorState';
import {
  colors,
  getInitials,
  radii,
  shadows,
  spacing,
  typography
} from '../../components/theme';
import { useRefreshOnSyncOrFocus } from '../../components/useFocusRefresh';
import type { StoreRecord } from '../../repositories/types';

export interface StoresScreenProps {
  userId: string;
  searchStores: (userId: string, query: string) => Promise<StoreRecord[]>;
  onSelectStore: (storeId: string) => void;
  lastSyncAt?: string | null;
  focusVersion?: number;
}

export function StoresScreen({
  userId,
  searchStores,
  onSelectStore,
  lastSyncAt = null,
  focusVersion = 0
}: StoresScreenProps) {
  const [query, setQuery] = useState('');
  const [stores, setStores] = useState<StoreRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const runSearch = useCallback(
    async (searchQuery: string) => {
      setIsLoading(true);
      setErrorMessage(null);
      try {
        const result = await searchStores(userId, searchQuery);
        setStores(result);
      } catch {
        setErrorMessage('No se pudieron consultar las tiendas locales.');
      } finally {
        setIsLoading(false);
      }
    },
    [searchStores, userId]
  );

  useEffect(() => {
    void runSearch(query);
  }, [query, runSearch]);

  const reloadCurrentQuery = useCallback(() => {
    void runSearch(query);
  }, [query, runSearch]);

  useRefreshOnSyncOrFocus(reloadCurrentQuery, lastSyncAt, focusVersion);

  const renderStore = ({ item }: { item: StoreRecord }) => (
    <Pressable
      testID={`store-card-${item.id}`}
      style={styles.card}
      onPress={() => onSelectStore(item.id)}
      accessibilityRole="button"
    >
      <View style={styles.cardHead}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{getInitials(item.name)}</Text>
        </View>
        <View style={styles.cardTitleWrap}>
          <Text style={styles.code}>{item.code}</Text>
          <Text style={styles.name}>{item.name}</Text>
        </View>
        <View style={styles.zonePill}>
          <Text style={styles.zoneText}>{item.zone}</Text>
        </View>
      </View>

      <View style={styles.metaRow}>
        <MapPinIcon size={13} color={colors.accent} />
        <Text style={styles.address} numberOfLines={2}>
          {item.address}
        </Text>
      </View>

      <View style={styles.metaRow}>
        <PhoneIcon size={13} color={colors.steel} />
        <Text style={styles.contact} numberOfLines={1}>
          Contacto: {item.contactName} · {item.contactPhone}
        </Text>
      </View>
    </Pressable>
  );

  return (
    <View style={styles.root}>
      <View style={styles.searchWrap}>
        <View style={styles.titleRow}>
          <Text style={styles.screenTitle}>Tiendas</Text>
          <Text style={styles.countText}>{stores.length} locales</Text>
        </View>
        <View style={styles.searchBox}>
          <SearchIcon size={16} color={colors.steel} />
          <TextInput
            testID="stores-search-input"
            style={styles.searchInput}
            value={query}
            onChangeText={setQuery}
            placeholder="Buscar por nombre, código o zona..."
            placeholderTextColor={colors.steel}
            autoCorrect={false}
            clearButtonMode="while-editing"
          />
        </View>
      </View>

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="small" color={colors.accent} />
          <Text style={styles.loadingText}>Buscando tiendas...</Text>
        </View>
      ) : errorMessage ? (
        <View style={styles.padded}>
          <EmptyOrErrorState
            variant="error"
            title="Error al consultar tiendas"
            description={errorMessage}
            onRetry={() => {
              void runSearch(query);
            }}
          />
        </View>
      ) : (
        <FlatList
          contentContainerStyle={styles.listContent}
          data={stores}
          keyExtractor={(item) => item.id}
          renderItem={renderStore}
          ListEmptyComponent={
            <EmptyOrErrorState
              title="Sin resultados"
              description={
                query.trim().length > 0
                  ? `No se encontraron tiendas para "${query.trim()}".`
                  : 'No hay tiendas almacenadas en la base local.'
              }
            />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.mist
  },
  searchWrap: {
    backgroundColor: colors.white,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    gap: spacing.sm
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between'
  },
  screenTitle: {
    ...typography.h1,
    color: colors.ink
  },
  countText: {
    ...typography.caption,
    color: colors.steel,
    fontWeight: '600'
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 44,
    borderRadius: radii.md,
    backgroundColor: colors.mist,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: spacing.md
  },
  searchInput: {
    flex: 1,
    height: '100%',
    color: colors.ink,
    fontSize: 13
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm
  },
  loadingText: {
    ...typography.caption,
    color: colors.steel
  },
  padded: {
    padding: spacing.lg
  },
  listContent: {
    padding: spacing.lg,
    gap: spacing.md
  },
  card: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.lg,
    padding: spacing.md,
    gap: spacing.xs + 2,
    ...shadows.sm
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: radii.md,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center'
  },
  avatarText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.accent
  },
  cardTitleWrap: {
    flex: 1,
    gap: 1
  },
  code: {
    ...typography.overline,
    color: colors.accent
  },
  name: {
    ...typography.h3,
    color: colors.ink
  },
  zonePill: {
    backgroundColor: colors.mist,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4
  },
  zoneText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.graphite
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  address: {
    ...typography.body,
    color: colors.graphite,
    flex: 1
  },
  contact: {
    ...typography.caption,
    color: colors.steel,
    flex: 1
  }
});
