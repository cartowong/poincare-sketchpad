package poincaresketchpad.geometry

import kotlinx.serialization.json.*
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.MethodSource
import poincaresketchpad.model.GeometricObjectManager
import poincaresketchpad.persistence.DiagramSerializer
import java.io.File
import kotlin.math.abs

/**
 * Writes/compares the computed geometry of every fixture in `poincare-sketchpad-js/fixtures/`
 * against `fixtures/golden/<name>.json`. The JS library's parity test reads the same files.
 * Numbers are compared with a tolerance; NaN is stored as null.
 *
 * Regenerate after an intentional geometry or fixture change with:
 *
 *     ./gradlew test --tests '*JsGoldenTest*' -PupdateGoldens
 */
class JsGoldenTest {

    companion object {
        private val fixtureDir = File("poincare-sketchpad-js/fixtures")
        private val goldenDir = File(fixtureDir, "golden")
        private val updateGoldens = System.getProperty("updateGoldens") == "true"
        private const val TOLERANCE = 1e-9
        private val pretty = Json { prettyPrint = true }

        @JvmStatic
        fun fixtures(): List<String> =
            fixtureDir.listFiles { f -> f.extension == "json" }!!.map { it.name }.sorted()
    }

    private fun num(v: Double): JsonElement = if (v.isNaN()) JsonNull else JsonPrimitive(v)

    private fun fields(obj: GeometricObject): Pair<String, Map<String, JsonElement>> = when (obj) {
        is PointLike -> "point" to mapOf("x" to num(obj.x), "y" to num(obj.y))
        is GeodesicLike -> "geodesic" to mapOf(
            "x1" to num(obj.x1), "y1" to num(obj.y1), "x2" to num(obj.x2), "y2" to num(obj.y2),
            "cx" to num(obj.arcCenterX), "cy" to num(obj.arcCenterY), "r" to num(obj.arcRadius),
            "isDiameter" to JsonPrimitive(obj.isDiameter),
            "ix1" to num(obj.idealX1), "iy1" to num(obj.idealY1), "ix2" to num(obj.idealX2), "iy2" to num(obj.idealY2)
        )
        is Circle -> "circle" to mapOf(
            "cx" to num(obj.euclideanCenterX), "cy" to num(obj.euclideanCenterY), "r" to num(obj.euclideanRadius)
        )
        is Angle -> "angle" to mapOf(
            "vx" to num(obj.vertexX), "vy" to num(obj.vertexY),
            "start" to num(obj.startAngleRadians), "sweep" to num(obj.sweepAngleRadians)
        )
        is Region -> "region" to mapOf(
            "points" to JsonArray(obj.vertices.map { JsonArray(listOf(num(it.first), num(it.second))) })
        )
        else -> error("Unhandled object type ${obj::class}")
    }

    private fun compute(name: String): JsonObject {
        val manager = GeometricObjectManager()
        DiagramSerializer.deserialize(File(fixtureDir, name).readText(), manager)
        val objects = manager.allObjects().map { obj ->
            val (kind, data) = fields(obj)
            buildJsonObject {
                put("id", obj.id)
                put("type", obj::class.simpleName!!)
                put("kind", kind)
                put("defined", obj.isDefined)
                // An undefined object keeps stale values in the app; they carry no meaning.
                if (obj.isDefined) data.forEach { (k, v) -> put(k, v) }
            }
        }
        return buildJsonObject { put("objects", JsonArray(objects)) }
    }

    private fun assertClose(expected: JsonElement, actual: JsonElement, where: String) {
        when {
            expected is JsonNull || actual is JsonNull -> assertEquals(expected, actual, where)
            expected is JsonArray -> {
                val a = actual as JsonArray
                assertEquals(expected.size, a.size, "$where length")
                expected.indices.forEach { assertClose(expected[it], a[it], "$where[$it]") }
            }
            expected is JsonObject -> {
                val a = actual as JsonObject
                assertEquals(expected.keys, a.keys, "$where keys")
                expected.forEach { (k, v) -> assertClose(v, a[k]!!, "$where.$k") }
            }
            expected is JsonPrimitive && !expected.isString && expected.booleanOrNull == null -> {
                val e = expected.double
                val a = (actual as JsonPrimitive).double
                assertTrue(abs(e - a) <= TOLERANCE, "$where: expected $e but was $a")
            }
            else -> assertEquals(expected, actual, where)
        }
    }

    @ParameterizedTest
    @MethodSource("fixtures")
    fun `fixture geometry matches golden`(name: String) {
        val actual = compute(name)
        val golden = File(goldenDir, name)
        if (updateGoldens) {
            goldenDir.mkdirs()
            golden.writeText(pretty.encodeToString(JsonObject.serializer(), actual) + "\n")
            return
        }
        if (!golden.exists()) throw AssertionError("Missing golden ${golden.path}; run with -PupdateGoldens")
        assertClose(Json.parseToJsonElement(golden.readText()), actual, name)
    }
}
