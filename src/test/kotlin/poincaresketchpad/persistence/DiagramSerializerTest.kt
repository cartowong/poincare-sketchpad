package poincaresketchpad.persistence

import org.junit.jupiter.api.Test
import org.junit.jupiter.api.Assertions.*
import poincaresketchpad.geometry.*
import poincaresketchpad.model.GeometricObjectManager

class DiagramSerializerTest {

    @Test
    fun `serialize and deserialize round-trips`() {
        val manager = GeometricObjectManager()
        manager.addObject { id -> FreePoint(id, 0.1, 0.2) }
        manager.addObject { id -> FreePoint(id, 0.3, 0.4) }
        manager.addObject { id -> Line(id, 0, 1) }

        val json = DiagramSerializer.serialize(manager)

        val manager2 = GeometricObjectManager()
        DiagramSerializer.deserialize(json, manager2)

        assertEquals(3, manager2.objectCount())
        val p1 = manager2.getObject(0) as FreePoint
        assertEquals(0.1, p1.x, 1e-10)
        assertEquals(0.2, p1.y, 1e-10)
    }

    @Test
    fun `serialized JSON includes model field`() {
        val manager = GeometricObjectManager()
        manager.addObject { id -> FreePoint(id, 0.0, 0.0) }
        val json = DiagramSerializer.serialize(manager)
        assertTrue(json.contains("\"model\""))
        assertTrue(json.contains("\"poincare\""))
    }

    @Test
    fun `deserialize rejects wrong app name`() {
        val json = """{"appName":"WrongApp","version":"2.0.0","model":"poincare","objects":[],"metadata":{},"viewport":{"centerX":0.0,"centerY":0.0}}"""
        val manager = GeometricObjectManager()
        assertThrows(IncompatibleAppNameException::class.java) {
            DiagramSerializer.deserialize(json, manager)
        }
    }

    @Test
    fun `deserialize rejects other major versions`() {
        for (version in listOf("1.0.0", "1.10.0", "3.0.0")) {
            assertThrows(IncompatibleVersionException::class.java, { DiagramSerializer.deserialize(diagramJson(version), GeometricObjectManager()) }, version)
        }
    }

    @Test
    fun `deserialize accepts any minor version of the same major`() {
        for (version in listOf("2.0.0", "2.1.0", "2.17.3")) {
            DiagramSerializer.deserialize(diagramJson(version), GeometricObjectManager())
        }
    }

    private fun diagramJson(version: String, viewport: String? = """"viewport":{"centerX":0.0,"centerY":0.0}""") =
        """{"appName":"PoincareSketchpad","version":"$version","model":"poincare","objects":[],"metadata":{}${viewport?.let { ",$it" } ?: ""}}"""

    @Test
    fun `saved view round-trips unchanged`() {
        val manager = GeometricObjectManager()
        manager.addObject { id -> FreePoint(id, 0.1, 0.2) }
        val json = DiagramSerializer.serialize(manager, Pair(0.3, -0.45))

        val view = DiagramSerializer.deserialize(json, GeometricObjectManager())
        assertEquals(Pair(0.3, -0.45), view)
        assertTrue(json.contains("\"viewport\""))
    }

    @Test
    fun `default view is written for the origin`() {
        val json = DiagramSerializer.serialize(GeometricObjectManager())
        assertEquals(Pair(0.0, 0.0), DiagramSerializer.deserialize(json, GeometricObjectManager()))
        assertTrue(json.contains("\"viewport\""))
    }

    @Test
    fun `deserialize rejects a diagram without a view and leaves the manager untouched`() {
        val manager = GeometricObjectManager()
        assertThrows(InvalidViewportException::class.java) {
            DiagramSerializer.deserialize(diagramJson("2.0.0", viewport = null), manager)
        }
        assertEquals(0, manager.objectCount())
    }

    @Test
    fun `deserialize rejects a view on or outside the boundary`() {
        for ((x, y) in listOf(1.0 to 0.0, 0.0 to -1.0, 0.8 to 0.6, 2.0 to 2.0)) {
            val json = diagramJson("2.0.0", """"viewport":{"centerX":$x,"centerY":$y}""")
            assertThrows(InvalidViewportException::class.java, { DiagramSerializer.deserialize(json, GeometricObjectManager()) }, "($x, $y)")
        }
    }

