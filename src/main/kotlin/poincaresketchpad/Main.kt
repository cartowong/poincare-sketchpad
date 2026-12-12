package poincaresketchpad

import javafx.application.Application
import poincaresketchpad.export.HeadlessExportApp
import poincaresketchpad.ui.SketchpadApp

const val APP_NAME = "PoincareSketchpad"
const val APP_VERSION = "1.10.0"

fun main(args: Array<String>) {
    if (args.isNotEmpty() && args[0] == "--export") {
        HeadlessExportApp.run(args.drop(1).toTypedArray())
    } else {
        Application.launch(SketchpadApp::class.java)
    }
}
