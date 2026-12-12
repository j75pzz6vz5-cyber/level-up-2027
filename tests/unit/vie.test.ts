import { describe, expect, it } from "vitest";
import { prochainsPrevus, relationsAContacter } from "@/lib/vie";
import type { VieItem } from "@/lib/schemas";

const t0 = "2027-01-01T00:00:00.000Z";
const item = (x: Partial<VieItem>): VieItem => ({
  id: Math.random().toString(36), type: "relation", titre: "Maman", date: null, lieu: "", budget: null, statut: "idee",
  frequenceJours: null, note: "", createdAt: t0, updatedAt: t0, ...x,
});
const now = new Date(2027, 2, 15);

describe("vie personnelle", () => {
  it("signale une relation sans nouvelles depuis trop longtemps", () => {
    const r = relationsAContacter([item({ frequenceJours: 14, date: "2027-02-20" }), item({ frequenceJours: 30, date: "2027-03-01" })], now);
    expect(r).toHaveLength(1);
    expect(r[0].jours).toBe(23);
  });
  it("une relation sans fréquence n'est jamais signalée", () => {
    expect(relationsAContacter([item({ date: "2020-01-01" })], now)).toHaveLength(0);
  });
  it("prochains voyages triés, passés exclus", () => {
    const r = prochainsPrevus([
      item({ type: "voyage", statut: "prevu", date: "2027-07-01", titre: "NY" }),
      item({ type: "voyage", statut: "prevu", date: "2027-04-01", titre: "Lisbonne" }),
      item({ type: "voyage", statut: "prevu", date: "2027-01-01", titre: "Passé" }),
    ], now);
    expect(r.map((x) => x.item.titre)).toEqual(["Lisbonne", "NY"]);
  });
});
