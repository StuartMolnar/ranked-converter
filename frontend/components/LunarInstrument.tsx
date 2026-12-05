import type { CSSProperties } from "react";

const surface = "/art/arcane-anomaly.webp";

export default function ArcaneAnomaly() {
  return (
    <div className="arcane-anomaly" aria-hidden="true" style={{ "--anomaly-surface": `url("${surface}")` } as CSSProperties}>
      <img src={surface} width={896} height={896} fetchPriority="high" alt="" />
      <span className="anomaly-optics" />
    </div>
  );
}
