import { useEffect, useState, type CSSProperties } from "react";
import "./comparison-flyby.css";
import "./comparison-crash-site.css";

const studentAircraft = new URL(
  "../../assets/traveler/comparison/student-aircraft.png",
  import.meta.url,
).href;
const policeAircraft = new URL(
  "../../assets/traveler/comparison/police-aircraft.png",
  import.meta.url,
).href;

const responders = new URL(
  "../../assets/traveler/comparison/police-response.png",
  import.meta.url,
).href;

export const comparisonFlybyImages = [studentAircraft, policeAircraft, responders];

const lanes = [
  { color: "blue", image: studentAircraft },
  { color: "amber", image: studentAircraft },
  { color: "police", image: policeAircraft },
] as const;

type Lane = (typeof lanes)[number];
type Flight = "crashing" | "landing" | "returning";
type Incident = { pass: number; lane: Lane; x: number; y: number };
const trailStops = Array.from({ length: 18 }, (_, index) => 2 + index * 5.5);
const diveStops = [
  { progress: .48, x: .72, y: .07 },
  { progress: .55, x: .76, y: .14 },
  { progress: .62, x: .80, y: .25 },
  { progress: .70, x: .84, y: .40 },
  { progress: .78, x: .88, y: .55 },
  { progress: .86, x: .92, y: .70 },
  { progress: .94, x: .96, y: .87 },
];

function impactPosition({ x, y }: Incident) {
  return { "--flyby-impact-x": `${x}vw`, "--flyby-floor": `${y}dvh` } as CSSProperties;
}

function CrashSite({ incident }: { incident: Incident }) {
  const aircraftStyle = { backgroundImage: `url("${incident.lane.image}")` };
  const respondersStyle = { backgroundImage: `url("${responders}")` };

  return (
    <div
      className={`comparison-flyby-lane ${incident.lane.color} is-crashing comparison-crash-site`}
      style={impactPosition(incident)}
    >
      <div className="comparison-crash-wreck">
        <span className="comparison-crash-wreck-piece tail" style={aircraftStyle} />
        <span className="comparison-crash-wreck-piece fuselage" style={aircraftStyle} />
      </div>
      <span className="comparison-flyby-impact" />
      <span className="comparison-crash-patrol" style={respondersStyle} />
      <div className="comparison-crash-helicopter">
        <span className="comparison-crash-searchlight" />
        <span className="comparison-crash-helicopter-body" style={respondersStyle} />
      </div>
    </div>
  );
}

function Aircraft({
  lane, flight, incident,
}: {
  lane: Lane;
  flight?: Flight;
  incident?: Incident;
}) {
  const crashing = flight === "crashing";
  const returning = flight === "returning";
  const stops = incident && (crashing || flight === "landing")
    ? trailStops.filter((stop) => stop <= incident.x * .67)
    : trailStops;

  return (
    <div className={`comparison-flyby-lane ${lane.color}${flight ? ` is-${flight}` : ""}`}>
      {stops.map((stop) => (
        <span
          className="comparison-flyby-cloud"
          key={stop}
          style={{
            left: `${returning ? 100 - stop : stop}%`,
            animationDelay: `calc(var(--flyby-delay) + var(--flyby-duration) * ${(stop + 9) / 109})`,
          }}
        />
      ))}
      {crashing && diveStops.map(({ progress, x, y }) => (
        <span
          className="comparison-flyby-failure-smoke"
          key={progress}
          style={{
            left: `calc(var(--flyby-impact-x) * ${x})`,
            top: `calc(var(--flyby-floor) * ${y})`,
            animationDelay: `calc(var(--flyby-delay) + var(--flyby-duration) * ${progress})`,
          }}
        />
      ))}
      <div
        className="comparison-flyby-aircraft"
        style={{ backgroundImage: `url("${lane.image}")` }}
      />
    </div>
  );
}

export function ComparisonFlyby() {
  const [pass, setPass] = useState<{ number: number; incident?: Incident }>();

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer: number | undefined;
    let number = 0;
    let incidentEndsAt = 0;

    const schedule = () => {
      window.clearTimeout(timer);
      if (motion.matches || document.hidden) return;

      const wait = 3000 + Math.floor(Math.random() * 3001);
      timer = window.setTimeout(() => {
        number += 1;
        const incident = number % 3 === 0
          ? {
            pass: number,
            lane: lanes[Math.floor(Math.random() * lanes.length)],
            x: 30 + Math.random() * 58,
            y: 92 + Math.random() * 3,
          }
          : undefined;
        if (incident) incidentEndsAt = performance.now() + 6000;
        const passNumber = number;
        setPass((previous) => ({ number: passNumber, incident: incident ?? previous?.incident }));
        schedule();
      }, Math.max(wait, incidentEndsAt - performance.now()));
    };

    schedule();
    motion.addEventListener("change", schedule);
    document.addEventListener("visibilitychange", schedule);
    return () => {
      window.clearTimeout(timer);
      motion.removeEventListener("change", schedule);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, []);

  if (!pass) return null;
  const { incident } = pass;
  const active = incident?.pass === pass.number ? incident : undefined;
  return (
    <div className="comparison-flyby">
      <div key={pass.number} style={active && impactPosition(active)}>
        {lanes.map((lane) => (
          <Aircraft
            key={lane.color}
            lane={lane}
            incident={active}
            flight={
              lane === active?.lane ? "crashing" :
              active && lane.color === "police" ? "landing" : undefined
            }
          />
        ))}
        {active?.lane.color === "police" && lanes.slice(0, 2).map((lane) => (
          <Aircraft key={`return-${lane.color}`} lane={lane} flight="returning" />
        ))}
      </div>
      {incident && <CrashSite key={incident.pass} incident={incident} />}
    </div>
  );
}
