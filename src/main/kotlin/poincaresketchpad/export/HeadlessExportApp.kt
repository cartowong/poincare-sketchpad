package poincaresketchpad.export

import poincaresketchpad.model.GeometricObjectManager
import poincaresketchpad.persistence.DiagramSerializer
import javafx.application.Application
import javafx.application.Platform
import javafx.stage.Stage
import java.io.File

/**
 * Headless JavaFX application that loads a diagram and exports it in all
 * method/format combinations (6 files total), then exits.
 *
 * Usage: --export <diagram.json> [outputDir]
 */
class HeadlessExportApp : Application() {

    override fun start(stage: Stage) {
        try {
            val diagramPath = exportArgs[0]
            val outputDir = if (exportArgs.size > 1) exportArgs[1] else "exports"
            exportAll(File(diagramPath), File(outputDir))
        } catch (e: Exception) {
            System.err.println("Export failed: ${e.message}")
            e.printStackTrace()
        } finally {
            Platform.exit()
        }
    }

    companion object {
        private lateinit var exportArgs: Array<String>

        fun run(args: Array<String>) {
            exportArgs = args
            launch(HeadlessExportApp::class.java)
        }

        /** Exports the diagram in [diagramFile], with its saved view, in all method/format combinations. */
        internal fun exportAll(diagramFile: File, outDir: File) {
            require(diagramFile.exists()) { "Diagram file not found: ${diagramFile.path}" }

            outDir.mkdirs()

            val json = diagramFile.readText()
            val manager = GeometricObjectManager()
            val viewportA = DiagramSerializer.deserialize(json, manager)

            val baseName = diagramFile.nameWithoutExtension

            // Canvas: 700px diameter
            for (format in ExportFormat.entries) {
                val settings = ExportSettings(
                    method = ExportMethod.CANVAS,
                    format = format,
                    width = 700,
                    height = 700,
                    scale = 1.0,
                    transparentBackground = false,
                    includeGrid = false,
                    viewportA = viewportA
                )
                val ext = format.name.lowercase()
                val file = File(outDir, "${baseName}_canvas.$ext")
                val warnings = ExportRenderer.export(settings, manager, file)
                println("Exported: ${file.path}")
                warnings.forEach { println("Warning: $it") }
            }

            // Custom: 1920px diameter
            for (format in ExportFormat.entries) {
                val settings = ExportSettings(
                    method = ExportMethod.CUSTOM,
                    format = format,
                    width = 1920,
                    height = 1920,
                    scale = 1.0,
                    transparentBackground = false,
                    includeGrid = false,
                    viewportA = viewportA
                )
                val ext = format.name.lowercase()
                val file = File(outDir, "${baseName}_custom.$ext")
                val warnings = ExportRenderer.export(settings, manager, file)
                println("Exported: ${file.path}")
                warnings.forEach { println("Warning: $it") }
            }

            println("Done. 6 files written to ${outDir.path}")
        }
    }
}
