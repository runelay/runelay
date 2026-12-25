import { createPublicKey, verify } from "node:crypto";
import { attemptSync, PROTECTION_SIGNATURE_CONTEXT, type ProtectionChallengeView } from "@runelay/shared";

const POINT_BYTES = 65;

const COORDINATE_BYTES = 32;

const UNCOMPRESSED = 0x04;

export const signedBytes = ({
  origin,
  userId,
  id,
  nonce,
  action,
  fields,
}: Omit<ProtectionChallengeView, "expiresAt">) =>
  Buffer.concat(
    [PROTECTION_SIGNATURE_CONTEXT, origin, userId, id, nonce, action, ...fields.map(({ value }) => value)].flatMap(
      (part) => {
        const bytes = Buffer.from(part, "utf8");
        const length = Buffer.alloc(4);
        length.writeUInt32BE(bytes.length);
        return [length, bytes];
      },
    ),
  );

const importPoint = (publicKey: string) => {
  const point = Buffer.from(publicKey, "base64");
  if (point.length !== POINT_BYTES || point[0] !== UNCOMPRESSED) throw new Error("not an uncompressed P-256 point");
  const x = point.subarray(1, 1 + COORDINATE_BYTES).toString("base64url");
  const y = point.subarray(1 + COORDINATE_BYTES).toString("base64url");
  return createPublicKey({ key: { kty: "EC", crv: "P-256", x, y }, format: "jwk" });
};

export const isDeviceKey = (publicKey: string) => !attemptSync(() => importPoint(publicKey), "INVALID_INPUT").error;

export const isSignedBy = (publicKey: string, message: Buffer, signature: string) =>
  attemptSync(
    () => verify("sha256", message, importPoint(publicKey), Buffer.from(signature, "base64")),
    "INVALID_INPUT",
  ).data === true;
