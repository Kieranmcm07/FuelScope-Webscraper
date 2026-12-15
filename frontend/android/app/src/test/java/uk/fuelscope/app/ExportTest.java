package uk.fuelscope.app;

import org.junit.Test;
import static org.junit.Assert.*;

public class ExportTest {
    @Test
    public void onlySupportedNonemptyPayloadsAreAccepted() {
        for (String kind : new String[]{"json", "csv", "png"}) {
            assertTrue(FuelScopeActions.validExport(kind, "data"));
            assertFalse(FuelScopeActions.validExport(kind, ""));
        }
        assertFalse(FuelScopeActions.validExport("../file", "data"));
        assertFalse(FuelScopeActions.validExport("csv", "x".repeat(6 * 1024 * 1024 + 1)));
    }
}
