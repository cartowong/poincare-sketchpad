package poincaresketchpad.ui

import javafx.scene.Group
import javafx.scene.Node
import javafx.scene.shape.Arc
import javafx.scene.shape.Circle as FxCircle
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Test
import poincaresketchpad.geometry.*
import poincaresketchpad.model.GeometricObjectManager

/**
 * Tool previews must land exactly where the committed object is drawn, also after the view has been moved.
 */
class PreviewViewportTest {

    private val moved = GeometryRenderer.ViewportParams(300.0, 250.0, 200.0, Pair(0.35, -0.2), 0.7)

    private val manager = GeometricObjectManager()
    private val a = manager.addObject { FreePoint(it, 0.1, 0.4) } as FreePoint
    private val b = manager.addObject { FreePoint(it, -0.5, 0.1) } as FreePoint
    private val c = manager.addObject { FreePoint(it, 0.3, -0.45) } as FreePoint

    private fun rendered(): List<Node> {
        val group = Group()
        GeometryRenderer.renderAll(
            manager, group, moved.diskCenterX, moved.diskCenterY, moved.displayScale,
            moved.viewportA, moved.viewportTheta
        )
        return group.children.toList()
    }

    private fun assertSameArc(expected: Arc, actual: Arc) {
        assertEquals(expected.centerX, actual.centerX, 1e-9)
        assertEquals(expected.centerY, actual.centerY, 1e-9)
        assertEquals(expected.radiusX, actual.radiusX, 1e-9)
        assertEquals(expected.startAngle, actual.startAngle, 1e-9)
        assertEquals(expected.length, actual.length, 1e-9)
    }

    @Test
    fun `point preview matches the committed point`() {
        val expected = rendered().first() as FxCircle
        val actual = GeometryRenderer.createPreviewPoint(a.x, a.y, moved)
        assertEquals(expected.centerX, actual.centerX, 1e-9)
        assertEquals(expected.centerY, actual.centerY, 1e-9)
    }

    @Test
    fun `geodesic previews match the committed objects`() {
        for (type in GeodesicType.entries) {
            val obj = manager.addObject { id ->
                when (type) {
                    GeodesicType.LINE -> Line(id, a.id, b.id)
                    GeodesicType.RAY -> Ray(id, a.id, b.id)
                    GeodesicType.SEGMENT -> Segment(id, a.id, b.id)
                }
            }
            val expected = rendered().filterIsInstance<Arc>().single()
            val actual = GeometryRenderer.createPreviewGeodesicArc(a.x, a.y, b.x, b.y, type, moved).single() as Arc
            assertSameArc(expected, actual)
            manager.removeWithDescendants(obj.id)
        }
    }

    @Test
    fun `circle preview matches the committed circle`() {
        manager.addObject { Circle(it, a.id, b.id) }
        val expected = rendered().first() as FxCircle
        val actual = GeometryRenderer.createPreviewCircle(a.x, a.y, b.x, b.y, moved)
        assertNotNull(actual)
        assertEquals(expected.centerX, actual!!.centerX, 1e-9)
        assertEquals(expected.centerY, actual.centerY, 1e-9)
        assertEquals(expected.radius, actual.radius, 1e-9)
    }

    @Test
    fun `angle preview matches the committed angle`() {
        manager.addObject { Angle(it, a.id, b.id, c.id) }
        val expected = rendered().filterIsInstance<Arc>().single()
        assertSameArc(expected, GeometryRenderer.createPreviewAngle(a.x, a.y, b.x, b.y, c.x, c.y, moved))
    }
}
