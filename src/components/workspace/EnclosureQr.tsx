import { useEffect, useState } from "react";
import QRCode from "qrcode";

export function EnclosureQr({ enclosureId }: { enclosureId: string }) {
  const [image, setImage] = useState("");
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    setImage("");
    setError(false);
    const url = new URL("/workspace/care", window.location.origin);
    url.searchParams.set("enclosure", enclosureId);
    void QRCode.toDataURL(url.toString(), { width: 220, margin: 2, errorCorrectionLevel: "M" })
      .then(value => { if (active) setImage(value); })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [enclosureId]);
  return <details className="desk-enclosure-qr"><summary>QR-Etikett für {enclosureId}</summary>{error && <p role="alert">QR-Etikett konnte nicht erstellt werden.</p>}{image && <div><img src={image} alt={`QR-Code für Anlage ${enclosureId}`} width="180" height="180" /><p>Öffnet nach der Anmeldung die Pflegeansicht der aktuell zugeordneten Tierakte.</p><a href={image} download={`ExoGuard-Anlage-${enclosureId}.png`}>Etikett herunterladen</a></div>}</details>;
}
