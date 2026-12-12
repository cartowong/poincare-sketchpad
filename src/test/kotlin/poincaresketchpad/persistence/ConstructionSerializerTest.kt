package poincaresketchpad.persistence

import org.junit.jupiter.api.Test
import org.junit.jupiter.api.Assertions.*
import poincaresketchpad.APP_VERSION
import poincaresketchpad.geometry.*
import poincaresketchpad.model.GeometricObjectManager
import java.io.File

class ConstructionSerializerTest {

    @Test
    fun `saveConstruction nulls labels`() {
        val manager = GeometricObjectManager()
        val p = manager.addObject { id -> FreePoint(id, 0.1, 0.2) }
        manager.getMetadata(p.id)!!.label = "A"
        manager.getMetadata(p.id)!!.labelVisible = true
        manager.getMetadata(p.id)!!.isInput = true

        val file = File.createTempFile("test_construction", ".json")
        file.deleteOnExit()

        ConstructionSerializer.saveConstruction(manager, file)

        val loaded = ConstructionSerializer.loadFromFile(file)
        val sMeta = loaded.diagram.metadata[0]
        assertNotNull(sMeta)
        assertNull(sMeta!!.label)
        assertFalse(sMeta.labelVisible)
        assertTrue(sMeta.isInput)
    }

    @Test
    fun `loadFromFile identifies inputs`() {
        val manager = GeometricObjectManager()
        val p1 = manager.addObject { id -> FreePoint(id, 0.1, 0.2) }
        val p2 = manager.addObject { id -> FreePoint(id, 0.3, 0.4) }
        manager.getMetadata(p1.id)!!.isInput = true
        manager.getMetadata(p2.id)!!.isInput = true
        manager.addObject { id -> Line(id, 0, 1) }

        val file = File.createTempFile("test_construction", ".json")
        file.deleteOnExit()

        ConstructionSerializer.saveConstruction(manager, file)
        val loaded = ConstructionSerializer.loadFromFile(file)

        assertEquals(2, loaded.inputIds.size)
        assertEquals(listOf("Point", "Point"), loaded.inputTypes)
    }

    @Test
    fun `saveConstruction strips style fields`() {
        val manager = GeometricObjectManager()
        val p = manager.addObject { id -> FreePoint(id, 0.1, 0.2) }
        manager.getMetadata(p.id)!!.isInput = true
        manager.getMetadata(p.id)!!.color = "red"
        manager.getMetadata(p.id)!!.size = "large"

        val file = File.createTempFile("test_construction_styles", ".json")
        file.deleteOnExit()

        ConstructionSerializer.saveConstruction(manager, file)

        val loaded = ConstructionSerializer.loadFromFile(file)
        val sMeta = loaded.diagram.metadata[0]
        assertNotNull(sMeta)
        assertNull(sMeta!!.color)
        assertNull(sMeta.size)
        assertNull(sMeta.strokeStyle)
        assertNull(sMeta.strokeThickness)
    }

    @Test
    fun `loadFromFile maps geodesic input types`() {
        val manager = GeometricObjectManager()
        val p1 = manager.addObject { id -> FreePoint(id, 0.1, 0.0) }
        val p2 = manager.addObject { id -> FreePoint(id, -0.1, 0.0) }
        val line = manager.addObject { id -> Line(id, 0, 1) }
        manager.getMetadata(p1.id)!!.isInput = true
        manager.getMetadata(line.id)!!.isInput = true

        val file = File.createTempFile("test_construction", ".json")
        file.deleteOnExit()

        ConstructionSerializer.saveConstruction(manager, file)
        val loaded = ConstructionSerializer.loadFromFile(file)

        assertEquals(listOf("Point", "Line"), loaded.inputTypes)
    }

    @Test
    fun `construction files carry the version but no viewport`() {
        val manager = GeometricObjectManager()
        val p = manager.addObject { id -> FreePoint(id, 0.1, 0.2) }
        manager.getMetadata(p.id)!!.isInput = true

        val file = File.createTempFile("test_construction_viewport", ".json")
        file.deleteOnExit()
        ConstructionSerializer.saveConstruction(manager, file)

        val text = file.readText()
        assertFalse(text.contains("viewport"), text)
        assertTrue(text.contains("\"version\": \"$APP_VERSION\""), text)
        assertNull(ConstructionSerializer.loadFromFile(file).diagram.viewport)
    }

    @Test
    fun `loadFromFile rejects a 1x construction`() {
        val file = File.createTempFile("test_construction_old", ".json")
        file.deleteOnExit()
        file.writeText("""{"appName":"PoincareSketchpad","version":"1.10.0","model":"poincare","objects":[],"metadata":{}}""")
        assertThrows(IncompatibleVersionException::class.java) { ConstructionSerializer.loadFromFile(file) }
    }
}
