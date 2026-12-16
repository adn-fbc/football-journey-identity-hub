export interface IndonesianRegion {
  id: string;
  name: string;
}

const API_BASE_URL = "https://www.emsifa.com/api-wilayah-indonesia/v2";

async function fetchRegions(path: string): Promise<IndonesianRegion[]> {
  const response = await fetch(`${API_BASE_URL}/${path}`);
  if (!response.ok) throw new Error("Wilayah tidak dapat dimuat.");

  const payload: unknown = await response.json();
  if (
    typeof payload !== "object" ||
    payload === null ||
    !("data" in payload) ||
    !Array.isArray(payload.data)
  ) {
    throw new Error("Format data wilayah tidak valid.");
  }

  return payload.data.map((region: unknown) => {
    if (
      typeof region !== "object" ||
      region === null ||
      !("id" in region) ||
      typeof region.id !== "string" ||
      !("name" in region) ||
      typeof region.name !== "string"
    ) {
      throw new Error("Format data wilayah tidak valid.");
    }
    return { id: region.id, name: region.name };
  });
}

export function getIndonesianProvinces(): Promise<IndonesianRegion[]> {
  return fetchRegions("provinces.json");
}

export function getIndonesianRegencies(provinceId: string): Promise<IndonesianRegion[]> {
  return fetchRegions(`regencies/${encodeURIComponent(provinceId)}.json`);
}
