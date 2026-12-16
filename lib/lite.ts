import type { DinnerLite, GuestLite } from "./ai-contracts";
import type { Dinner, Guest } from "./types";

export function toDinnerLite(d: Dinner): DinnerLite {
  return {
    name: d.name,
    topic: d.topic,
    topicPresetId: d.topicPresetId,
    date: d.date,
    time: d.time,
    city: d.city,
    seats: d.seats,
    budget: d.budget,
    audience: d.audience,
    hostName: d.hostName,
    hostRole: d.hostRole,
    hostFirm: d.hostFirm,
  };
}

export function toGuestLite(g: Guest): GuestLite {
  return {
    id: g.id,
    name: g.name,
    title: g.title,
    firm: g.firm,
    firmType: g.firmType,
    aumBand: g.aumBand,
    relationship: g.relationship,
    city: g.city,
    signals: g.signals,
    notes: g.notes,
    status: g.status,
    mixRole: g.mixRole,
  };
}
