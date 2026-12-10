package poincaresketchpad.ui

import poincaresketchpad.geometry.*
import poincaresketchpad.model.GeometricObjectManager
import poincaresketchpad.model.ManagerState
import poincaresketchpad.model.UndoManager
import javafx.scene.Group
import javafx.scene.input.MouseEvent

enum class GeodesicSubMode { LINE, RAY, SEGMENT }

class GeodesicTool(
    private val manager: GeometricObjectManager,
    private val hitTester: HitTester,
    private val undoManager: UndoManager,
    private val previewGroup: Group,
    private val canvasPane: DiskCanvasPane,
    private val requestRender: () -> Unit
) : Tool {

    var subMode: GeodesicSubMode = GeodesicSubMode.SEGMENT

    // First point state
    private var firstPointId: Int? = null
    private var firstX: Double = 0.0
    private var firstY: Double = 0.0
    private var preConstructionSnapshot: ManagerState? = null

    override fun activate() {
        reset()
    }

    override fun deactivate(previewGroup: Group) {
        if (preConstructionSnapshot != null) {
            manager.restore(preConstructionSnapshot!!)
            preConstructionSnapshot = null
            hitTester.rebuildIntersectionCache()
        }
        reset()
        previewGroup.children.clear()
    }

    override fun onMouseDragged(e: MouseEvent, worldX: Double, worldY: Double) = onMouseMoved(e, worldX, worldY)

    override fun onMouseMoved(e: MouseEvent, worldX: Double, worldY: Double) {
        previewGroup.children.clear()

        // Show ghost at intersection preview
        val hit = hitTester.hitTest(e.x, e.y)
        if (hit is HitResult.IntersectionPreview) {
            previewGroup.children.add(
                GeometryRenderer.createPreviewPoint(hit.candidate.x, hit.candidate.y, canvasPane.viewportParams())
            )
        }

        if (firstPointId != null) {
            val targetX = when (hit) {
                is HitResult.ConstructedPoint -> (manager.getObject(hit.id) as? PointLike)?.x ?: worldX
                is HitResult.IntersectionPreview -> hit.candidate.x
                else -> worldX
            }
            val targetY = when (hit) {
                is HitResult.ConstructedPoint -> (manager.getObject(hit.id) as? PointLike)?.y ?: worldY
                is HitResult.IntersectionPreview -> hit.candidate.y
                else -> worldY
            }

            drawPreviewGeodesic(firstX, firstY, targetX, targetY)
        }
    }

    override fun onMousePressed(e: MouseEvent, worldX: Double, worldY: Double) {
        // Ignore clicks outside the disk
        if (worldX * worldX + worldY * worldY >= 1.0) return

        val hit = hitTester.hitTest(e.x, e.y)

        if (firstPointId == null) {
            // First click: set first point
            preConstructionSnapshot = manager.snapshot()
            val pointId = ToolUtils.resolveOrCreatePoint(hit, worldX, worldY, manager, hitTester, requestRender)
            val pt = manager.getObject(pointId) as? PointLike ?: return
            firstPointId = pointId
            firstX = pt.x
            firstY = pt.y
        } else {
            // Second click: set second point and create geodesic object
            val secondPointId = ToolUtils.resolveOrCreatePoint(hit, worldX, worldY, manager, hitTester, requestRender)
            if (secondPointId == firstPointId) return // same point, ignore

            when (subMode) {
                GeodesicSubMode.LINE -> manager.addObject { id -> Line(id, firstPointId!!, secondPointId) }
                GeodesicSubMode.RAY -> manager.addObject { id -> Ray(id, firstPointId!!, secondPointId) }
                GeodesicSubMode.SEGMENT -> manager.addObject { id -> Segment(id, firstPointId!!, secondPointId) }
            }
            preConstructionSnapshot = null
            reset()
            hitTester.rebuildIntersectionCache()
            undoManager.checkpoint()
            requestRender()
        }
        previewGroup.children.clear()
    }

    override fun onEscapePressed(previewGroup: Group): Boolean {
        val hadWork = preConstructionSnapshot != null
        if (hadWork) {
            manager.restore(preConstructionSnapshot!!)
            preConstructionSnapshot = null
            hitTester.rebuildIntersectionCache()
        }
        reset()
        previewGroup.children.clear()
        requestRender()
        return hadWork
    }

    private fun drawPreviewGeodesic(x1: Double, y1: Double, x2: Double, y2: Double) {
        val vp = canvasPane.viewportParams()
        val type = when (subMode) {
            GeodesicSubMode.LINE -> GeodesicType.LINE
            GeodesicSubMode.RAY -> GeodesicType.RAY
            GeodesicSubMode.SEGMENT -> GeodesicType.SEGMENT
        }
        val arcNodes = GeometryRenderer.createPreviewGeodesicArc(x1, y1, x2, y2, type, vp)
        if (arcNodes.isEmpty()) return

        previewGroup.children.addAll(arcNodes)
        previewGroup.children.addAll(
            GeometryRenderer.createPreviewPoint(x1, y1, vp),
            GeometryRenderer.createPreviewPoint(x2, y2, vp)
        )
    }

    private fun reset() {
        firstPointId = null
    }
}
