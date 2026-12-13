package poincaresketchpad.geometry

import org.junit.jupiter.api.Test
import org.junit.jupiter.api.Assertions.*
import kotlin.math.*

class GeodesicTest {

    private val EPS = 1e-7

    private fun makeManager(): Map<Int, GeometricObject> {
        val objects = linkedMapOf<Int, GeometricObject>()
        return objects
    }

    @Test
    fun `Line through two points is defined`() {
        val objects = linkedMapOf<Int, GeometricObject>()
        val p1 = FreePoint(0, 0.3, 0.2)
        val p2 = FreePoint(1, -0.1, 0.4)
        objects[0] = p1; objects[1] = p2
        val line = Line(2, 0, 1)
        objects[2] = line
        line.recompute(objects)
        assertTrue(line.isDefined)
        assertEquals(0.3, line.x1, EPS)
        assertEquals(0.2, line.y1, EPS)
    }

    @Test
    fun `Line through same point is undefined`() {
        val objects = linkedMapOf<Int, GeometricObject>()
        val p1 = FreePoint(0, 0.3, 0.2)
        val p2 = FreePoint(1, 0.3, 0.2)
        objects[0] = p1; objects[1] = p2
        val line = Line(2, 0, 1)
        objects[2] = line
        line.recompute(objects)
        assertFalse(line.isDefined)
    }

    @Test
    fun `Line through origin is diameter`() {
        val objects = linkedMapOf<Int, GeometricObject>()
        val p1 = FreePoint(0, 0.3, 0.0)
        val p2 = FreePoint(1, -0.5, 0.0)
        objects[0] = p1; objects[1] = p2
        val line = Line(2, 0, 1)
        objects[2] = line
        line.recompute(objects)
        assertTrue(line.isDefined)
        assertTrue(line.isDiameter)
    }

    @Test
    fun `Line arc is orthogonal to unit circle`() {
        val objects = linkedMapOf<Int, GeometricObject>()
        val p1 = FreePoint(0, 0.3, 0.2)
        val p2 = FreePoint(1, -0.1, 0.4)
        objects[0] = p1; objects[1] = p2
        val line = Line(2, 0, 1)
        objects[2] = line
        line.recompute(objects)
        if (!line.isDiameter) {
            val centerNormSq = line.arcCenterX * line.arcCenterX + line.arcCenterY * line.arcCenterY
            assertEquals(line.arcRadius * line.arcRadius + 1.0, centerNormSq, 1e-6)
        }
    }

    @Test
    fun `Segment between two points is defined`() {
        val objects = linkedMapOf<Int, GeometricObject>()
        val p1 = FreePoint(0, 0.2, 0.3)
        val p2 = FreePoint(1, -0.4, 0.1)
        objects[0] = p1; objects[1] = p2
        val seg = Segment(2, 0, 1)
        objects[2] = seg
        seg.recompute(objects)
        assertTrue(seg.isDefined)
        assertEquals(GeodesicType.SEGMENT, seg.geodesicType)
    }

    @Test
    fun `Ray from endpoint through point is defined`() {
        val objects = linkedMapOf<Int, GeometricObject>()
        val p1 = FreePoint(0, 0.1, 0.2)
        val p2 = FreePoint(1, 0.5, 0.3)
        objects[0] = p1; objects[1] = p2
        val ray = Ray(2, 0, 1)
        objects[2] = ray
        ray.recompute(objects)
        assertTrue(ray.isDefined)
        assertEquals(GeodesicType.RAY, ray.geodesicType)
    }

    @Test
    fun `PerpendicularLine is defined`() {
        val objects = linkedMapOf<Int, GeometricObject>()
        val p1 = FreePoint(0, 0.3, 0.0)
        val p2 = FreePoint(1, -0.3, 0.0)
        objects[0] = p1; objects[1] = p2
        val line = Line(2, 0, 1)
        objects[2] = line
        line.recompute(objects)

        val p3 = FreePoint(3, 0.0, 0.4)
        objects[3] = p3
        val perp = PerpendicularLine(4, 3, 2)
        objects[4] = perp
        perp.recompute(objects)
        assertTrue(perp.isDefined)
    }

    /** Unit tangent of geodesic [g] at a point (x, y) on it, computed from its stored circle or line. */
    private fun tangentAt(g: GeodesicLike, x: Double, y: Double): Pair<Double, Double> {
        val (tx, ty) = if (g.isDiameter) Pair(g.x2 - g.x1, g.y2 - g.y1)
            else Pair(-(y - g.arcCenterY), x - g.arcCenterX)
        val len = hypot(tx, ty)
        return Pair(tx / len, ty / len)
    }

    private fun assertOnGeodesic(g: GeodesicLike, x: Double, y: Double) {
        if (g.isDiameter) assertEquals(0.0, x * g.y1 - y * g.x1, 1e-9)
        else assertEquals(g.arcRadius, hypot(x - g.arcCenterX, y - g.arcCenterY), 1e-9)
    }

    private fun assertPerpendicularAtPointOnParent(ax: Double, ay: Double, bx: Double, by: Double) {
        val objects = linkedMapOf<Int, GeometricObject>()
        objects[0] = FreePoint(0, ax, ay)
        objects[1] = FreePoint(1, bx, by)
        val parent = Line(2, 0, 1)
        objects[2] = parent
        parent.recompute(objects)
        // Point 0 defines the parent, so it lies on it exactly.
        val perp = PerpendicularLine(3, 0, 2)
        objects[3] = perp
        perp.recompute(objects)

        assertTrue(perp.isDefined)
        assertOnGeodesic(perp, ax, ay)
        assertOnGeodesic(perp, perp.x2, perp.y2)
        assertTrue(hypot(perp.x2 - ax, perp.y2 - ay) > 1e-3, "second defining point is distinct")
        val (t1x, t1y) = tangentAt(parent, ax, ay)
        val (t2x, t2y) = tangentAt(perp, ax, ay)
        assertEquals(0.0, t1x * t2x + t1y * t2y, 1e-9, "tangents at the point are orthogonal")
    }

    @Test
    fun `PerpendicularLine at a point on an arc parent is orthogonal`() {
        assertPerpendicularAtPointOnParent(0.3, 0.2, -0.1, 0.4)
    }

    @Test
    fun `PerpendicularLine at a point on a diameter parent is orthogonal`() {
        assertPerpendicularAtPointOnParent(0.5, 0.0, -0.3, 0.0)
    }
}
