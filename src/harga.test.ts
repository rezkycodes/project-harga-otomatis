import { describe, expect, test } from "bun:test";
import { hargaBaru, hitungHarga } from "./harga";

describe("hitungHarga", () => {
  test("1.0 point = 350000 dan 2.0 point = 700000", () => {
    expect(hitungHarga(1)).toBe(350_000);
    expect(hitungHarga(2)).toBe(700_000);
  });

  test("point desimal dibulatkan ke Rupiah bulat", () => {
    expect(hitungHarga(0.02)).toBe(7_000);
    expect(hitungHarga(2.7)).toBe(945_000);
    expect(hitungHarga(3.2)).toBe(1_120_000);
    expect(hitungHarga(0)).toBe(0);
  });
});

describe("hargaBaru", () => {
  test("Point kosong: tidak mengubah Harga", () => {
    expect(hargaBaru({ point: null, harga: 123 })).toBeNull();
    expect(hargaBaru({ point: null, harga: null })).toBeNull();
  });

  test("Harga kosong atau salah: mengembalikan Harga yang benar", () => {
    expect(hargaBaru({ point: 1, harga: null })).toBe(350_000);
    expect(hargaBaru({ point: 2, harga: 500_000 })).toBe(700_000);
  });

  test("Harga sudah sesuai: tidak perlu diubah", () => {
    expect(hargaBaru({ point: 2.5, harga: 875_000 })).toBeNull();
    expect(hargaBaru({ point: 0, harga: 0 })).toBeNull();
  });
});
