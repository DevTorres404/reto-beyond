import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BrandLogo } from '../../components/BrandLogo';
import { ChevronRightIcon, ProductsIcon, StoreIcon, SyncIcon } from '../../components/AppIcons';
import { colors, radii, spacing, typography } from '../../components/theme';

export type MoreDestination = 'stores' | 'products' | 'sync';
const destinations = [
  { id: 'stores', title: 'Tiendas', description: 'Tus clientes, direcciones y contactos', icon: StoreIcon },
  { id: 'products', title: 'Productos', description: 'Consulta el catálogo y los precios', icon: ProductsIcon },
  { id: 'sync', title: 'Sincronización y cuenta', description: 'Actualiza tus datos o cierra sesión', icon: SyncIcon }
] as const;

export function MoreScreen({ onNavigate }: { onNavigate: (target: MoreDestination) => void }) {
  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Tu espacio</Text>
      <Text style={styles.subtitle}>Todo lo que necesitas para seguir en ruta.</Text>
      <View style={styles.brandCard}>
        <BrandLogo light />
        <Text style={styles.brandTitle}>Cada parada cuenta.</Text>
        <Text style={styles.brandText}>Tu información descargada te acompaña, incluso sin conexión.</Text>
      </View>
      <Text style={styles.section}>Herramientas de trabajo</Text>
      <View style={styles.list}>
        {destinations.map(({ id, title, description, icon: Icon }) => (
          <Pressable
            key={id}
            testID={`more-nav-${id}`}
            onPress={() => onNavigate(id)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.item, pressed && styles.pressed]}
          >
            <View style={styles.icon}>
              <Icon size={22} color={colors.accent} />
            </View>
            <View style={styles.itemText}>
              <Text style={styles.itemTitle}>{title}</Text>
              <Text style={styles.subtitle}>{description}</Text>
            </View>
            <ChevronRightIcon size={18} color={colors.steel} />
          </Pressable>
        ))}
      </View>
      <Text style={styles.footer}>RUTASTOCK / EN MOVIMIENTO</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.mist },
  content: { padding: spacing.xl, gap: spacing.md },
  title: { ...typography.h1, color: colors.ink },
  subtitle: { ...typography.caption, color: colors.steel },
  brandCard: { padding: spacing.xxl, borderRadius: radii.xl, backgroundColor: colors.ink, gap: spacing.lg, marginVertical: spacing.md },
  brandTitle: { ...typography.h2, color: colors.lime },
  brandText: { ...typography.body, color: colors.onDark },
  section: { ...typography.h3, color: colors.ink, marginBottom: spacing.xs },
  list: { borderRadius: radii.lg, backgroundColor: colors.white, overflow: 'hidden' },
  item: { padding: spacing.lg, minHeight: 88, flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.line },
  icon: { width: 46, height: 46, backgroundColor: colors.accentSoft, borderRadius: radii.md, alignItems: 'center', justifyContent: 'center' },
  itemText: { flex: 1, gap: 4 },
  itemTitle: { ...typography.h3, color: colors.ink },
  pressed: { backgroundColor: colors.mist },
  footer: { ...typography.overline, color: colors.steel, textAlign: 'center', marginTop: spacing.xxl }
});