    @Test
    fun `deserialize rejects wrong model`() {
        val json = """{"appName":"PoincareSketchpad","version":"2.0.0","model":"euclidean","objects":[],"metadata":{},"viewport":{"centerX":0.0,"centerY":0.0}}"""
        val manager = GeometricObjectManager()
        assertThrows(IncompatibleModelException::class.java) {
            DiagramSerializer.deserialize(json, manager)
        }
    }

    @Test
    fun `metadata is preserved through serialization`() {
        val manager = GeometricObjectManager()
        val p = manager.addObject { id -> FreePoint(id, 0.1, 0.2) }
        val meta = manager.getMetadata(p.id)!!
        meta.label = "A"
        meta.labelVisible = true
        meta.visible = true
        meta.inMeasurementTable = true

        val json = DiagramSerializer.serialize(manager)
        val manager2 = GeometricObjectManager()
        DiagramSerializer.deserialize(json, manager2)

        val meta2 = manager2.getMetadata(0)!!
        assertEquals("A", meta2.label)
        assertTrue(meta2.labelVisible)
        assertTrue(meta2.inMeasurementTable)
    }

    @Test
    fun `style fields round-trip through serialization`() {
        val manager = GeometricObjectManager()
        val p = manager.addObject { id -> FreePoint(id, 0.1, 0.2) }
        val meta = manager.getMetadata(p.id)!!
        meta.color = "red"
        meta.size = "large"

        val line = manager.addObject { id -> Line(id, 0, 0) } // degenerate but fine for serialization
        val lineMeta = manager.getMetadata(line.id)!!
        lineMeta.color = "purple"
        lineMeta.strokeStyle = "dashed"
        lineMeta.strokeThickness = "thick"

        val json = DiagramSerializer.serialize(manager)
        val manager2 = GeometricObjectManager()
        DiagramSerializer.deserialize(json, manager2)

        val meta2 = manager2.getMetadata(p.id)!!
        assertEquals("red", meta2.color)
        assertEquals("large", meta2.size)

        val lineMeta2 = manager2.getMetadata(line.id)!!
        assertEquals("purple", lineMeta2.color)
        assertEquals("dashed", lineMeta2.strokeStyle)
        assertEquals("thick", lineMeta2.strokeThickness)
    }

    @Test
    fun `backward compat - old files without style fields get correct defaults`() {
        // Simulate an old file with no style fields
        val json = """{
            "appName": "PoincareSketchpad",
            "version": "2.0.0",
            "model": "poincare",
            "viewport": {"centerX": 0.0, "centerY": 0.0},
            "objects": [
                {"id": 0, "type": "FreePoint", "parentIds": [], "x": 0.1, "y": 0.2},
                {"id": 1, "type": "FreePoint", "parentIds": [], "x": 0.3, "y": 0.4},
                {"id": 2, "type": "Line", "parentIds": [0, 1]},
                {"id": 3, "type": "Angle", "parentIds": [0, 1, 0]},
                {"id": 4, "type": "Region", "pointIds": [0, 1, 0]}
            ],
            "metadata": {
                "0": {"visible": true},
                "1": {"visible": true},
                "2": {"visible": true},
                "3": {"visible": true},
                "4": {"visible": true}
            }
        }"""

        val manager = GeometricObjectManager()
        DiagramSerializer.deserialize(json, manager)

        // Point gets black
        assertEquals("black", manager.getMetadata(0)!!.color)
        // Line gets black
        assertEquals("black", manager.getMetadata(2)!!.color)
        // Angle gets green
        assertEquals("green", manager.getMetadata(3)!!.color)
        // Region gets yellow
        assertEquals("yellow", manager.getMetadata(4)!!.color)
        // All get default size/stroke
        assertEquals("medium", manager.getMetadata(0)!!.size)
        assertEquals("solid", manager.getMetadata(2)!!.strokeStyle)
        assertEquals("normal", manager.getMetadata(2)!!.strokeThickness)
    }
}
