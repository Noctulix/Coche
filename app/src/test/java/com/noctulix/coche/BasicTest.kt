package com.noctulix.coche

import org.junit.Assert.assertEquals
import org.junit.Test

class BasicTest {
    @Test fun progressIsZeroForAnEmptyList() {
        val total = 0
        val done = 0
        val progress = if (total == 0) 0 else done * 100 / total
        assertEquals(0, progress)
    }

    @Test fun progressUsesCompletedTasks() {
        val total = 4
        val done = 3
        assertEquals(75, done * 100 / total)
    }
}
