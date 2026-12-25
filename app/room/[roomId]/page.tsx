import { MusicApp } from "../../../components/MusicApp";

export default async function RoomPage({
  params,
}: {
  params: Promise<{ roomId: string }>;
}) {
  const { roomId } = await params;
  return <MusicApp roomId={roomId} />;
}
