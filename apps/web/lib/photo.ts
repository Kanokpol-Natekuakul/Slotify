export const photoUrl = (room: { id: string; photoVersion: number | null }) =>
  room.photoVersion === null ? undefined : `/api/resources/${room.id}/photo?v=${room.photoVersion}`
