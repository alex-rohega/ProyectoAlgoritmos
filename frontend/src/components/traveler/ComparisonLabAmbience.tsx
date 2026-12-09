import { preload } from "react-dom";
import { ComparisonFlyby, comparisonFlybyImages } from "./ComparisonFlyby";
import type { ComparisonMetric } from "./comparisonMetrics";
import "./comparison-lab.css";

const engineer = new URL(
  "../../assets/traveler/comparison/engineer.png",
  import.meta.url,
).href;
const laboratory = new URL(
  "../../assets/traveler/comparison/laboratory.png",
  import.meta.url,
).href;

export function preloadComparisonLab() {
  preload(engineer, { as: "image" });
  preload(laboratory, { as: "image" });
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    for (const image of comparisonFlybyImages) {
      preload(image, { as: "image" });
    }
  }
}

export function ComparisonLabAmbience({
  speech,
  mouthCycles,
}: {
  speech?: ComparisonMetric;
  mouthCycles: number;
}) {
  return (
    <div className="comparison-lab-ambience" aria-hidden="true">
      <div className="comparison-lab-flash" />
      <ComparisonFlyby />
      <div className="comparison-lab-engineer">
        <img src={engineer} width={1086} height={1448} alt="" draggable={false} />
        {speech && (
          <span
            key={speech}
            className="comparison-lab-mouth"
            style={{
              backgroundImage: `url("${engineer}")`,
              animationIterationCount: mouthCycles,
            }}
          />
        )}
      </div>
    </div>
  );
}
