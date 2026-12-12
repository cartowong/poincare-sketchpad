package poincaresketchpad.ui

import poincaresketchpad.geometry.*
import poincaresketchpad.model.ConstructionApplicator
import poincaresketchpad.model.GeometricObjectManager
import poincaresketchpad.model.UndoManager
import javafx.scene.Cursor
import javafx.scene.Group
import javafx.scene.control.Label
import javafx.scene.input.KeyCode
import javafx.scene.input.KeyEvent
import javafx.scene.input.MouseButton
import javafx.scene.input.MouseEvent
import javafx.scene.layout.Pane
import javafx.scene.paint.Color
import javafx.scene.shape.Circle as FxCircle
import javafx.scene.shape.Rectangle
import kotlin.math.*

class DiskCanvasPane(
    val manager: GeometricObjectManager,
    val undoManager: UndoManager
) : Pane() {

    companion object {
        const val MARGIN = 20.0
    }

    // Display transform
    var displayScale: Double = 1.0; private set
    var diskCenterX: Double = 0.0; private set
    var diskCenterY: Double = 0.0; private set
    val diskRadius: Double get() = displayScale

    fun getDiskScreenDiameter(): Double = displayScale * 2.0

    // View: the Mobius translation T(z) = (z - a) / (1 - conj(a) z); it never touches model coordinates
    var viewportA: Pair<Double, Double> = Pair(0.0, 0.0)
        private set

    /** True when the view changed since the last Save, Open or New. Not part of undo/redo. */
    var viewChanged: Boolean = false
        private set

    // Scene graph nodes
    private val diskCircle = FxCircle().apply {
        fill = Color.WHITE
        stroke = null
    }
    private val gridGroup = Group().apply { isMouseTransparent = true }
    val objectGroup = Group().apply { isMouseTransparent = true }
    val previewGroup = Group().apply { isMouseTransparent = true }
    val constructionPreviewGroup = Group().apply { isMouseTransparent = true }
    val exportOverlayGroup = Group().apply { isMouseTransparent = true }

    // Overlay labels
    private val hintLabel = Label().apply {
        style = "-fx-background-color: rgba(0,0,0,0.7); -fx-text-fill: white; -fx-padding: 8; -fx-font-size: 13px;"
        isVisible = false
        isMouseTransparent = true
    }

    private val recordingBanner = Label("Recording Construction").apply {
        style = "-fx-background-color: #FF5722; -fx-text-fill: white; -fx-padding: 8; -fx-font-weight: bold; -fx-font-size: 13px;"
        isVisible = false
        isMouseTransparent = true
    }

    // Tools and selection
    private var currentTool: Tool? = null
    var selectedIds: MutableSet<Int> = mutableSetOf()
    var hoveredId: Int? = null
    var gridVisible = true
    var suppressHover = false
    var onEscapeFallthrough: (() -> Unit)? = null
    var onRightClick: ((Double, Double) -> Unit)? = null

    // Hit tester
    val hitTester = HitTester(manager)

    // Apply mode state
    private var applyMode: ApplyModeState? = null

    private class ApplyModeState(
        val expectedTypes: List<String>,
        var currentIndex: Int = 0,
        val collectedIds: MutableList<Int> = mutableListOf(),
        val onComplete: (List<Int>) -> Unit,
        val onCancel: () -> Unit,
        val previewProvider: ((List<Int>, Int) -> List<GeometricObject>)? = null
    )

    private var previewObjects: List<GeometricObject> = emptyList()

    // Recenter mode state
    var isInRecenterMode = false
    // The press that ends recenter mode owns its drag and release too; otherwise they reach the tool
    private var swallowGesture = false
        private set
    /** Called after apply mode starts or ends. */
    var onModeChanged: (() -> Unit)? = null

    init {
        styleClass.add("canvas-pane")
        clip = Rectangle().also { clipRect ->
            clipRect.widthProperty().bind(widthProperty())
            clipRect.heightProperty().bind(heightProperty())
        }

        // Disk circle is the background
        children.add(diskCircle)
        // Grid behind objects, inside the disk clipping
        children.add(gridGroup)
        // Object group clipped to disk
        children.add(objectGroup)
        children.add(previewGroup)
        children.add(constructionPreviewGroup)
        children.add(exportOverlayGroup)

        // Overlay labels (outside clip)
        hintLabel.layoutXProperty().bind(widthProperty().divide(2).subtract(hintLabel.widthProperty().divide(2)))
        hintLabel.layoutYProperty().bind(heightProperty().subtract(40))
        children.add(hintLabel)

        recordingBanner.layoutXProperty().bind(widthProperty().divide(2).subtract(recordingBanner.widthProperty().divide(2)))
        recordingBanner.layoutY = 8.0
        children.add(recordingBanner)

        // Recalculate display transform on resize
        widthProperty().addListener { _, _, _ -> updateDisplayTransform() }
        heightProperty().addListener { _, _, _ -> updateDisplayTransform() }

        setupInputHandlers()
    }

    // --- Coordinate conversion ---

    fun screenToModelX(sx: Double): Double = (sx - diskCenterX) / displayScale
    fun screenToModelY(sy: Double): Double = -(sy - diskCenterY) / displayScale

    fun modelToScreen(mx: Double, my: Double): Pair<Double, Double> {
        val (vx, vy) = applyViewport(mx, my)
        return Pair(diskCenterX + vx * displayScale, diskCenterY - vy * displayScale)
    }

    fun screenToModel(sx: Double, sy: Double): Pair<Double, Double> {
        val vx = (sx - diskCenterX) / displayScale
        val vy = -(sy - diskCenterY) / displayScale
        return inverseViewport(vx, vy)
    }

    fun isInsideDisk(screenX: Double, screenY: Double): Boolean {
        val dx = screenX - diskCenterX
        val dy = screenY - diskCenterY
        return dx * dx + dy * dy < displayScale * displayScale
    }

    // --- View ---

    fun applyViewport(mx: Double, my: Double): Pair<Double, Double> =
        HyperbolicUtils.mobiusTransform(mx, my, viewportA.first, viewportA.second)

    fun inverseViewport(vx: Double, vy: Double): Pair<Double, Double> =
        HyperbolicUtils.mobiusInverse(vx, vy, viewportA.first, viewportA.second)

    private fun setViewportA(a: Pair<Double, Double>) {
        if (a != viewportA) viewChanged = true
        viewportA = a
        updateHitTesterParams()
        hitTester.rebuildIntersectionCache()
        renderAll()
    }

    fun resetViewport() = setViewportA(Pair(0.0, 0.0))

    /** Sets the view from a file (or the default view for New); the view then counts as saved. */
    fun loadViewport(a: Pair<Double, Double>) {
        setViewportA(a)
        viewChanged = false
    }

    fun markViewSaved() {
        viewChanged = false
    }

    // --- Recenter mode ---

    fun enterRecenterMode() {
        if (isInRecenterMode || applyMode != null) return
        // Same cleanup as Esc, so that no half-built object survives the view change
        currentTool?.onEscapePressed(previewGroup)
        isInRecenterMode = true
        hoveredId = null
        cursor = Cursor.CROSSHAIR
        updateHintLabel()
        requestFocus()
        renderAll()
    }

    private fun exitRecenterMode() {
        isInRecenterMode = false
        cursor = Cursor.DEFAULT
        updateHintLabel()
    }

    // --- Tool management ---

    fun setTool(tool: Tool?) {
        currentTool?.deactivate(previewGroup)
        currentTool = tool
        currentTool?.activate()
    }

    fun setRecordingMode(recording: Boolean) {
        recordingBanner.isVisible = recording
        if (recording) {
            styleClass.add("recording-border")
        } else {
            styleClass.remove("recording-border")
        }
    }

    // --- Apply mode ---

    fun startApplyMode(
        expectedTypes: List<String>,
        onComplete: (List<Int>) -> Unit,
        onCancel: () -> Unit,
        previewProvider: ((collectedIds: List<Int>, hoveredId: Int) -> List<GeometricObject>)? = null
    ) {
        if (isInRecenterMode) exitRecenterMode()
        applyMode = ApplyModeState(expectedTypes, 0, mutableListOf(), onComplete, onCancel, previewProvider)
        updateHintLabel()
        requestFocus()
        onModeChanged?.invoke()
    }

    val isInApplyMode: Boolean get() = applyMode != null

    private fun cancelApplyMode() {
        val mode = applyMode ?: return
        mode.onCancel()
        applyMode = null
        hintLabel.isVisible = false
        clearPreviewObjects()
        onModeChanged?.invoke()
    }

    private fun clearPreviewObjects() {
        previewObjects = emptyList()
        constructionPreviewGroup.children.clear()
    }

    private fun updateHintLabel() {
        val mode = applyMode
        if (mode != null) {
            val idx = mode.currentIndex + 1
            val type = mode.expectedTypes[mode.currentIndex]
            hintLabel.text = "Input $idx: select a $type"
            hintLabel.isVisible = true
            return
        }
        hintLabel.text = "Recenter: click the point to move to the center (Esc to cancel)"
        hintLabel.isVisible = isInRecenterMode
    }

    // --- Display transform ---

    private fun updateDisplayTransform() {
        val w = width
        val h = height
        if (w <= 0 || h <= 0) return
        displayScale = min(w, h) / 2.0 - MARGIN
        diskCenterX = w / 2.0
        diskCenterY = h / 2.0

        // Update disk circle
        diskCircle.centerX = diskCenterX
        diskCircle.centerY = diskCenterY
        diskCircle.radius = displayScale

        // Update object group clip to disk
        objectGroup.clip = FxCircle(diskCenterX, diskCenterY, displayScale)

        updateHitTesterParams()
        renderAll()
    }

    private fun updateHitTesterParams() {
        hitTester.diskCenterX = diskCenterX
        hitTester.diskCenterY = diskCenterY
        hitTester.displayScale = displayScale
        hitTester.viewportA = viewportA
    }

    // --- Input handlers ---

    private fun setupInputHandlers() {
        isFocusTraversable = true

        setOnKeyPressed { e -> onKeyPressed(e) }

        setOnMousePressed { e -> onMousePressed(e) }
        setOnMouseDragged { e -> onMouseDragged(e) }
        setOnMouseReleased { e -> onMouseReleased(e) }
        setOnMouseMoved { e -> onMouseMoved(e) }
    }

    private fun onKeyPressed(e: KeyEvent) {
        if (e.code == KeyCode.ESCAPE) handleEscape()
    }

    private fun handleEscape() {
        // Priority order per SPEC.md Section 13
        when {
            isInRecenterMode -> exitRecenterMode()
            applyMode != null -> cancelApplyMode()
            currentTool?.onEscapePressed(previewGroup) == true -> { /* tool handled it */ }
            else -> onEscapeFallthrough?.invoke()
        }
    }

    private fun onMousePressed(e: MouseEvent) {
        requestFocus()
        if (e.button == MouseButton.SECONDARY) {
            if (!isInRecenterMode) onRightClick?.invoke(e.screenX, e.screenY)
            return
        }
        if (e.button != MouseButton.PRIMARY) return

        if (isInRecenterMode) {
            swallowGesture = true
            if (isInsideDisk(e.x, e.y)) {
                // Near the rim the inverse map can round to |a| >= 1, which a saved file may not hold
                val (ax, ay) = screenToModel(e.x, e.y)
                val a = HyperbolicUtils.clampToDisk(ax, ay)
                exitRecenterMode()
                setViewportA(a)
            }
            return
        }

        // Apply mode intercepts clicks
        val mode = applyMode
        if (mode != null) {
            handleApplyModeClick(e)
            return
        }

        val (worldX, worldY) = screenToModel(e.x, e.y)
        currentTool?.onMousePressed(e, worldX, worldY)
    }

    private fun handleApplyModeClick(e: MouseEvent) {
        val mode = applyMode ?: return
        val expectedType = mode.expectedTypes[mode.currentIndex]

        val hit = hitTester.hitTest(e.x, e.y)
        val hitId = when (hit) {
            is HitResult.ConstructedPoint -> hit.id
            is HitResult.OnAngle -> hit.id
            is HitResult.OnGeodesic -> hit.id
            is HitResult.OnCircle -> hit.id
            is HitResult.OnRegion -> hit.id
            else -> null
        }
        if (hitId == null) return

        val obj = manager.getObject(hitId) ?: return
        if (!ConstructionApplicator.matchesExpectedType(obj, expectedType)) return

        mode.collectedIds.add(hitId)
        mode.currentIndex++

        if (mode.currentIndex >= mode.expectedTypes.size) {
            val collected = mode.collectedIds.toList()
            applyMode = null
            hintLabel.isVisible = false
            clearPreviewObjects()
            onModeChanged?.invoke()
            mode.onComplete(collected)
        } else {
            updateHintLabel()
        }
    }

    private fun onMouseDragged(e: MouseEvent) {
        if (isInRecenterMode || swallowGesture) return

        if (e.isPrimaryButtonDown) {
            if (applyMode != null) return
            val (worldX, worldY) = screenToModel(e.x, e.y)
            currentTool?.onMouseDragged(e, worldX, worldY)
            updateHover(e.x, e.y)
        }
    }

    private fun onMouseReleased(e: MouseEvent) {
        if (swallowGesture) {
            swallowGesture = false
            return
        }
        if (isInRecenterMode) return
        if (applyMode != null) return
        val (worldX, worldY) = screenToModel(e.x, e.y)
        currentTool?.onMouseReleased(e, worldX, worldY)
    }

    private fun onMouseMoved(e: MouseEvent) {
        if (isInRecenterMode) return

        val (worldX, worldY) = screenToModel(e.x, e.y)
        if (applyMode == null) {
            currentTool?.onMouseMoved(e, worldX, worldY)
        }
        updateHover(e.x, e.y)
    }

    private fun updateHover(screenX: Double, screenY: Double) {
        if (suppressHover) {
            if (hoveredId != null) {
                hoveredId = null
                renderAll()
            }
            return
        }

        val mode = applyMode
        if (mode != null) {
            // Type-filtered hover: only highlight objects matching the current expected type
            val expectedType = mode.expectedTypes[mode.currentIndex]
            val hit = hitTester.hitTest(screenX, screenY)
            val hitId = when (hit) {
                is HitResult.ConstructedPoint -> hit.id
                is HitResult.OnAngle -> hit.id
                is HitResult.OnGeodesic -> hit.id
                is HitResult.OnCircle -> hit.id
                is HitResult.OnRegion -> hit.id
                else -> null
            }
            val newHoveredId = if (hitId != null) {
                val obj = manager.getObject(hitId)
                if (obj != null && ConstructionApplicator.matchesExpectedType(obj, expectedType)) hitId else null
            } else null

            if (newHoveredId != hoveredId) {
                hoveredId = newHoveredId
                updatePreviewObjects(mode, newHoveredId)
                renderAll()
            }
            return
        }

        val newHoveredId = when (val hit = hitTester.hitTest(screenX, screenY)) {
            is HitResult.ConstructedPoint -> hit.id
            is HitResult.OnAngle -> hit.id
            is HitResult.OnGeodesic -> hit.id
            is HitResult.OnCircle -> hit.id
            is HitResult.OnRegion -> hit.id
            else -> null
        }
        if (newHoveredId != hoveredId) {
            hoveredId = newHoveredId
            renderAll()
        }
    }

    private fun updatePreviewObjects(mode: ApplyModeState, newHoveredId: Int?) {
        val provider = mode.previewProvider
        val isLastInput = mode.currentIndex == mode.expectedTypes.size - 1
        if (provider != null && isLastInput && newHoveredId != null) {
            previewObjects = provider(mode.collectedIds.toList(), newHoveredId)
        } else {
            previewObjects = emptyList()
        }
    }

    // --- Rendering ---

    fun renderAll() {
        gridGroup.children.clear()
        if (gridVisible) {
            GeometryRenderer.renderGrid(
                gridGroup, diskCenterX, diskCenterY, displayScale, viewportA
            )
        }

        GeometryRenderer.renderAll(
            manager, objectGroup, diskCenterX, diskCenterY, displayScale,
            viewportA, selectedIds, hoveredId
        )

        constructionPreviewGroup.children.clear()
        if (previewObjects.isNotEmpty()) {
            GeometryRenderer.renderPreviewObjects(
                previewObjects, constructionPreviewGroup,
                diskCenterX, diskCenterY, displayScale,
                viewportA
            )
        }
    }

    /**
     * Create a ViewportParams for use by tools calling static renderer methods.
     */
    fun viewportParams(): GeometryRenderer.ViewportParams {
        return GeometryRenderer.ViewportParams(
            diskCenterX, diskCenterY, displayScale, viewportA
        )
    }
}
