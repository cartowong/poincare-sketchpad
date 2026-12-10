package poincaresketchpad.export

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.util.Locale

class ExportNumberFormatTest {

    @Test
    fun `svg numbers use a decimal point in every locale`() {
        val saved = Locale.getDefault()
        try {
            Locale.setDefault(Locale.GERMANY)
            assertEquals("1.50", fmt(1.5))
        } finally {
            Locale.setDefault(saved)
        }
    }
}
