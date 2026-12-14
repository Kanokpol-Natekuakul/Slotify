/** ส่งเวลาเข้ามาจากข้างนอก เทสจะได้กำหนดเวลาเองได้ */
export type Clock = () => Date

export const systemClock: Clock = () => new Date()
