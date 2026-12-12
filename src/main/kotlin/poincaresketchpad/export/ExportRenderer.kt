package poincaresketchpad.export

import poincaresketchpad.geometry.*
import poincaresketchpad.model.GeometricObjectManager
import poincaresketchpad.model.ObjectMetadata
import poincaresketchpad.model.StyleUtils
import poincaresketchpad.model.getObjectAnchor
import java.io.File
import kotlin.math.PI
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.sin

enum class ExportMethod { CANVAS, CUSTOM }
enum class ExportFormat { PNG, SVG, PDF }

data class ExportSettings(
    val method: ExportMethod,
    val format: ExportFormat,
    val width: Int,
    val height: Int,
    val scale: Double,
    val transparentBackground: Boolean,
    val includeGrid: Boolean,
    /** The view point `a` (see DiskCanvasPane.viewportA): the model point drawn at the disk centre. */
    val viewportA: Pair<Double, Double> = Pair(0.0, 0.0)
)

object ExportRenderer {

    private const val FONT_SIZE = 12.0
    private const val MARGIN_FRACTION = 0.03
    private val BACKGROUND = Rgb.hex("#E8E8E8")
    private val DISK = Rgb(1.0, 1.0, 1.0, "white")
    private val GRID = Rgb(0.85, 0.85, 0.85, "#d9d9d9")
    private val LABEL = Rgb(0.0, 0.0, 0.0, "black")
    private val DASH = listOf(6.0, 4.0)

    /**
     * Writes the diagram to [file] and returns user-facing warnings about the output
     * (for example, label characters the PDF font cannot display). Empty for PNG and SVG.
     */
    fun export(settings: ExportSettings, manager: GeometricObjectManager, file: File): List<String> {
        val page = PageGeometry(settings, MARGIN_FRACTION)
        return when (settings.format) {
            ExportFormat.PNG -> {
                val canvas = PngExportCanvas(page)
                draw(canvas, page, settings, manager)
                canvas.write(file, if (settings.transparentBackground) null else BACKGROUND)
                emptyList()
            }
            ExportFormat.SVG -> {
                val canvas = SvgExportCanvas(page, settings.width, settings.height)
                draw(canvas, page, settings, manager)
                canvas.write(file)
                emptyList()
            }
            ExportFormat.PDF -> PdfExportCanvas(page).use { canvas ->
                draw(canvas, page, settings, manager)
                canvas.write(file)
                canvas.warnings
            }
        }
    }

    private fun draw(canvas: ExportCanvas, page: PageGeometry, settings: ExportSettings, manager: GeometricObjectManager) {
        if (!settings.transparentBackground) {
            canvas.fillRect(page.cropX, page.cropY, page.width, page.height, BACKGROUND)
            canvas.fillCircle(page.centerX, page.centerY, page.diskRadius, DISK)
        }
        canvas.clipToDisk {
            if (settings.includeGrid) drawGrid(canvas, page, settings.viewportA)
            drawObjects(canvas, page, manager, settings.viewportA)
        }
    }

    private fun drawGrid(canvas: ExportCanvas, page: PageGeometry, a: Pair<Double, Double>) {
        val stroke = Stroke(GRID, 0.5, svgWidth = "0.5")

        // Concentric hyperbolic circles around the model origin at 1.0 hyperbolic unit intervals
        val (cx, cy) = view(a, 0.0, 0.0)
        var n = 1
        while (true) {
            if (HyperbolicUtils.hyperbolicRadiusToEuclidean(n * 1.0) >= 1.0) break
            val (ex, ey, er) = HyperbolicUtils.euclideanCircle(cx, cy, n * 1.0) ?: break
            canvas.strokeCircle(page.x(ex), page.y(ey), er * page.diskRadius, stroke)
            n++
        }

        // 6 geodesics through the model origin at 30-degree intervals
        for (i in 0 until 6) {
            // Interior points: T keeps boundary points on the rim, where a geodesic through two of them is ill-defined
            val x = 0.5 * cos(i * PI / 6.0)
            val y = 0.5 * sin(i * PI / 6.0)
            drawGeodesic(canvas, page, GeodesicType.LINE, x, y, -x, -y, a, stroke)
        }
    }

