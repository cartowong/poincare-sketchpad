package poincaresketchpad.ui

import javafx.application.Platform
import javafx.event.Event
import javafx.scene.input.MouseButton
import javafx.scene.input.MouseEvent
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.BeforeAll
import org.junit.jupiter.api.Test
import poincaresketchpad.geometry.FreePoint
import poincaresketchpad.model.GeometricObjectManager
import poincaresketchpad.model.UndoManager
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicReference

class RecenterTest {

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

        /** Runs [block] on the FX thread and rethrows whatever it throws. */
        fun onFx(block: () -> Unit) {
            val latch = CountDownLatch(1)
            val error = AtomicReference<Throwable?>()
            Platform.runLater {
                try { block() } catch (t: Throwable) { error.set(t) } finally { latch.countDown() }
            }
            check(latch.await(30, TimeUnit.SECONDS)) { "FX thread did not respond" }
            error.get()?.let { throw it }
        }
    }

    private fun fire(pane: DiskCanvasPane, type: javafx.event.EventType<MouseEvent>, x: Double, y: Double) {
        val down = type != MouseEvent.MOUSE_RELEASED
        Event.fireEvent(
            pane,
            MouseEvent(
                type, x, y, x, y, MouseButton.PRIMARY, 1,
                false, false, false, false, down, false, false, true, false, false, null
            )
        )
    }

    private fun click(pane: DiskCanvasPane, x: Double, y: Double) = fire(pane, MouseEvent.MOUSE_PRESSED, x, y)

    private fun newPane(manager: GeometricObjectManager): DiskCanvasPane {
        val pane = DiskCanvasPane(manager, UndoManager(manager))
        pane.resize(600.0, 500.0)
        return pane
    }

    @Test
    fun `recentering on a point draws it at the disk center`() = onFx {
        val manager = GeometricObjectManager()
        val p = manager.addObject { FreePoint(it, 0.4, -0.3) } as FreePoint
        val pane = newPane(manager)

        pane.enterRecenterMode()
        val (sx, sy) = pane.modelToScreen(p.x, p.y)
        click(pane, sx, sy)

        assertFalse(pane.isInRecenterMode)
        val (cx, cy) = pane.modelToScreen(p.x, p.y)
        assertEquals(pane.diskCenterX, cx, 1e-9)
        assertEquals(pane.diskCenterY, cy, 1e-9)
        val (mx, my) = pane.screenToModel(sx + 40.0, sy - 25.0)
        val (bx, by) = pane.modelToScreen(mx, my)
        assertEquals(sx + 40.0, bx, 1e-9)
        assertEquals(sy - 25.0, by, 1e-9)
        // The model itself is untouched.
        assertEquals(0.4, p.x, 0.0)
        assertEquals(-0.3, p.y, 0.0)
    }

    @Test
    fun `a second recenter replaces the first instead of composing with it`() = onFx {
        val manager = GeometricObjectManager()
        val pane = newPane(manager)
        val target = Pair(-0.2, 0.5)

        pane.enterRecenterMode()
        val (s1x, s1y) = pane.modelToScreen(0.3, 0.3)
        click(pane, s1x, s1y)
        pane.enterRecenterMode()
        val (s2x, s2y) = pane.modelToScreen(target.first, target.second)
        click(pane, s2x, s2y)

        assertEquals(target.first, pane.viewportA.first, 1e-9)
        assertEquals(target.second, pane.viewportA.second, 1e-9)
    }

    @Test
    fun `a click outside the disk is ignored`() = onFx {
        val pane = newPane(GeometricObjectManager())
        pane.enterRecenterMode()
        click(pane, pane.diskCenterX + pane.diskRadius + 5.0, pane.diskCenterY)
        assertTrue(pane.isInRecenterMode)
        assertEquals(Pair(0.0, 0.0), pane.viewportA)
    }

    @Test
    fun `reset view returns to the original center`() = onFx {
        val pane = newPane(GeometricObjectManager())
        pane.enterRecenterMode()
        click(pane, pane.diskCenterX + 100.0, pane.diskCenterY - 50.0)
        pane.resetViewport()
        assertEquals(Pair(0.0, 0.0), pane.viewportA)
    }

    @Test
    fun `view-changed flag is set only when the view really changes`() = onFx {
        val pane = newPane(GeometricObjectManager())
        assertFalse(pane.viewChanged)

        pane.resetViewport()
        assertFalse(pane.viewChanged, "Reset View at the default view")

        pane.resize(800.0, 600.0)
        assertFalse(pane.viewChanged, "resizing keeps the view")

        pane.enterRecenterMode()
        click(pane, pane.diskCenterX + 100.0, pane.diskCenterY - 50.0)
        assertTrue(pane.viewChanged, "Recenter")

        pane.markViewSaved()
        assertFalse(pane.viewChanged, "Save")

        pane.resetViewport()
        assertTrue(pane.viewChanged, "Reset View away from the default view")
    }

    @Test
    fun `loading a view clears the flag and applies the view`() = onFx {
        val pane = newPane(GeometricObjectManager())
        pane.enterRecenterMode()
        click(pane, pane.diskCenterX + 100.0, pane.diskCenterY)
        assertTrue(pane.viewChanged)

        pane.loadViewport(Pair(0.25, -0.5))
        assertEquals(Pair(0.25, -0.5), pane.viewportA)
        assertFalse(pane.viewChanged, "Open")

        pane.enterRecenterMode()
        click(pane, pane.diskCenterX + 10.0, pane.diskCenterY)
        pane.loadViewport(Pair(0.0, 0.0))
        assertEquals(Pair(0.0, 0.0), pane.viewportA)
        assertFalse(pane.viewChanged, "New")
    }

    @Test
    fun `hit testing finds an object in a recentered view`() = onFx {
        val manager = GeometricObjectManager()
        val p = manager.addObject { FreePoint(it, 0.5, 0.2) } as FreePoint
        val pane = newPane(manager)

        pane.enterRecenterMode()
        click(pane, pane.diskCenterX + 120.0, pane.diskCenterY - 60.0)

        val (sx, sy) = pane.modelToScreen(p.x, p.y)
        assertEquals(HitResult.ConstructedPoint(p.id), pane.hitTester.hitTest(sx, sy))
        // Where the point sits in the original view there is nothing any more.
        val (ox, oy) = Pair(pane.diskCenterX + 0.5 * pane.diskRadius, pane.diskCenterY - 0.2 * pane.diskRadius)
        assertEquals(null, pane.hitTester.hitTest(ox, oy))
    }

    @Test
    fun `dragging during the recenter click moves no selected point`() = onFx {
        val manager = GeometricObjectManager()
        val p = manager.addObject { FreePoint(it, 0.3, 0.1) } as FreePoint
        val pane = newPane(manager)
        val tool = SelectionTool(manager, pane.hitTester, pane.undoManager) {}
        pane.setTool(tool)
        tool.selectedIds.add(p.id)
        val couldUndo = pane.undoManager.canUndo()

        pane.enterRecenterMode()
        val x = pane.diskCenterX + 80.0
        val y = pane.diskCenterY + 40.0
        fire(pane, MouseEvent.MOUSE_PRESSED, x, y)
        fire(pane, MouseEvent.MOUSE_DRAGGED, x + 15.0, y + 10.0)
        fire(pane, MouseEvent.MOUSE_RELEASED, x + 15.0, y + 10.0)

        assertEquals(0.3, p.x, 0.0)
        assertEquals(0.1, p.y, 0.0)
        assertEquals(couldUndo, pane.undoManager.canUndo())
    }
}
