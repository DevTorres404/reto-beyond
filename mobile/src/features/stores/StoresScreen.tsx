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
import { EmptyOrErrorState } from '../../components/EmptyOrErrorState';
import { colors, radii, spacing, typography } from '../../components/theme';
import type { StoreRecord } from '../../repositories/types';

export interface StoresScreenProps {
  userId: string;
  searchStores: (userId: string, query: string) => Promise<StoreRecord[]>;
  onSelectStore: (storeId: string) => void;
}

export function StoresScreen({ userId, searchStores, onSelectStore }: StoresScreenProps) {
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

  const renderStore = ({ item }: { item: StoreRecord }) => (
    <Pressable
      testID={`store-card-${item.id}`}
      style={styles.card}
      onPress={() => onSelectStore(item.id)}
      accessibilityRole="button"
    >
      <View style={styles.cardHead}>
        <View style={styles.cardTitleWrap}>
          <Text style={styles.code}>{item.code}</Text>
          <Text style={styles.name}>{item.name}</Text>
        </View>
        <View style={styles.zonePill}>
          <Text style={styles.zoneText}>{item.zone}</Text>
        </View>
      </View>
      <Text style={styles.address}>{item.address}</Text>
      <Text style={styles.contact}>
        Contacto: {item.contactName} · {item.contactPhone}
      </Text>
    </Pressable>
  );

  return (
    <View style={styles.root}>
      <View style={styles.searchWrap}>
        <Text style={styles.screenTitle}>Tiendas</Text>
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
  screenTitle: {
    ...typography.h1,
    color: colors.ink
  },
  searchInput: {
    height: 44,
    borderRadius: radii.md,
    backgroundColor: colors.mist,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: spacing.md,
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
    gap: 4
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm
  },
  cardTitleWrap: {
    flex: 1,
    gap: 2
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
  address: {
    ...typography.body,
    color: colors.graphite
  },
  contact: {
    ...typography.caption,
    color: colors.steel
  }
});
