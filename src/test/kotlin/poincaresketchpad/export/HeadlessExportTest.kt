package poincaresketchpad.export

import javafx.application.Platform
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotEquals
import org.junit.jupiter.api.BeforeAll
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import poincaresketchpad.geometry.FreePoint
import poincaresketchpad.model.GeometricObjectManager
import poincaresketchpad.persistence.DiagramSerializer
import java.io.File
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

class HeadlessExportTest {

    companion object {
        @JvmStatic
        @BeforeAll
        fun startToolkit() {
            val latch = CountDownLatch(1)
            try {
                Platform.startup { latch.countDown() }
            } catch (e: IllegalStateException) {
                latch.countDown()
            }
            Platform.setImplicitExit(false)
            check(latch.await(30, TimeUnit.SECONDS)) { "JavaFX toolkit did not start" }
        }
    }

    @TempDir
    lateinit var tempDir: File

    private fun onFx(block: () -> Unit) {
        val latch = CountDownLatch(1)
        var error: Throwable? = null
        Platform.runLater {
            try { block() } catch (t: Throwable) { error = t } finally { latch.countDown() }
        }
        check(latch.await(60, TimeUnit.SECONDS)) { "FX task timed out" }
        error?.let { throw it }
    }

    private fun diagramFile(name: String, view: Pair<Double, Double>): File {
        val manager = GeometricObjectManager()
        manager.addObject { FreePoint(it, 0.4, -0.3) }
        return File(tempDir, "$name.json").also { it.writeText(DiagramSerializer.serialize(manager, view)) }
    }

    /** SVG circle elements (the exported point is the last one) as their cx/cy attribute text. */
    private fun pointCentre(svg: File): String =
        Regex("""<circle cx="([^"]+)" cy="([^"]+)" r="[^"]+" fill="#000000"""").findAll(svg.readText()).last()
            .destructured.let { (x, y) -> "$x,$y" }

    @Test
    fun `headless export draws the file's saved view`() {
        val recentered = diagramFile("recentered", Pair(0.4, -0.3))
        val plain = diagramFile("plain", Pair(0.0, 0.0))
        val out = File(tempDir, "out")
        onFx {
            HeadlessExportApp.exportAll(recentered, out)
            HeadlessExportApp.exportAll(plain, out)
        }

        // Canvas export is 700px with a 3% margin each side: the page is 742px wide, centre 371
        assertEquals("371.00,371.00", pointCentre(File(out, "recentered_canvas.svg")))
        assertNotEquals("371.00,371.00", pointCentre(File(out, "plain_canvas.svg")))
    }
}
