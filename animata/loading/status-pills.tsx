import type { CSSProperties } from "react";
import {
  type PillStyle,
  type Status,
  statuses,
  statusDots,
  translations,
} from "./status-pills-data";
import "./status-pills.css";

function StatusPill({ status, style }: { status: Status; style: PillStyle }) {
  return (
    <span
      className="status-pill"
      data-style={style}
      data-status={status}
      role="img"
      aria-label={status}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {statusDots(status, style).map(({ x, y, delay }) =>
          style === "A" ? (
            <rect
              key={`${x}-${y}`}
              x={x}
              y={y}
              width="1.65"
              height="1.65"
              rx=".25"
              style={{ "--pill-delay": delay } as CSSProperties}
            />
          ) : (
            <circle
              key={`${x}-${y}`}
              cx={x}
              cy={y}
              r=".63"
              style={{ "--pill-delay": delay } as CSSProperties}
            />
          ),
        )}
      </svg>
      {style === "A" && status === "Translating" ? (
        <span className="status-pill-translations" aria-hidden="true">
          {translations.map((text, index) => (
            <span key={text} style={{ "--pill-language": index } as CSSProperties}>
              {text}
            </span>
          ))}
        </span>
      ) : (
        <span aria-hidden="true">
          {status}
          {style === "B" ? "..." : ""}
        </span>
      )}
      {style === "A" && status === "Uploading" ? (
        <span className="status-pill-progress" aria-hidden="true" />
      ) : null}
    </span>
  );
}

export default function StatusPills({
  status,
  style = "A",
}: {
  status?: Status;
  style?: PillStyle;
}) {
  return (
    <div className={status ? "status-pills status-pills-single" : "status-pills"}>
      {status ? (
        <StatusPill status={status} style={style} />
      ) : (
        <div className="status-pills-grid">
          {(["A", "B"] as const).map((entry) => (
            <div key={entry} className="status-pills-column">
              <span className="status-pills-letter">{entry}</span>
              {statuses.map((label) => (
                <StatusPill key={label} status={label} style={entry} />
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
