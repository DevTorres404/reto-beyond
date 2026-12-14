import { Linking } from 'react-native';
import { buildGoogleMapsUrl, openStoreInGoogleMaps } from '../googleMapsLink';

describe('googleMapsLink', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('builds a properly URL-encoded Google Maps search URL for Santa Elena addresses', () => {
    const url = buildGoogleMapsUrl(
      '  Despensa Su Economía  ',
      '  Av. Francisco Pizarro y 10 de Agosto, Santa Elena, Ecuador  '
    );

    expect(url).toBe(
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        'Despensa Su Economía, Av. Francisco Pizarro y 10 de Agosto, Santa Elena, Ecuador'
      )}`
    );
  });

  it('encodes special characters like & cleanly in store names and addresses', () => {
    const url = buildGoogleMapsUrl(
      'Despensa T&D',
      'Calle 16 NE y Avenida 14, La Libertad, Santa Elena, Ecuador'
    );

    expect(url).toContain('Despensa%20T%26D');
    expect(url).toContain('La%20Libertad%2C%20Santa%20Elena%2C%20Ecuador');
  });

  it('opens the Google Maps URL via Linking.openURL and resolves to true on success', async () => {
    const openUrlSpy = jest.spyOn(Linking, 'openURL').mockResolvedValueOnce(undefined);

    const opened = await openStoreInGoogleMaps(
      'Mantekilla Markett',
      'Calle Guayaquil, Santa Elena, Ecuador'
    );

    expect(opened).toBe(true);
    expect(openUrlSpy).toHaveBeenCalledTimes(1);
    expect(openUrlSpy).toHaveBeenCalledWith(
      buildGoogleMapsUrl('Mantekilla Markett', 'Calle Guayaquil, Santa Elena, Ecuador')
    );
  });

  it('catches Linking.openURL errors gracefully and resolves to false without throwing (RNF02)', async () => {
    const openUrlSpy = jest
      .spyOn(Linking, 'openURL')
      .mockRejectedValueOnce(new Error('No handler for URL'));

    const opened = await openStoreInGoogleMaps(
      'Tienda Lolita',
      'Barrio 24 de Mayo, La Libertad, Santa Elena, Ecuador'
    );

    expect(opened).toBe(false);
    expect(openUrlSpy).toHaveBeenCalledTimes(1);
  });

  it('returns false without calling Linking.openURL when both storeName and address are blank', async () => {
    const openUrlSpy = jest.spyOn(Linking, 'openURL').mockResolvedValueOnce(undefined);

    const opened = await openStoreInGoogleMaps('   ', '');

    expect(opened).toBe(false);
    expect(openUrlSpy).not.toHaveBeenCalled();
  });
});
