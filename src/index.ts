import { hargaBaru } from "./harga";

const API = "https://api.github.com/graphql";
const FIELD_POINT = "Point";
const FIELD_HARGA = "Harga";

export type Config = { token: string; owner: string; projectNumber: number };

type FieldMeta = { id: string; name: string; dataType: string };
type ItemNode = {
  id: string;
  type: string;
  fieldValues: { nodes: ({ number?: number; field?: { name: string } } | null)[] };
};
type ProjectPage = {
  user: {
    projectV2: {
      id: string;
      fields: { nodes: (FieldMeta | null)[] };
      items: { pageInfo: { hasNextPage: boolean; endCursor: string | null }; nodes: ItemNode[] };
    } | null;
  } | null;
};

async function graphql<T>(token: string, query: string, variables: Record<string, unknown>): Promise<T> {
  const res = await fetch(API, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  const json = (await res.json()) as { data?: T; errors?: { message: string }[] };
  if (!res.ok || json.errors?.length) {
    throw new Error(`GitHub GraphQL: ${json.errors?.map((e) => e.message).join("; ") ?? res.status}`);
  }
  return json.data as T;
}

const PROJECT_QUERY = `query($login: String!, $number: Int!, $after: String) {
  user(login: $login) {
    projectV2(number: $number) {
      id
      fields(first: 50) { nodes { ... on ProjectV2FieldCommon { id name dataType } } }
      items(first: 100, after: $after) {
        pageInfo { hasNextPage endCursor }
        nodes {
          id
          type
          fieldValues(first: 30) {
            nodes {
              ... on ProjectV2ItemFieldNumberValue {
                number
                field { ... on ProjectV2FieldCommon { name } }
              }
            }
          }
        }
      }
    }
  }
}`;

const UPDATE_MUTATION = `mutation($projectId: ID!, $itemId: ID!, $fieldId: ID!, $value: Float!) {
  updateProjectV2ItemFieldValue(input: {
    projectId: $projectId, itemId: $itemId, fieldId: $fieldId, value: { number: $value }
  }) { projectV2Item { id } }
}`;

function angkaField(item: ItemNode, nama: string): number | null {
  const nilai = item.fieldValues.nodes.find((n) => n?.field?.name === nama);
  return nilai?.number ?? null;
}

/** Isi Harga = Point x tarif untuk semua item project. Mengembalikan jumlah item yang diperbarui. */
export async function jalankan({ token, owner, projectNumber }: Config): Promise<number> {
  let after: string | null = null;
  let diperiksa = 0;
  let denganPoint = 0;
  let tidakTerbaca = 0;
  let diperbarui = 0;
  let hargaFieldId: string | null = null;

  do {
    const data: ProjectPage = await graphql<ProjectPage>(token, PROJECT_QUERY, {
      login: owner,
      number: projectNumber,
      after,
    });
    const project = data.user?.projectV2;
    if (!project) throw new Error(`Project #${projectNumber} milik ${owner} tidak ditemukan.`);

    if (!hargaFieldId) {
      const fields = project.fields.nodes.filter((f): f is FieldMeta => f !== null);
      for (const nama of [FIELD_POINT, FIELD_HARGA]) {
        const f = fields.find((x) => x.name === nama);
        if (!f || f.dataType !== "NUMBER") throw new Error(`Field Number "${nama}" tidak ada di project.`);
        if (nama === FIELD_HARGA) hargaFieldId = f.id;
      }
    }

    for (const item of project.items.nodes) {
      diperiksa++;
      if (item.type === "REDACTED") {
        tidakTerbaca++;
        continue;
      }
      const point = angkaField(item, FIELD_POINT);
      if (point !== null) denganPoint++;
      const nilai = hargaBaru({ point, harga: angkaField(item, FIELD_HARGA) });
      if (nilai === null) continue;
      await graphql(token, UPDATE_MUTATION, {
        projectId: project.id,
        itemId: item.id,
        fieldId: hargaFieldId,
        value: nilai,
      });
      diperbarui++;
    }

    after = project.items.pageInfo.hasNextPage ? project.items.pageInfo.endCursor : null;
  } while (after);

  console.log(
    `Diperiksa ${diperiksa} item (${denganPoint} punya Point, ${tidakTerbaca} tidak terbaca), ${diperbarui} Harga diperbarui.`,
  );
  if (diperiksa > 0 && tidakTerbaca === diperiksa) {
    throw new Error("Semua item tidak terbaca (REDACTED). Token perlu scope `repo` untuk membaca issue di repo privat.");
  }
  if (tidakTerbaca > 0) console.log(`::warning::${tidakTerbaca} item tidak terbaca, token mungkin tidak punya akses ke repo-nya.`);
  return diperbarui;
}

if (import.meta.main) {
  const token = process.env.GH_PROJECT_TOKEN?.trim();
  const owner = process.env.GH_PROJECT_OWNER?.trim();
  const projectNumber = Number(process.env.GH_PROJECT_NUMBER);
  if (!token || !owner || !projectNumber) {
    throw new Error("GH_PROJECT_TOKEN, GH_PROJECT_OWNER, dan GH_PROJECT_NUMBER wajib diisi.");
  }
  await jalankan({ token, owner, projectNumber });
}
