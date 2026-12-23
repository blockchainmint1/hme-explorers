import QRCode from "qrcode";

// SVG QR code for an address or hash. Mirrors the legacy explorers' /qr/<hash>
// endpoint so integrations that hot-linked <img src="/qr/..."> keep working.
export async function qrResponse(value: string): Promise<Response> {
  if (!/^[A-Za-z0-9]{1,128}$/.test(value)) {
    return new Response("invalid", { status: 400, headers: { "content-type": "text/plain" } });
  }
  const svg = await QRCode.toString(value, {
    type: "svg",
    margin: 1,
    width: 300,
    errorCorrectionLevel: "M",
  });
  return new Response(svg, {
    status: 200,
    headers: {
      "content-type": "image/svg+xml; charset=utf-8",
      "cache-control": "public, max-age=86400",
      "access-control-allow-origin": "*",
      "x-content-type-options": "nosniff",
    },
  });
}
