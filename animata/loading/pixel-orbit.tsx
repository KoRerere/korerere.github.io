import type { CSSProperties } from "react";
import "./pixel-orbit.css";

import { type State, states, tiles } from "./pixel-orbit-data";

function Orbit({ state }: { state: State }) {
  return (
    <div className="pixel-orbit-state" data-orbit-state={state}>
      <svg aria-hidden="true" viewBox="0 0 112 112" className="pixel-orbit-shape">
        {tiles.map(([points, order], index) => (
          <polygon
            key={points}
            points={points}
            style={{ "--order": order, "--tile": index } as CSSProperties}
          />
        ))}
      </svg>
      <span>{state}</span>
    </div>
  );
}

export default function PixelOrbit({ state }: { state?: State }) {
  return (
    <div
      className={state ? "pixel-orbit pixel-orbit-single" : "pixel-orbit"}
      role="img"
      aria-label={state ?? "Eight pixel sphere loading animations"}
    >
      {state ? (
        <Orbit state={state} />
      ) : (
        <div className="pixel-orbit-grid" aria-hidden="true">
          {states.map((entry) => (
            <Orbit key={entry} state={entry} />
          ))}
        </div>
      )}
    </div>
  );
}
