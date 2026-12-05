import { defineElement } from "./element";
import { parseDiagram } from "./parse";
import type { Options } from "./types";
import { DiagramView } from "./view";

export type { Options } from "./types";
export { DiagramError } from "./parse";

/**
 * Draws a diagram (a parsed object or a JSON string) into `target`.
 * Throws a DiagramError if the diagram is invalid.
 */
export function render(
  target: Element, diagram: object | string, options: Options = {},
): { reset(): void; destroy(): void } {
  const view = new DiagramView(target, parseDiagram(diagram), options);
  return { reset: () => view.reset(), destroy: () => view.destroy() };
}

defineElement();
