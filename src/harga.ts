export const HARGA_PER_POINT = 350_000;

export type NilaiItem = { point: number | null; harga: number | null };

/** Harga (Rupiah, bulat) untuk sebuah Point. */
export function hitungHarga(point: number): number {
  return Math.round(point * HARGA_PER_POINT);
}

/**
 * Harga yang harus ditulis ke item, atau null kalau tidak perlu diubah
 * (Point kosong, atau Harga sudah sesuai).
 */
export function hargaBaru({ point, harga }: NilaiItem): number | null {
  if (point === null) return null;
  const target = hitungHarga(point);
  return harga === target ? null : target;
}
