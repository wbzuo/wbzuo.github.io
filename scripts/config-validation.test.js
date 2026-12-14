import test from "node:test";
import assert from "node:assert/strict";
import { loadConfigs, validateConfigs } from "./config-validation.js";
import { parseConfig } from "../src/utils/parseConfig.js";

const samplePaper = (id) => ({
  id,
  title: `Sample Paper (${id})`,
  image: "assets/portrait.jpg",
  authors: [{ text: "Wenbin Zuo", strong: true }],
  venue: "CVPR 2026",
  venueType: "conference",
  tags: ["Vision"],
  link: "https://arxiv.org/abs/2601.00001",
  citation: "Zuo et al. Sample Paper. CVPR 2026.",
});

const sampleNarrative = {
  template: "narrative",
  takeaway: "Key takeaway.",
  intro: "Short intro.",
  headline: "Method headline.",
  method: "Method details.",
  figure: "assets/portrait.jpg",
  figureCaption: "Method overview.",
  steps: [{ title: "Step 1", text: "Do step 1." }],
  blendFigureBackground: false,
  labels: { idea: "Research question" },
};

test("current configuration and asset references are valid", () => {
  assert.deepEqual(validateConfigs(loadConfigs()), []);
});

test("JSONC supports comments without corrupting strings", () => {
  const source = '{ // heading\n "url": "https://example.com/*keep*/", /* note */ "value": 1 }';
  assert.equal(parseConfig(source, "theme.jsonc", true).url, "https://example.com/*keep*/");
  assert.throws(() => parseConfig(source, "content.json"), /content.json:1:/);
  assert.throws(() => parseConfig('{"value":}', "broken.json"), /broken.json:1:/);
});

test("missing required fields report their file and location", () => {
  const config = loadConfigs();
  delete config["hero.json"].primaryLinks;
  assert.match(validateConfigs(config).join("\n"), /hero.json.*primaryLinks/);
});

test("duplicate publication IDs and unknown preview IDs are rejected", () => {
  const config = loadConfigs();
  config["publications.json"] = [samplePaper("paper-a"), samplePaper("paper-a")];
  config["publication-previews.json"] = { "orphan-id": { template: "basic" } };
  const errors = validateConfigs(config).join("\n");
  assert.match(errors, /duplicate ID/);
  assert.match(errors, /orphan-id: no publication/);
});

test("publications without custom previews are valid", () => {
  const config = loadConfigs();
  config["publication-previews.json"] = {};
  assert.deepEqual(validateConfigs(config), []);
});

test("missing assets and invalid chart values are rejected", () => {
  const config = loadConfigs();
  config["publications.json"] = [samplePaper("paper-a")];
  config["publication-previews.json"] = {
    "paper-a": {
      ...sampleNarrative,
      template: "comparison",
      resultTitle: "Results",
      rows: [{ label: "Ours", value: "2" }],
    },
  };
  const errors = validateConfigs(config, () => false).join("\n");
  assert.match(errors, /asset not found/);
  assert.match(errors, /rows\/0\/value/);
});

test("layout-specific fields and unknown keys are checked", () => {
  const config = loadConfigs();
  config["publications.json"] = [samplePaper("paper-a")];
  config["publication-previews.json"] = {
    "paper-a": {
      ...sampleNarrative,
      template: "budget",
      resultTitle: "Budget",
      rows: [{ label: "Ours", value: "80%" }],
    },
  };
  assert.match(validateConfigs(config).join("\n"), /ablationRows: required/);
  config["education.json"].enable = true;
  assert.match(validateConfigs(config).join("\n"), /additionalProperty.*enable/);
});

test("fixed templates support minimal basic, narrative and legacy layout configs", () => {
  const config = loadConfigs();
  config["publications.json"] = [samplePaper("paper-a")];
  config["publication-previews.json"] = {
    "paper-a": { template: "basic", abstractExpanded: true },
  };
  assert.deepEqual(validateConfigs(config), []);
  config["publication-previews.json"]["paper-a"] = { ...sampleNarrative };
  assert.deepEqual(validateConfigs(config), []);
  delete config["publication-previews.json"]["paper-a"].figure;
  assert.match(validateConfigs(config).join("\n"), /figure: required for narrative/);
  config["publication-previews.json"]["paper-a"] = { ...sampleNarrative, layout: "narrative" };
  delete config["publication-previews.json"]["paper-a"].template;
  assert.deepEqual(validateConfigs(config), []);
});
