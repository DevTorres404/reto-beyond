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
import { ChevronRightIcon, ProductsIcon, SearchIcon } from '../../components/AppIcons';
import { EmptyOrErrorState } from '../../components/EmptyOrErrorState';
import { colors, radii, shadows, spacing, typography } from '../../components/theme';
import { useRefreshOnSyncOrFocus } from '../../components/useFocusRefresh';
import type { ProductRecord } from '../../repositories/types';

export interface ProductsScreenProps {
  userId: string;
  searchProducts: (userId: string, query: string) => Promise<ProductRecord[]>;
  lastSyncAt?: string | null;
  focusVersion?: number;
}

export function ProductsScreen({
  userId,
  searchProducts,
  lastSyncAt = null,
  focusVersion = 0
}: ProductsScreenProps) {
  const [query, setQuery] = useState('');
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [expandedProductId, setExpandedProductId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const runSearch = useCallback(
    async (searchQuery: string) => {
      setIsLoading(true);
      setErrorMessage(null);
      try {
        const result = await searchProducts(userId, searchQuery);
        setProducts(result);
      } catch {
        setErrorMessage('No se pudo consultar el catálogo local de productos.');
      } finally {
        setIsLoading(false);
      }
    },
    [searchProducts, userId]
  );

  useEffect(() => {
    void runSearch(query);
  }, [query, runSearch]);

  const reloadCurrentQuery = useCallback(() => {
    void runSearch(query);
  }, [query, runSearch]);

  useRefreshOnSyncOrFocus(reloadCurrentQuery, lastSyncAt, focusVersion);

  const toggleProduct = (productId: string) => {
    setExpandedProductId((current) => (current === productId ? null : productId));
  };

  const renderProduct = ({ item }: { item: ProductRecord }) => {
    const isExpanded = expandedProductId === item.id;
    const isActive = item.status === 'ACTIVO';

    return (
      <Pressable
        testID={`product-card-${item.id}`}
        style={[styles.card, isExpanded ? styles.cardExpanded : null]}
        onPress={() => toggleProduct(item.id)}
        accessibilityRole="button"
      >
        <View style={styles.cardHead}>
          <View style={styles.iconBox}>
            <ProductsIcon size={18} color={colors.accent} />
          </View>
          <View style={styles.cardTitleWrap}>
            <View style={styles.skuPill}>
              <Text style={styles.sku}>{item.sku}</Text>
            </View>
            <Text style={styles.name}>{item.name}</Text>
            <Text style={styles.unit}>Unidad: {item.unit}</Text>
          </View>
          <View style={styles.priceColumn}>
            <Text style={styles.price}>${item.unitPrice.toFixed(2)}</Text>
            <View style={isExpanded ? styles.chevronExpanded : null}>
              <ChevronRightIcon size={14} color={colors.steel} />
            </View>
          </View>
        </View>

        {isExpanded ? (
          <View testID={`product-detail-panel-${item.id}`} style={styles.detailPanel}>
            <Text style={styles.detailLabel}>DESCRIPCIÓN</Text>
            <Text style={styles.detailValue}>{item.description}</Text>
            <View style={styles.detailMetaRow}>
              <Text style={styles.detailMeta}>Estado del producto</Text>
              <View
                style={[
                  styles.statusPill,
                  { backgroundColor: isActive ? colors.successSoft : colors.warningSoft }
                ]}
              >
                <Text
                  style={[
                    styles.statusText,
                    { color: isActive ? colors.success : colors.warning }
                  ]}
                >
                  {item.status}
                </Text>
              </View>
            </View>
          </View>
        ) : null}
      </Pressable>
    );
  };

  return (
    <View style={styles.root}>
      <View style={styles.searchWrap}>
        <View style={styles.titleRow}>
          <Text style={styles.screenTitle}>Productos</Text>
          <Text style={styles.countText}>{products.length} ítems</Text>
        </View>
        <View style={styles.searchBox}>
          <SearchIcon size={16} color={colors.steel} />
          <TextInput
            testID="products-search-input"
            style={styles.searchInput}
            value={query}
            onChangeText={setQuery}
            placeholder="Buscar por SKU o nombre..."
            placeholderTextColor={colors.steel}
            autoCorrect={false}
            clearButtonMode="while-editing"
          />
        </View>
      </View>

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="small" color={colors.accent} />
          <Text style={styles.loadingText}>Consultando catálogo local...</Text>
        </View>
      ) : errorMessage ? (
        <View style={styles.padded}>
          <EmptyOrErrorState
            variant="error"
            title="Error al consultar productos"
            description={errorMessage}
            onRetry={() => {
              void runSearch(query);
            }}
          />
        </View>
      ) : (
        <FlatList
          contentContainerStyle={styles.listContent}
          data={products}
          keyExtractor={(item) => item.id}
          renderItem={renderProduct}
          ListEmptyComponent={
            <EmptyOrErrorState
              title="Sin resultados"
              description={
                query.trim().length > 0
                  ? `No se encontraron productos para "${query.trim()}".`
                  : 'No hay productos almacenados en la base local.'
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
    height: 52,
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
    fontSize: 15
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
    padding: spacing.xl,
    gap: spacing.md
  },
  card: {
    backgroundColor: colors.white,
    borderWidth: 0,
    borderColor: colors.line,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: 6,
    ...shadows.sm
  },
  cardExpanded: {
    borderColor: colors.accent
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: radii.md,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center'
  },
  cardTitleWrap: {
    flex: 1,
    gap: 2
  },
  skuPill: {
    alignSelf: 'flex-start',
    backgroundColor: colors.mist,
    borderRadius: radii.sm,
    paddingHorizontal: 6,
    paddingVertical: 2
  },
  sku: {
    ...typography.overline,
    color: colors.accent
  },
  name: {
    ...typography.h3,
    color: colors.ink
  },
  priceColumn: {
    alignItems: 'flex-end',
    gap: 4
  },
  price: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.ink
  },
  chevronExpanded: {
    transform: [{ rotate: '90deg' }]
  },
  unit: {
    ...typography.caption,
    color: colors.steel
  },
  detailPanel: {
    marginTop: spacing.xs,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    gap: 6
  },
  detailLabel: {
    ...typography.overline,
    color: colors.steel
  },
  detailValue: {
    ...typography.body,
    color: colors.graphite
  },
  detailMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  detailMeta: {
    ...typography.caption,
    color: colors.graphite
  },
  statusPill: {
    borderRadius: radii.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3
  },
  statusText: {
    fontSize: 13,
    fontWeight: '700'
  }
});