    private fun drawObjects(canvas: ExportCanvas, page: PageGeometry, manager: GeometricObjectManager, a: Pair<Double, Double>) {
        // Pass 1: Regions
        for (obj in manager.allObjects()) {
            if (obj !is Region || !obj.isDefined) continue
            val meta = manager.getMetadata(obj.id) ?: continue
            if (!isExportable(meta) || obj.vertices.size < 3) continue
            val vertices = obj.vertices.map { (x, y) -> view(a, x, y) }
            val segments = regionSegments(vertices, page)
            val (sx, sy) = vertices[0]
            canvas.path(page.x(sx), page.y(sy), segments, closed = true, fill = Fill(color(meta), 0.3), stroke = null)
        }

        // Pass 2: Angles
        for (obj in manager.allObjects()) {
            if (obj !is Angle || !obj.isDefined) continue
            val meta = manager.getMetadata(obj.id) ?: continue
            if (!isExportable(meta)) continue
            val c = color(meta)
            // Model-space angle = screen y-up angle (the y-flips cancel)
            // The view turns directions at the vertex but keeps the angle's size
            val (vx, vy) = view(a, obj.vertexX, obj.vertexY)
            val rotation = HyperbolicUtils.mobiusRotationAt(obj.vertexX, obj.vertexY, a.first, a.second)
            canvas.sector(
                page.x(vx), page.y(vy), StyleUtils.angleArcRadius(meta.size),
                obj.startAngleRadians + rotation, obj.sweepAngleRadians,
                Fill(c, 0.3), Stroke(c, 1.0, opacity = 0.7, svgWidth = "1")
            )
        }

        // Pass 3: Geodesics and Circles
        for (obj in manager.allObjects()) {
            val meta = manager.getMetadata(obj.id) ?: continue
            if (!isExportable(meta) || !obj.isDefined) continue
            val stroke = Stroke(
                color(meta), StyleUtils.strokeThickness(meta.strokeThickness),
                dash = if (meta.strokeStyle == "dashed") DASH else null
            )
            if (obj is GeodesicLike) {
                drawGeodesic(canvas, page, obj.geodesicType, obj.x1, obj.y1, obj.x2, obj.y2, a, stroke)
            } else if (obj is Circle) {
                val (cx, cy) = view(a, obj.centerX, obj.centerY)
                HyperbolicUtils.euclideanCircle(cx, cy, obj.hyperbolicRadius)?.let { (ex, ey, er) ->
                    canvas.strokeCircle(page.x(ex), page.y(ey), er * page.diskRadius, stroke)
                }
            }
        }

        // Pass 4: Points
        for (obj in manager.allObjects()) {
            if (obj !is PointLike || !obj.isDefined) continue
            val meta = manager.getMetadata(obj.id) ?: continue
            if (!isExportable(meta)) continue
            val (px, py) = view(a, obj.x, obj.y)
            canvas.fillCircle(page.x(px), page.y(py), StyleUtils.pointRadius(meta.size), color(meta))
        }

        // Pass 5: Labels
        for (obj in manager.allObjects()) {
            val meta = manager.getMetadata(obj.id) ?: continue
            if (!isExportable(meta) || !meta.labelVisible || meta.label == null) continue
            if (!obj.isDefined) continue
            val anchor = getObjectAnchor(obj, meta) ?: continue
            val (lx, ly) = view(a, anchor.first, anchor.second)
            canvas.text(
                page.x(lx) + meta.labelOffsetX,
                page.y(ly) + meta.labelOffsetY,
                meta.label!!, FONT_SIZE, LABEL
            )
        }
    }

    /** Draws the geodesic through two model points; the view is applied first, as on the canvas. */
    private fun drawGeodesic(
        canvas: ExportCanvas, page: PageGeometry, type: GeodesicType,
        mx1: Double, my1: Double, mx2: Double, my2: Double,
        a: Pair<Double, Double>, stroke: Stroke
    ) {
        val (x1, y1) = view(a, mx1, my1)
        val (x2, y2) = view(a, mx2, my2)
        if (hypot(x1 - x2, y1 - y2) < HyperbolicUtils.EPSILON) return
        val arc = HyperbolicUtils.geodesicArc(x1, y1, x2, y2)
        val ideals = HyperbolicUtils.idealPoints(x1, y1, x2, y2, arc)
        val (startX, startY, endX, endY) = when (type) {
            GeodesicType.LINE -> listOf(ideals.x1, ideals.y1, ideals.x2, ideals.y2)
            GeodesicType.RAY -> listOf(x1, y1, ideals.x2, ideals.y2)
            GeodesicType.SEGMENT -> listOf(x1, y1, x2, y2)
        }
        if (arc.isDiameter) {
            canvas.strokeLine(page.x(startX), page.y(startY), page.x(endX), page.y(endY), stroke)
        } else {
            val seg = arcSegment(page, startX, startY, endX, endY, arc.centerX, arc.centerY, arc.radius)
            canvas.path(page.x(startX), page.y(startY), listOf(seg), closed = false, fill = null, stroke = stroke)
        }
    }

    private fun view(a: Pair<Double, Double>, x: Double, y: Double): Pair<Double, Double> =
        HyperbolicUtils.mobiusTransform(x, y, a.first, a.second)

    /** Edges between consecutive [vertices] (already in view coordinates), closing back to the first. */
    private fun regionSegments(vertices: List<Pair<Double, Double>>, page: PageGeometry): List<PathSegment> {
        val n = vertices.size
        return (0 until n).map { i ->
            val (cx, cy) = vertices[i]
            val (nx, ny) = vertices[(i + 1) % n]
            val arc = HyperbolicUtils.geodesicArc(cx, cy, nx, ny)
            if (arc.isDiameter) {
                PathSegment.LineTo(page.x(nx), page.y(ny))
            } else {
                arcSegment(page, cx, cy, nx, ny, arc.centerX, arc.centerY, arc.radius)
            }
        }
    }

    /**
     * Arc from (fromX, fromY) to (toX, toY) in view coordinates along the Euclidean circle
     * with the given center and radius, taking the shorter way around.
     */
    private fun arcSegment(
        page: PageGeometry,
        fromX: Double, fromY: Double, toX: Double, toY: Double,
        centerX: Double, centerY: Double, radius: Double
    ): PathSegment.ArcTo {
        val startAngle = atan2(fromY - centerY, fromX - centerX)
        val endAngle = atan2(toY - centerY, toX - centerX)
        var sweep = endAngle - startAngle
        while (sweep < -PI) sweep += 2 * PI
        while (sweep > PI) sweep -= 2 * PI
        return PathSegment.ArcTo(
            page.x(toX), page.y(toY),
            page.x(centerX), page.y(centerY), radius * page.diskRadius,
            startAngle, sweep
        )
    }

    private fun color(meta: ObjectMetadata): Rgb = Rgb.hex(StyleUtils.colorHex(meta.color))

    private fun isExportable(meta: ObjectMetadata): Boolean =
        meta.visible && !meta.isLocked
}
