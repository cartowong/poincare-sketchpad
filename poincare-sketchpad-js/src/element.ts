import { DiagramError, parseDiagram } from "./parse";
import type { Diagram, Options } from "./types";
import { DiagramView } from "./view";

const ATTRIBUTES = ["src", "width", "height", "interactive", "grid", "background", "alt"];

const STYLE = `
  :host { all: initial; display: block; }
  .error { font: 12px/1.4 system-ui, sans-serif; color: #b00020; border: 1px solid #b00020; padding: 4px 8px; }
`;

/** Defines <poincare-diagram>. A function so that importing the library never touches `HTMLElement` (SSR). */
export function defineElement(): void {
  if (typeof customElements === "undefined" || customElements.get("poincare-diagram")) return;

  class PoincareDiagram extends HTMLElement {
    static observedAttributes = ATTRIBUTES;

    private root!: HTMLElement;
    private view?: DiagramView;
    private diagram?: Diagram;
    private loadToken = 0;
    private queued: "none" | "render" | "load" = "none";

    connectedCallback(): void {
      if (!this.root) {
        const shadow = this.attachShadow({ mode: "open" });
        const style = document.createElement("style");
        style.textContent = STYLE;
        this.root = document.createElement("div");
        shadow.append(style, this.root);
      }
      this.queue("load");
    }

    disconnectedCallback(): void {
      this.loadToken++;
      this.view?.destroy();
      this.view = undefined;
    }

    attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null): void {
      if (!this.isConnected || oldValue === newValue) return;
      this.queue(name === "src" ? "load" : "render");
    }

    /** Puts every free point back where the file saved it. */
    reset(): void {
      this.view?.reset();
    }

    // Several attributes usually change together; handle them once.
    private queue(kind: "render" | "load"): void {
      if (this.queued === "none") queueMicrotask(() => this.flush());
      if (this.queued !== "load") this.queued = kind;
    }

    private flush(): void {
      const kind = this.queued;
      this.queued = "none";
      if (!this.isConnected) return;
      if (kind === "load") void this.load();
      else if (kind === "render" && this.diagram) this.show(this.diagram);
    }

    private async load(): Promise<void> {
      const token = ++this.loadToken;
      this.diagram = undefined;
      try {
        const src = this.getAttribute("src");
        let text: string;
        if (src !== null) {
          const res = await fetch(src);
          if (!res.ok) throw new DiagramError(`Could not load ${src} (HTTP ${res.status}).`);
          text = await res.text();
        } else {
          // A parser-created element is connected before its children are parsed.
          if (document.readyState === "loading") {
            await new Promise((r) => document.addEventListener("DOMContentLoaded", r, { once: true }));
          }
          const script = this.querySelector('script[type="application/json"]');
          if (!script) throw new DiagramError('Give the element a "src" attribute or an inline JSON script.');
          text = script.textContent ?? "";
        }
        if (token !== this.loadToken) return;
        this.diagram = parseDiagram(text);
        this.show(this.diagram);
      } catch (e) {
        if (token === this.loadToken) this.fail(e);
      }
    }

    private show(diagram: Diagram): void {
      this.view?.destroy();
      this.view = undefined;
      this.root.replaceChildren();
      try {
        this.view = new DiagramView(this.root, diagram, this.options(), (detail) =>
          this.dispatchEvent(new CustomEvent("change", { detail })));
        this.dispatchEvent(new Event("load"));
      } catch (e) {
        this.fail(e);
      }
    }

    private options(): Options {
      const num = (name: string) => {
        const v = Number(this.getAttribute(name));
        return v > 0 && Number.isFinite(v) ? v : undefined;
      };
      return {
        width: num("width"),
        height: num("height"),
        interactive: this.hasAttribute("interactive"),
        grid: this.hasAttribute("grid"),
        background: this.getAttribute("background") ?? undefined,
        alt: this.getAttribute("alt") ?? undefined,
      };
    }

    private fail(e: unknown): void {
      const message = e instanceof Error ? e.message : String(e);
      console.error("poincare-diagram:", e);
      this.view?.destroy();
      this.view = undefined;
      const box = document.createElement("div");
      box.className = "error";
      box.setAttribute("role", "alert");
      box.textContent = `Diagram could not be shown: ${message}`;
      this.root.replaceChildren(box);
      this.dispatchEvent(new CustomEvent("error", { detail: { message } }));
    }
  }

  customElements.define("poincare-diagram", PoincareDiagram);
}
