export type NumericLike = { toNumber(): number } | number | string;

export function toNumber(value: NumericLike): number {
  if (typeof value === 'number') {
    return value;
  }
  if (typeof value === 'string') {
    return Number(value);
  }
  return value.toNumber();
}
