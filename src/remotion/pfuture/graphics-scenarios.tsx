// The walkthrough half of the Promising Future set: the four 1v1 scenarios and
// the article's four worked examples. All eight render from Scenario data via
// one component — a chain walked left to right through its states.
import React from "react";
import { INK_2 } from "../../lib/social/tokens";
import { Footnote, useRise } from "../kit/ui";
import type { PFProps, Scenario } from "./props";
import { Callout, Chip, CornerCards, SceneHead, Scene, StateStrip } from "./ui";

type G = React.FC<{ data: PFProps; duration: number }>;

const STRIP_DELAY = 20;
const STRIP_STEP = 16;

const ScenarioView: React.FC<{ scenario: Scenario; duration: number }> = ({ scenario, duration }) => {
  const afterStrip = STRIP_DELAY + scenario.states.length * STRIP_STEP + 10;
  return (
    <Scene duration={duration}>
      <SceneHead eyebrow={scenario.eyebrow} title={scenario.title} />
      {scenario.intro ? (
        <div style={{ ...useRise(8), fontSize: 29, fontWeight: 500, color: INK_2, marginTop: -18, marginBottom: 30, lineHeight: 1.3 }}>
          {scenario.intro}
        </div>
      ) : null}
      {scenario.board ? (
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 28 }}>
          {scenario.board.map((note, i) => (
            <Chip key={note} delay={12 + i * 6}>
              {note}
            </Chip>
          ))}
        </div>
      ) : null}
      <StateStrip states={scenario.states} delay={STRIP_DELAY} step={STRIP_STEP} />
      <div style={{ marginTop: 34 }}>
        <Callout delay={afterStrip} tone={scenario.punchTone ?? "brand"}>
          {scenario.punch}
        </Callout>
      </div>
      {scenario.footnote ? <Footnote delay={afterStrip + 16}>{scenario.footnote}</Footnote> : null}
      <CornerCards slugs={scenario.cards} delay={STRIP_DELAY + 8} />
    </Scene>
  );
};

/** One graphic per scenario key, bound to the shared props object. */
export const scenarioGraphic = (key: string): G =>
  function ScenarioGraphic({ data, duration }) {
    const scenario = data.scenarios[key];
    if (!scenario) throw new Error(`unknown Promising Future scenario: ${key}`);
    return <ScenarioView scenario={scenario} duration={duration} />;
  };
