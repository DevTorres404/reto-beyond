import { Linking } from 'react-native';

const GOOGLE_MAPS_SEARCH_BASE_URL = 'https://www.google.com/maps/search/?api=1&query=';

export function buildGoogleMapsUrl(storeName: string, address: string): string {
  const parts = [storeName.trim(), address.trim()].filter((part) => part.length > 0);
  const query = parts.join(', ');
  return `${GOOGLE_MAPS_SEARCH_BASE_URL}${encodeURIComponent(query)}`;
}

export async function openStoreInGoogleMaps(
  storeName: string,
  address: string
): Promise<boolean> {
  const parts = [storeName.trim(), address.trim()].filter((part) => part.length > 0);
  if (parts.length === 0) {
    return false;
  }

  const url = buildGoogleMapsUrl(storeName, address);
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}
