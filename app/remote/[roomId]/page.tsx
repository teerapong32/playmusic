import { MusicApp } from "../../../components/MusicApp";

export default async function RemotePage({
  params,
}: {
  params: Promise<{ roomId: string }>;
}) {
  const { roomId } = await params;
  return <MusicApp roomId={roomId} remote />;
}
