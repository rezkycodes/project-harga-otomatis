import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { jalankan } from "./index";

type Item = { id: string; point: number | null; harga: number | null; redacted?: boolean };

const FIELDS = [
  { id: "F_STATUS", name: "Status", dataType: "SINGLE_SELECT" },
  { id: "F_POINT", name: "Point", dataType: "NUMBER" },
  { id: "F_HARGA", name: "Harga", dataType: "NUMBER" },
];

const config = { token: "t", owner: "rezkycodes", projectNumber: 2 };
const realFetch = globalThis.fetch;

let items: Item[];
let mutations: { itemId: string; fieldId: string; value: number }[];
let fields = FIELDS;
let projectAda = true;

function toNode(it: Item) {
  const nodes: unknown[] = [{}];
  if (it.point !== null) nodes.push({ number: it.point, field: { name: "Point" } });
  if (it.harga !== null) nodes.push({ number: it.harga, field: { name: "Harga" } });
  return { id: it.id, type: it.redacted ? "REDACTED" : "ISSUE", fieldValues: { nodes: it.redacted ? [] : nodes } };
}

beforeEach(() => {
  items = [];
  mutations = [];
  fields = FIELDS;
  projectAda = true;

  globalThis.fetch = (async (_url: unknown, init: RequestInit) => {
    const { query, variables } = JSON.parse(String(init.body));
    let data: unknown;

    if (query.includes("updateProjectV2ItemFieldValue")) {
      mutations.push({ itemId: variables.itemId, fieldId: variables.fieldId, value: variables.value });
      const target = items.find((i) => i.id === variables.itemId)!;
      target.harga = variables.value;
      data = { updateProjectV2ItemFieldValue: { projectV2Item: { id: variables.itemId } } };
    } else {
      const start = variables.after ? Number(variables.after) : 0;
      const page = items.slice(start, start + 2);
      const next = start + 2;
      data = {
        user: projectAda
          ? {
              projectV2: {
                id: "P1",
                fields: { nodes: fields },
                items: {
                  pageInfo: { hasNextPage: next < items.length, endCursor: String(next) },
                  nodes: page.map(toNode),
                },
              },
            }
          : { projectV2: null },
      };
    }
    return new Response(JSON.stringify({ data }), { status: 200 });
  }) as typeof fetch;
});

afterEach(() => {
  globalThis.fetch = realFetch;
});

describe("jalankan", () => {
  test("mengisi Harga dari Point di semua halaman dan melewati yang sudah benar atau tanpa Point", async () => {
    items = [
      { id: "A", point: 1, harga: null },
      { id: "B", point: 2.7, harga: 945_000 },
      { id: "C", point: null, harga: null },
      { id: "D", point: 0.02, harga: 0 },
      { id: "E", point: 2, harga: 500_000 },
    ];

    const diperbarui = await jalankan(config);

    expect(diperbarui).toBe(3);
    expect(mutations).toEqual([
      { itemId: "A", fieldId: "F_HARGA", value: 350_000 },
      { itemId: "D", fieldId: "F_HARGA", value: 7_000 },
      { itemId: "E", fieldId: "F_HARGA", value: 700_000 },
    ]);
  });

  test("dijalankan dua kali: putaran kedua tidak menulis apa pun", async () => {
    items = [
      { id: "A", point: 1, harga: null },
      { id: "B", point: 3.2, harga: null },
      { id: "C", point: 1.2, harga: 1 },
    ];

    expect(await jalankan(config)).toBe(3);
    expect(await jalankan(config)).toBe(0);
    expect(items.map((i) => i.harga)).toEqual([350_000, 1_120_000, 420_000]);
  });

  test("semua item REDACTED (token tanpa akses repo): gagal dengan pesan jelas, tidak menulis", async () => {
    items = [
      { id: "A", point: 1, harga: null, redacted: true },
      { id: "B", point: 2, harga: null, redacted: true },
    ];
    await expect(jalankan(config)).rejects.toThrow("scope `repo`");
    expect(mutations).toHaveLength(0);
  });

  test("sebagian item REDACTED: item lain tetap diproses", async () => {
    items = [
      { id: "A", point: 1, harga: null, redacted: true },
      { id: "B", point: 2, harga: null },
    ];
    expect(await jalankan(config)).toBe(1);
    expect(mutations).toEqual([{ itemId: "B", fieldId: "F_HARGA", value: 700_000 }]);
  });

  test("project tanpa item: tidak error dan tidak menulis", async () => {
    expect(await jalankan(config)).toBe(0);
    expect(mutations).toHaveLength(0);
  });

  test("project tidak ditemukan: error jelas", async () => {
    projectAda = false;
    await expect(jalankan(config)).rejects.toThrow("tidak ditemukan");
  });

  test("field Harga atau Point hilang atau bukan Number: error jelas", async () => {
    items = [{ id: "A", point: 1, harga: null }];

    fields = FIELDS.filter((f) => f.name !== "Harga");
    await expect(jalankan(config)).rejects.toThrow('"Harga"');

    fields = FIELDS.map((f) => (f.name === "Point" ? { ...f, dataType: "TEXT" } : f));
    await expect(jalankan(config)).rejects.toThrow('"Point"');
    expect(mutations).toHaveLength(0);
  });
});
