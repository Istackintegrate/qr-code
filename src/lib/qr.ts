import QRCode from "qrcode";
import { cleanStyle, renderSvg, type QrStyle } from "./qr-svg";

export function qrSvg(data: string, input: QrStyle) {
  const style = cleanStyle(input);
  const { modules } = QRCode.create(data, { errorCorrectionLevel: style.ecc });
  return renderSvg(modules.size, (r, c) => Boolean(modules.get(r, c)), style);
}
