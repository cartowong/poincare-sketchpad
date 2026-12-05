package poincaresketchpad.geometry

import org.junit.jupiter.api.Test
import org.junit.jupiter.api.Assertions.*
import kotlin.math.*

class IntersectionTest {

    private val EPS = 1e-6

    @Test
    fun `two crossing lines intersect inside disk`() {
        val objects = linkedMapOf<Int, GeometricObject>()
        // Horizontal line through origin
        val p1 = FreePoint(0, 0.5, 0.0); objects[0] = p1
        val p2 = FreePoint(1, -0.5, 0.0); objects[1] = p2
        val line1 = Line(2, 0, 1); objects[2] = line1; line1.recompute(objects)

        // Vertical line through origin
        val p3 = FreePoint(3, 0.0, 0.5); objects[3] = p3
        val p4 = FreePoint(4, 0.0, -0.5); objects[4] = p4
        val line2 = Line(5, 3, 4); objects[5] = line2; line2.recompute(objects)

        val isect = GeodesicGeodesicIntersection(6, 2, 5)
        objects[6] = isect
        isect.recompute(objects)

        assertTrue(isect.isDefined)
        assertEquals(0.0, isect.x, EPS)
        assertEquals(0.0, isect.y, EPS)
    }

    @Test
    fun `two non-crossing geodesics have no intersection`() {
        val objects = linkedMapOf<Int, GeometricObject>()
        // Two arcs that don't cross
        val p1 = FreePoint(0, 0.5, 0.3); objects[0] = p1
        val p2 = FreePoint(1, 0.5, -0.3); objects[1] = p2
        val line1 = Segment(2, 0, 1); objects[2] = line1; line1.recompute(objects)

        val p3 = FreePoint(3, -0.5, 0.3); objects[3] = p3
        val p4 = FreePoint(4, -0.5, -0.3); objects[4] = p4
        val line2 = Segment(5, 3, 4); objects[5] = line2; line2.recompute(objects)

        val isect = GeodesicGeodesicIntersection(6, 2, 5)
        objects[6] = isect
        isect.recompute(objects)

        assertFalse(isect.isDefined)
    }

    @Test
    fun `geodesic circle intersection`() {
        val objects = linkedMapOf<Int, GeometricObject>()
        val p1 = FreePoint(0, -0.5, 0.0); objects[0] = p1
        val p2 = FreePoint(1, 0.5, 0.0); objects[1] = p2
        val line = Line(2, 0, 1); objects[2] = line; line.recompute(objects)

        // Circle center off the line so sign disambiguation works (cross product non-zero)
        val center = FreePoint(3, 0.0, 0.2); objects[3] = center
        val rp = FreePoint(4, 0.3, 0.2); objects[4] = rp
        val circle = Circle(5, 3, 4); objects[5] = circle; circle.recompute(objects)

        val isect1 = GeodesicCircleIntersection(6, 2, 5, 1)
        objects[6] = isect1
        isect1.recompute(objects)
        assertTrue(isect1.isDefined)

        val isect2 = GeodesicCircleIntersection(7, 2, 5, -1)
        objects[7] = isect2
        isect2.recompute(objects)
        assertTrue(isect2.isDefined)

        // The two intersections should be different
        val dist = hypot(isect1.x - isect2.x, isect1.y - isect2.y)
        assertTrue(dist > EPS)
    }

    @Test
    fun `circle circle intersection`() {
        val objects = linkedMapOf<Int, GeometricObject>()
        val c1 = FreePoint(0, -0.2, 0.0); objects[0] = c1
        val r1 = FreePoint(1, 0.1, 0.0); objects[1] = r1
        val circle1 = Circle(2, 0, 1); objects[2] = circle1; circle1.recompute(objects)

        val c2 = FreePoint(3, 0.2, 0.0); objects[3] = c2
        val r2 = FreePoint(4, -0.1, 0.0); objects[4] = r2
        val circle2 = Circle(5, 3, 4); objects[5] = circle2; circle2.recompute(objects)

        val isect1 = CircleCircleIntersection(6, 2, 5, 1)
        objects[6] = isect1
        isect1.recompute(objects)

        val isect2 = CircleCircleIntersection(7, 2, 5, -1)
        objects[7] = isect2
        isect2.recompute(objects)

        // At least one should be defined (circles overlap near origin)
        assertTrue(isect1.isDefined || isect2.isDefined)
    }

