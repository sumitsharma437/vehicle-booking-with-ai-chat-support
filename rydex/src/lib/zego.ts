import { createCipheriv, randomInt } from "node:crypto";

// ZEGO Token04 uses an AES-256-CBC payload and a big-endian binary envelope.
export function createZegoRoomToken(appId: number, secret: string, userId: string, roomId: string) {
  const issuedAt = Math.floor(Date.now() / 1000);
  const expiresAt = issuedAt + 3600;
  const alphabet = "0123456789abcdefghijklmnopqrstuvwxyz";
  const iv = Buffer.from(Array.from({ length: 16 }, () => alphabet[randomInt(alphabet.length)]).join(""));
  const cipher = createCipheriv("aes-256-cbc", Buffer.from(secret, "utf8"), iv);
  const claims = JSON.stringify({
    app_id: appId,
    user_id: userId,
    nonce: randomInt(-0x80000000, 0x80000000),
    ctime: issuedAt,
    expire: expiresAt,
    payload: JSON.stringify({
      room_id: roomId,
      privilege: { 1: 1, 2: 1 },
      stream_id_list: null,
    }),
  });
  const encrypted = Buffer.concat([cipher.update(claims, "utf8"), cipher.final()]);
  const header = Buffer.alloc(12 + iv.length);
  header.writeBigInt64BE(BigInt(expiresAt), 0);
  header.writeUInt16BE(iv.length, 8);
  iv.copy(header, 10);
  header.writeUInt16BE(encrypted.length, 10 + iv.length);
  return `04${Buffer.concat([header, encrypted]).toString("base64")}`;
}
