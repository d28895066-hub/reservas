import { publicClient } from "@/lib/supabase/public";
import { computeSlots, localToInstant } from "@/lib/slots";
import { isDate } from "@/lib/dates";

const hm = (t: string) => t.slice(0, 5);

/** Huecos libres de un empleado para un servicio en un día (YYYY-MM-DD, zona del negocio). */
export async function getSlots(slug: string, serviceId: string, staffId: string, date: string): Promise<Date[]> {
  if (!isDate(date)) return [];
  const db = publicClient();
  const { data: biz } = await db.from("businesses").select("id, timezone").eq("slug", slug).maybeSingle();
  if (!biz) return [];
  const [{ data: svc }, { data: staff }] = await Promise.all([
    db.from("services").select("duration_min").eq("id", serviceId).eq("business_id", biz.id).eq("active", true).maybeSingle(),
    db.from("staff").select("id").eq("id", staffId).eq("business_id", biz.id).eq("active", true).maybeSingle(),
  ]);
  if (!svc || !staff) return [];

  const weekday = new Date(date + "T12:00:00Z").getUTCDay();
  const from = localToInstant(date, "00:00", biz.timezone);
  const next = new Date(new Date(date + "T12:00:00Z").getTime() + 86_400_000).toISOString().slice(0, 10);
  const to = localToInstant(next, "00:00", biz.timezone);

  const [{ data: wh }, { data: off }, { data: busy }] = await Promise.all([
    db.from("working_hours").select("start_time, end_time").eq("staff_id", staffId).eq("weekday", weekday),
    db.from("time_off").select("day").eq("staff_id", staffId).eq("day", date),
    db.rpc("get_busy", { p_slug: slug, p_staff_id: staffId, p_from: from.toISOString(), p_to: to.toISOString() }),
  ]);

  return computeSlots({
    date,
    timezone: biz.timezone,
    durationMin: svc.duration_min,
    hours: (wh ?? []).map((h) => ({ start: hm(h.start_time), end: hm(h.end_time) })),
    busy: ((busy ?? []) as { starts_at: string; ends_at: string }[]).map((b) => ({ start: new Date(b.starts_at), end: new Date(b.ends_at) })),
    dayOff: (off ?? []).length > 0,
    now: new Date(),
  });
}