    // --- Arc-shaped rays and segments must be range-checked (not treated as full lines) ---

    // A = (0.5, 0.3) and B = (0.5, -0.3) lie on an arc geodesic. The geodesic through
    // C = (0.2, 0.5) and D = (0.7, 0.5) crosses it near (0.57, 0.45): beyond A, outside AB.
    private fun arcScene(makeAB: (Int, Int, Int) -> GeometricObject): LinkedHashMap<Int, GeometricObject> {
        val objects = linkedMapOf<Int, GeometricObject>()
        objects[0] = FreePoint(0, 0.5, 0.3)
        objects[1] = FreePoint(1, 0.5, -0.3)
        objects[2] = FreePoint(2, 0.2, 0.5)
        objects[3] = FreePoint(3, 0.7, 0.5)
        objects[4] = makeAB(4, 0, 1).also { it.recompute(objects) }
        return objects
    }

    private fun crossesCD(
        makeAB: (Int, Int, Int) -> GeometricObject,
        makeCD: (Int, Int, Int) -> GeometricObject = { id, a, b -> Line(id, a, b) }
    ): GeodesicGeodesicIntersection {
        val objects = arcScene(makeAB)
        objects[5] = makeCD(5, 2, 3).also { it.recompute(objects) }
        assertFalse((objects[4] as GeodesicLike).isDiameter)
        assertFalse((objects[5] as GeodesicLike).isDiameter)
        return GeodesicGeodesicIntersection(6, 4, 5).also { objects[6] = it; it.recompute(objects) }
    }

    @Test
    fun `arc segment that stops short of a line does not intersect it`() {
        val full = crossesCD({ id, a, b -> Line(id, a, b) })
        assertTrue(full.isDefined)
        assertTrue(full.y > 0.3)

        assertFalse(crossesCD({ id, a, b -> Segment(id, a, b) }).isDefined)
        assertFalse(crossesCD({ id, a, b -> Segment(id, b, a) }).isDefined)
    }

    @Test
    fun `arc segment that spans the crossing intersects`() {
        val full = crossesCD({ id, a, b -> Line(id, a, b) })
        val seg = crossesCD({ id, a, b -> Line(id, a, b) }, { id, a, b -> Segment(id, a, b) })
        assertTrue(seg.isDefined)
        assertEquals(full.x, seg.x, EPS)
        assertEquals(full.y, seg.y, EPS)
    }

    @Test
    fun `arc ray intersects only on its own side of the endpoint`() {
        val full = crossesCD({ id, a, b -> Line(id, a, b) })

        // From B through A: the crossing is ahead.
        val towards = crossesCD({ id, a, b -> Ray(id, b, a) })
        assertTrue(towards.isDefined)
        assertEquals(full.x, towards.x, EPS)
        assertEquals(full.y, towards.y, EPS)

        // From A through B: the crossing is behind the endpoint.
        assertFalse(crossesCD({ id, a, b -> Ray(id, a, b) }).isDefined)
    }

    @Test
    fun `arc segment and ray that stop short of a circle do not intersect it`() {
        fun hits(makeAB: (Int, Int, Int) -> GeometricObject): List<Boolean> {
            val objects = arcScene(makeAB)
            objects[5] = FreePoint(5, 0.57, 0.45)
            objects[6] = FreePoint(6, 0.57, 0.5)
            objects[7] = Circle(7, 5, 6).also { it.recompute(objects) }
            return listOf(1, -1).map { sign ->
                GeodesicCircleIntersection(8, 4, 7, sign).also { it.recompute(objects) }.isDefined
            }
        }
        assertEquals(listOf(true, true), hits { id, a, b -> Line(id, a, b) })
        assertEquals(listOf(true, true), hits { id, a, b -> Ray(id, b, a) })
        assertEquals(listOf(false, false), hits { id, a, b -> Segment(id, a, b) })
        assertEquals(listOf(false, false), hits { id, a, b -> Ray(id, a, b) })
    }
}
