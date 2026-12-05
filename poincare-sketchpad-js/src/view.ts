import { dragValues } from "./drag";
import { makeView, squareSide } from "./frame";
import type { View } from "./frame";
import { computeAll, recomputeFrom } from "./geometry";
import { buildScene, type Scene } from "./scene";
import type { Computed, Diagram, FreeValues, Options } from "./types";

export interface ChangeDetail {
  id: number;
  x: number;
  y: number;
}

/** A diagram drawn into a container: owns the SVG, the resize tracking and the dragging. */
export class DiagramView {
  private wrapper = document.createElement("div");
  private free: FreeValues = new Map();
  private saved: Computed[];
  private computed: Computed[];
  private index = new Map<number, number>();
  private view!: View;
  private scene!: Scene;
  private observer?: ResizeObserver;
  private lastAvailable = -1;
  private drags = 0;

  constructor(
    container: Element | ShadowRoot,
    private diagram: Diagram,
    private readonly opts: Options,
    private onChange?: (d: ChangeDetail) => void,
  ) {
    this.saved = computeAll(diagram.objects);
    this.computed = this.saved.slice();
    diagram.objects.forEach((o, i) => this.index.set(o.id, i));
    this.wrapper.style.cssText = "display:block;width:100%";
    container.append(this.wrapper);
    this.draw();
    if (typeof ResizeObserver !== "undefined") {
      this.observer = new ResizeObserver(() => {
        if (!this.drags && this.wrapper.clientWidth !== this.lastAvailable) this.draw();
      });
      this.observer.observe(this.wrapper);
    }
  }

  /** Puts every free point back where the file saved it. */
  reset(): void {
    this.free.clear();
    this.computed = this.saved.slice();
    this.scene.update(this.computed);
  }

  destroy(): void {
    this.observer?.disconnect();
    this.wrapper.remove();
  }

  private draw(): void {
    this.drags = 0;
    this.lastAvailable = this.wrapper.clientWidth;
    this.view = makeView(squareSide(this.opts, this.lastAvailable));
    this.scene = buildScene(this.diagram, this.view, this.opts);
    this.scene.update(this.computed);
    this.wrapper.replaceChildren(this.scene.svg);
    for (const [id, hit] of this.scene.hits) this.listen(id, hit);
  }

  private listen(id: number, hit: SVGCircleElement): void {
    const o = this.diagram.objects[this.index.get(id)!];
    let pointer: number | null = null;
    const move = (e: PointerEvent) => {
      if (e.pointerId !== pointer) return;
      const rect = this.scene.svg.getBoundingClientRect();
      const k = rect.width ? this.view.side / rect.width : 1;
      const [mx, my] = this.view.fromPixel((e.clientX - rect.left) * k, (e.clientY - rect.top) * k);
      const values = dragValues(o, (pid) => this.computed[this.index.get(pid)!], mx, my);
      if (!values) return;
      this.free.set(id, values);
      recomputeFrom(this.diagram.objects, this.computed, id, this.free);
      this.scene.update(this.computed);
      const c = this.computed[this.index.get(id)!];
      if (c.defined && c.kind === "point") this.onChange?.({ id, x: c.x, y: c.y });
    };
    const end = (e: PointerEvent) => {
      if (e.pointerId !== pointer) return;
      pointer = null;
      hit.style.cursor = "grab";
      // Resizes are held back during a drag; catch up once the last one ends.
      if (--this.drags === 0 && this.wrapper.clientWidth !== this.lastAvailable) this.draw();
    };
    hit.addEventListener("pointerdown", (e) => {
      if (pointer !== null || e.button !== 0) return;
      e.preventDefault();
      hit.setPointerCapture(e.pointerId);
      pointer = e.pointerId;
      this.drags++;
      hit.style.cursor = "grabbing";
    });
    hit.addEventListener("pointermove", move);
    hit.addEventListener("pointerup", end);
    hit.addEventListener("pointercancel", end);
    hit.addEventListener("lostpointercapture", end);
  }
}
