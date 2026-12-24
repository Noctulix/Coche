package com.noctulix.coche

import android.content.Context
import androidx.room.*
import kotlinx.coroutines.flow.Flow

@Entity(tableName = "checklists")
data class Checklist(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val name: String,
    val description: String = "",
    val color: Int = 0,
    val archived: Boolean = false,
    val createdAt: Long = System.currentTimeMillis()
)

@Entity(
    tableName = "tasks",
    foreignKeys = [ForeignKey(entity = Checklist::class, parentColumns = ["id"], childColumns = ["listId"], onDelete = ForeignKey.CASCADE)],
    indices = [Index("listId")]
)
data class TaskItem(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val listId: Long,
    val title: String,
    val note: String = "",
    val dueDate: String = "",
    val priority: Int = 1,
    val done: Boolean = false,
    val position: Int = 0,
    val createdAt: Long = System.currentTimeMillis(),
    val completedAt: Long = 0
)

@Dao
interface CocheDao {
    @Query("SELECT * FROM checklists WHERE archived = 0 ORDER BY createdAt DESC")
    fun activeLists(): Flow<List<Checklist>>

    @Query("SELECT * FROM checklists WHERE archived = 1 ORDER BY createdAt DESC")
    fun archivedLists(): Flow<List<Checklist>>

    @Query("SELECT * FROM tasks ORDER BY position ASC, createdAt ASC")
    fun allTasks(): Flow<List<TaskItem>>

    @Query("SELECT * FROM tasks WHERE listId = :listId ORDER BY position ASC, createdAt ASC")
    fun tasksFor(listId: Long): Flow<List<TaskItem>>

    @Insert
    suspend fun insertList(list: Checklist): Long

    @Update
    suspend fun updateList(list: Checklist)

    @Delete
    suspend fun deleteList(list: Checklist)

    @Insert
    suspend fun insertTask(task: TaskItem): Long

    @Update
    suspend fun updateTask(task: TaskItem)

    @Delete
    suspend fun deleteTask(task: TaskItem)

    @Query("SELECT COUNT(*) FROM tasks WHERE done = 1")
    suspend fun completedCount(): Int

    @Query("SELECT COUNT(*) FROM tasks")
    suspend fun totalCount(): Int
}

@Database(entities = [Checklist::class, TaskItem::class], version = 1, exportSchema = false)
abstract class CocheDatabase : RoomDatabase() {
    abstract fun dao(): CocheDao

    companion object {
        @Volatile private var INSTANCE: CocheDatabase? = null
        fun get(context: Context): CocheDatabase = INSTANCE ?: synchronized(this) {
            INSTANCE ?: Room.databaseBuilder(context.applicationContext, CocheDatabase::class.java, "coche.db")
                .build().also { INSTANCE = it }
        }
    }
}
