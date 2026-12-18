import { notFound } from "next/navigation";
import DarsDirectory from "@/components/DarsDirectory";
import { FEATURES } from "@/lib/features";
import { getTranscripts, getVideos } from "@/lib/googleSheets";

export const metadata = { title: "Dars Syeikhuna" };
export const revalidate = 600;

export default async function Page() {
  if (!FEATURES.dars) notFound(); // dormant section — see BLUEPRINT_DARS_SYEIKHUNA.md
  const [videos, transcripts] = await Promise.all([getVideos(), getTranscripts()]);
  return <DarsDirectory videos={videos.map(({ _row, ...v }) => v)} transcripts={transcripts} />;
}
