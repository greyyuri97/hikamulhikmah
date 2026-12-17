import KitabNotesView from "@/components/KitabNotesView";
import { noteMonths, queryNotes } from "@/lib/notesQuery";
import { NOTE_SECTIONS } from "@/lib/sections";

const S = NOTE_SECTIONS.bukhari;
export const metadata = { title: S.title };
// Static + ISR: no cookies read here (admin is detected in the browser), so the page is served
// from cache and only the newest 12 notes travel; admin writes revalidate this path immediately.
export const revalidate = 600;

export default async function Page() {
  const [initial, months] = await Promise.all([queryNotes("bukhari"), noteMonths("bukhari")]);
  return <KitabNotesView initial={initial} months={months} sectionKey={S.key} title={S.title} arabic={S.arabic} blurb={S.blurb} href={S.href} />;
}
