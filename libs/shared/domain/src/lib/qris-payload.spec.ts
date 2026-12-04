import { describe, expect, it } from 'vitest';

import { parseQrisPayload } from './qris-payload';

function withCrc(fields: string): string {
  const source = `${fields}6304`;
  let crc = 0xffff;

  for (const byte of new TextEncoder().encode(source)) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }

  return `${source}${crc.toString(16).padStart(4, '0').toUpperCase()}`;
}

const merchantFields =
  '00020101021126180014ID.CO.QRIS.WWW5204581253033605802ID5911POSISU CAFE6007KENDARI';

describe('parseQrisPayload', () => {
  it('parses valid static QRIS payloads with no encoded amount', () => {
    const result = parseQrisPayload(
      '00020101021126180014ID.CO.QRIS.WWW5204581253033605802ID5911POSISU CAFE6007KENDARI6304AEB1',
    );

    expect(result).toMatchObject({
      success: true,
      data: {
        initiationMethod: 'STATIC',
        merchantName: 'POSISU CAFE',
        merchantCity: 'KENDARI',
        amount: undefined,
        countryCode: 'ID',
        currencyCode: '360',
      },
    });
  });

  it('parses valid dynamic QRIS payloads with an IDR amount', () => {
    const result = parseQrisPayload(
      '00020101021226180014ID.CO.QRIS.WWW5204581253033605405123455802ID5911POSISU CAFE6007KENDARI63044E80',
    );

    expect(result).toMatchObject({
      success: true,
      data: {
        initiationMethod: 'DYNAMIC',
        amount: 12345,
      },
    });
  });

  it('rejects invalid checksums and malformed fields', () => {
    const invalidCrc = parseQrisPayload(
      '00020101021226180014ID.CO.QRIS.WWW5204581253033605405123455802ID5911POSISU CAFE6007KENDARI63044E81',
    );
    const malformedTlv = parseQrisPayload(
      withCrc(
        '00020101021126180014ID.CO.QRIS.WWW5204581253033605802ID5909SHORT',
      ),
    );

    expect(invalidCrc).toMatchObject({
      success: false,
      error: 'The QR payload checksum is invalid.',
    });
    expect(malformedTlv.success).toBe(false);
  });

  it('rejects non-QRIS merchants, unsupported currency, and amount-less dynamic codes', () => {
    const nonQrisMerchant = parseQrisPayload(
      withCrc(merchantFields.replace('ID.CO.QRIS.WWW', 'ID.CO.OTHER.WW')),
    );
    const unsupportedCurrency = parseQrisPayload(
      withCrc(merchantFields.replace('5303360', '5303840')),
    );
    const unsupportedCountry = parseQrisPayload(
      withCrc(merchantFields.replace('5802ID', '5802US')),
    );
    const dynamicWithoutAmount = parseQrisPayload(
      withCrc(merchantFields.replace('010211', '010212')),
    );

    expect(nonQrisMerchant.success).toBe(false);
    expect(unsupportedCurrency.success).toBe(false);
    expect(unsupportedCountry.success).toBe(false);
    expect(dynamicWithoutAmount).toMatchObject({
      success: false,
      error: 'A dynamic QRIS payload must include an amount.',
    });
  });
});
