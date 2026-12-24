package com.noctulix.coche

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.Sort
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.launch
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale

private val Forest = Color(0xFF386B55)
private val Palette = listOf(0xFF386B55, 0xFF5879A8, 0xFFB47B4D, 0xFF9270A8, 0xFFB96868, 0xFF4F9290)

class MainActivity : ComponentActivity() {
    private val dao by lazy { CocheDatabase.get(this).dao() }
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { CocheApp(dao) }
    }
}

@Composable
private fun CocheApp(dao: CocheDao) {
    val lists by dao.activeLists().collectAsStateWithLifecycle(emptyList())
    val archived by dao.archivedLists().collectAsStateWithLifecycle(emptyList())
    val tasks by dao.allTasks().collectAsStateWithLifecycle(emptyList())
    var dark by remember { mutableStateOf(false) }
    var selected by remember { mutableStateOf<Long?>(null) }
    var tab by remember { mutableStateOf("listes") }
    var query by remember { mutableStateOf("") }
    var filter by remember { mutableIntStateOf(0) }
    var listDialog by remember { mutableStateOf(false) }
    var taskDialog by remember { mutableStateOf(false) }
    var editingList by remember { mutableStateOf<Checklist?>(null) }
    var editingTask by remember { mutableStateOf<TaskItem?>(null) }
    var confirmDelete by remember { mutableStateOf<Checklist?>(null) }
    var confirmTaskDelete by remember { mutableStateOf<TaskItem?>(null) }
    val scope = rememberCoroutineScope()
    val current = lists.firstOrNull { it.id == selected }
    val colors = MaterialTheme.colorScheme

    BackHandler(selected != null || tab != "listes") {
        if (selected != null) selected = null else tab = "listes"
    }

    MaterialTheme(colorScheme = if (dark) darkColorScheme(primary = Color(0xFF9BC8AD), secondary = Color(0xFFB8CDBD)) else lightColorScheme(primary = Forest, secondary = Color(0xFF64836F))) {
        Scaffold(
            containerColor = MaterialTheme.colorScheme.background,
            topBar = {
                CenterAlignedTopAppBar(
                    title = { Text("coche.", fontWeight = FontWeight.Bold) },
                    navigationIcon = {
                        if (selected != null) IconButton(onClick = { selected = null }) { Icon(Icons.AutoMirrored.Filled.ArrowBack, "Retour") }
                    },
                    actions = {
                        IconButton(onClick = { dark = !dark }) { Icon(if (dark) Icons.Default.LightMode else Icons.Default.DarkMode, "Changer le thème") }
                    }
                )
            },
            bottomBar = {
                NavigationBar {
                    NavigationBarItem(selected = tab == "listes" && selected == null, onClick = { selected = null; tab = "listes" }, icon = { Icon(Icons.Default.Checklist, null) }, label = { Text("Listes") })
                    NavigationBarItem(selected = tab == "recherche", onClick = { selected = null; tab = "recherche" }, icon = { Icon(Icons.Default.Search, null) }, label = { Text("Recherche") })
                    NavigationBarItem(selected = tab == "archives", onClick = { selected = null; tab = "archives" }, icon = { Icon(Icons.Default.Archive, null) }, label = { Text("Archives") })
                    NavigationBarItem(selected = tab == "stats", onClick = { selected = null; tab = "stats" }, icon = { Icon(Icons.Default.Insights, null) }, label = { Text("Bilan") })
                }
            },
            floatingActionButton = {
                if (selected != null) FloatingActionButton(onClick = { editingTask = null; taskDialog = true }) { Icon(Icons.Default.Add, "Ajouter une tâche") }
                else if (tab == "listes") FloatingActionButton(onClick = { editingList = null; listDialog = true }) { Icon(Icons.Default.Add, "Créer une liste") }
            }
        ) { padding ->
            when {
                current != null -> ListDetail(current, tasks.filter { it.listId == current.id }, filter,
                    onEditList = { editingList = current; listDialog = true },
                    onArchiveList = { scope.launch { dao.updateList(current.copy(archived = true)) }; selected = null },
                    onDeleteList = { confirmDelete = current },
                    onFilter = { filter = it }, onToggle = { item -> scope.launch { dao.updateTask(item.copy(done = !item.done, completedAt = if (!item.done) System.currentTimeMillis() else 0)) } },
                    onEdit = { editingTask = it; taskDialog = true },
                    onMove = { item, delta ->
                        val siblings = tasks.filter { it.listId == current.id }.sortedBy { it.position }
                        val index = siblings.indexOfFirst { it.id == item.id }
                        val other = siblings.getOrNull(index + delta)
                        if (other != null) scope.launch {
                            dao.updateTask(item.copy(position = other.position))
                            dao.updateTask(other.copy(position = item.position))
                        }
                    },
                    modifier = Modifier.padding(padding)
                )
                selected != null -> LaunchedEffect(selected) { selected = null }
                tab == "recherche" -> SearchScreen(query, { query = it }, tasks, lists, onToggle = { item -> scope.launch { dao.updateTask(item.copy(done = !item.done, completedAt = if (!item.done) System.currentTimeMillis() else 0)) } }, modifier = Modifier.padding(padding))
                tab == "archives" -> ArchiveScreen(archived, onRestore = { scope.launch { dao.updateList(it.copy(archived = false)) } }, onDelete = { confirmDelete = it }, modifier = Modifier.padding(padding))
                tab == "stats" -> StatsScreen(tasks, lists, modifier = Modifier.padding(padding))
                else -> HomeScreen(lists, tasks, onOpen = { selected = it.id }, onAdd = { editingList = null; listDialog = true }, modifier = Modifier.padding(padding))
            }
        }
    }

    if (listDialog) ListEditor(editingList, onDismiss = { listDialog = false }, onSave = { name, desc, color ->
        scope.launch { if (editingList == null) dao.insertList(Checklist(name = name, description = desc, color = color)) else dao.updateList(editingList!!.copy(name = name, description = desc, color = color)) }
        listDialog = false
    })
    if (taskDialog && current != null) TaskEditor(editingTask, onDismiss = { taskDialog = false }, onSave = { title, note, date, priority ->
        scope.launch {
            if (editingTask == null) dao.insertTask(TaskItem(listId = current.id, title = title, note = note, dueDate = date, priority = priority, position = tasks.count { it.listId == current.id }))
            else dao.updateTask(editingTask!!.copy(title = title, note = note, dueDate = date, priority = priority))
        }
        taskDialog = false
    }, onDelete = if (editingTask != null) ({ confirmTaskDelete = editingTask; taskDialog = false }) else null)
    confirmTaskDelete?.let { target ->
        AlertDialog(onDismissRequest = { confirmTaskDelete = null }, title = { Text("Supprimer cette tâche ?") },
            text = { Text("« ${target.title} » sera supprimée définitivement.") },
            confirmButton = { TextButton(onClick = { scope.launch { dao.deleteTask(target) }; confirmTaskDelete = null }) { Text("Supprimer") } },
            dismissButton = { TextButton(onClick = { confirmTaskDelete = null }) { Text("Annuler") } })
    }
    confirmDelete?.let { target ->
        AlertDialog(onDismissRequest = { confirmDelete = null }, title = { Text("Supprimer cette liste ?") }, text = { Text("Toutes les tâches de « ${target.name} » seront également supprimées.") },
            confirmButton = { TextButton(onClick = { scope.launch { dao.deleteList(target) }; confirmDelete = null }) { Text("Supprimer") } },
            dismissButton = { TextButton(onClick = { confirmDelete = null }) { Text("Annuler") } })
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun HomeScreen(lists: List<Checklist>, tasks: List<TaskItem>, onOpen: (Checklist) -> Unit, onAdd: () -> Unit, modifier: Modifier = Modifier) {
    val done = tasks.count { it.done }
    Column(modifier.fillMaxSize().padding(horizontal = 20.dp)) {
        Spacer(Modifier.height(18.dp))
        Text("ORGANISE TON QUOTIDIEN", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary)
        Text("Tes listes,\nen toute clarté.", style = MaterialTheme.typography.headlineLarge, fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(18.dp))
        Card(shape = RoundedCornerShape(22.dp), colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.secondaryContainer), modifier = Modifier.fillMaxWidth()) {
            Column(Modifier.padding(20.dp)) {
                Text("Ta progression", style = MaterialTheme.typography.titleMedium)
                Text("$done / ${tasks.size} tâches terminées", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.SemiBold)
                Spacer(Modifier.height(12.dp))
                LinearProgressIndicator(progress = { if (tasks.isEmpty()) 0f else done.toFloat() / tasks.size }, modifier = Modifier.fillMaxWidth().height(8.dp).clip(CircleShape))
            }
        }
        Row(Modifier.fillMaxWidth().padding(top = 26.dp, bottom = 12.dp), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Text("Mes listes", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
            TextButton(onClick = onAdd) { Icon(Icons.Default.Add, null); Text("Nouvelle") }
        }
        if (lists.isEmpty()) EmptyState("Tout commence ici", "Crée ta première liste pour organiser tes tâches.", Icons.Default.CheckCircleOutline)
        else LazyColumn(verticalArrangement = Arrangement.spacedBy(12.dp), contentPadding = PaddingValues(bottom = 24.dp)) {
            items(lists, key = { it.id }) { list ->
                val own = tasks.filter { it.listId == list.id }
                val completed = own.count { it.done }
                Card(onClick = { onOpen(list) }, shape = RoundedCornerShape(18.dp), modifier = Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(17.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Box(Modifier.size(10.dp).clip(CircleShape).background(Color(list.color)))
                            Spacer(Modifier.width(10.dp))
                            Text(list.name, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text("$completed / ${own.size}", color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.labelMedium)
                        }
                        if (list.description.isNotBlank()) Text(list.description, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(top = 7.dp))
                        Spacer(Modifier.height(12.dp))
                        LinearProgressIndicator(progress = { if (own.isEmpty()) 0f else completed.toFloat() / own.size }, modifier = Modifier.fillMaxWidth().height(5.dp).clip(CircleShape))
                    }
                }
            }
        }
    }
}

@Composable
private fun ListDetail(list: Checklist, tasks: List<TaskItem>, filter: Int, onEditList: () -> Unit, onArchiveList: () -> Unit, onDeleteList: () -> Unit, onFilter: (Int) -> Unit, onToggle: (TaskItem) -> Unit, onEdit: (TaskItem) -> Unit, onMove: (TaskItem, Int) -> Unit, modifier: Modifier = Modifier) {
    val visible = tasks.filter { when (filter) { 1 -> !it.done; 2 -> it.done; else -> true } }
    Column(modifier.fillMaxSize().padding(horizontal = 20.dp)) {
        Spacer(Modifier.height(12.dp))
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text("MA LISTE", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary)
                Text(list.name, style = MaterialTheme.typography.headlineLarge, fontWeight = FontWeight.Bold)
            }
            IconButton(onClick = onEditList) { Icon(Icons.Default.Edit, "Modifier la liste") }
            IconButton(onClick = onArchiveList) { Icon(Icons.Default.Archive, "Archiver la liste") }
            IconButton(onClick = onDeleteList) { Icon(Icons.Default.DeleteOutline, "Supprimer la liste") }
        }
        if (list.description.isNotBlank()) Text(list.description, color = MaterialTheme.colorScheme.onSurfaceVariant)
        val done = tasks.count { it.done }
        Text("$done tâche(s) terminée(s) sur ${tasks.size}", style = MaterialTheme.typography.bodyMedium, modifier = Modifier.padding(top = 8.dp))
        LinearProgressIndicator(progress = { if (tasks.isEmpty()) 0f else done.toFloat() / tasks.size }, modifier = Modifier.fillMaxWidth().padding(top = 12.dp).height(7.dp).clip(CircleShape))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(vertical = 14.dp)) {
            listOf("Toutes", "À faire", "Terminées").forEachIndexed { index, label ->
                FilterChip(selected = filter == index, onClick = { onFilter(index) }, label = { Text(label) })
            }
        }
        if (visible.isEmpty()) EmptyState(if (filter == 2) "Rien de terminé" else "Aucune tâche", "Ajoute une tâche avec le bouton + pour commencer.", Icons.Default.TaskAlt)
        else LazyColumn(verticalArrangement = Arrangement.spacedBy(9.dp), contentPadding = PaddingValues(bottom = 90.dp)) {
            items(visible, key = { it.id }) { task ->
                Card(shape = RoundedCornerShape(16.dp), modifier = Modifier.fillMaxWidth()) {
                    Row(Modifier.padding(horizontal = 12.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                        Checkbox(checked = task.done, onCheckedChange = { onToggle(task) })
                        Column(Modifier.weight(1f).clickable { onEdit(task) }) {
                            Text(task.title, fontWeight = FontWeight.Medium, color = if (task.done) MaterialTheme.colorScheme.onSurfaceVariant else MaterialTheme.colorScheme.onSurface)
                            if (task.note.isNotBlank()) Text(task.note, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 2)
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                if (task.priority == 2) Text("Prioritaire", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.error)
                                if (task.dueDate.isNotBlank()) Text(task.dueDate, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                        }
                        IconButton(onClick = { onMove(task, -1) }) { Icon(Icons.Default.KeyboardArrowUp, "Monter") }
                        IconButton(onClick = { onMove(task, 1) }) { Icon(Icons.Default.KeyboardArrowDown, "Descendre") }
                        IconButton(onClick = { onEdit(task) }) { Icon(Icons.Default.Edit, "Modifier") }
                    }
                }
            }
        }
    }
}

@Composable
private fun SearchScreen(query: String, onQuery: (String) -> Unit, tasks: List<TaskItem>, lists: List<Checklist>, onToggle: (TaskItem) -> Unit, modifier: Modifier = Modifier) {
    val filtered = tasks.filter { task -> task.title.contains(query, true) || task.note.contains(query, true) || lists.firstOrNull { it.id == task.listId }?.name?.contains(query, true) == true }
    Column(modifier.fillMaxSize().padding(horizontal = 20.dp)) {
        Spacer(Modifier.height(16.dp))
        Text("RECHERCHE", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary)
        Text("Retrouver une tâche", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
        OutlinedTextField(query, onQuery, modifier = Modifier.fillMaxWidth().padding(vertical = 16.dp), placeholder = { Text("Un mot, une tâche…") }, leadingIcon = { Icon(Icons.Default.Search, null) }, singleLine = true)
        if (filtered.isEmpty()) EmptyState("Aucun résultat", "Essaie un autre terme de recherche.", Icons.Default.Search)
        else LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            items(filtered, key = { it.id }) { task ->
                ListItem(headlineContent = { Text(task.title) }, supportingContent = { Text(lists.firstOrNull { it.id == task.listId }?.name ?: "") }, leadingContent = { Checkbox(task.done, { onToggle(task) }) })
            }
        }
    }
}

@Composable
private fun ArchiveScreen(lists: List<Checklist>, onRestore: (Checklist) -> Unit, onDelete: (Checklist) -> Unit, modifier: Modifier = Modifier) {
    Column(modifier.fillMaxSize().padding(horizontal = 20.dp)) {
        Spacer(Modifier.height(18.dp))
        Text("À CONSERVER", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary)
        Text("Archives", style = MaterialTheme.typography.headlineLarge, fontWeight = FontWeight.Bold)
        if (lists.isEmpty()) EmptyState("Aucune archive", "Les listes archivées apparaîtront ici.", Icons.Default.Archive)
        else LazyColumn {
            items(lists, key = { it.id }) { list ->
                ListItem(headlineContent = { Text(list.name) }, supportingContent = { Text(list.description) },
                    trailingContent = { Row { IconButton(onClick = { onRestore(list) }) { Icon(Icons.Default.Unarchive, "Restaurer") }; IconButton(onClick = { onDelete(list) }) { Icon(Icons.Default.DeleteOutline, "Supprimer") } } })
            }
        }
    }
}

@Composable
private fun StatsScreen(tasks: List<TaskItem>, lists: List<Checklist>, modifier: Modifier = Modifier) {
    val done = tasks.count { it.done }
    Column(modifier.fillMaxSize().padding(20.dp)) {
        Text("EN UN COUP D’ŒIL", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary)
        Text("Ton bilan", style = MaterialTheme.typography.headlineLarge, fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(18.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            StatCard("Terminées", done.toString(), Modifier.weight(1f))
            StatCard("Restantes", (tasks.size - done).toString(), Modifier.weight(1f))
        }
        Spacer(Modifier.height(12.dp))
        StatCard("Listes actives", lists.size.toString(), Modifier.fillMaxWidth())
        Spacer(Modifier.height(12.dp))
        StatCard("Taux d’avancement", if (tasks.isEmpty()) "0 %" else "${done * 100 / tasks.size} %", Modifier.fillMaxWidth())
    }
}

@Composable
private fun StatCard(label: String, value: String, modifier: Modifier = Modifier) {
    Card(modifier, shape = RoundedCornerShape(18.dp)) {
        Column(Modifier.padding(18.dp)) { Text(label, color = MaterialTheme.colorScheme.onSurfaceVariant); Text(value, style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold) }
    }
}

@Composable
private fun EmptyState(title: String, message: String, icon: androidx.compose.ui.graphics.vector.ImageVector) {
    Column(Modifier.fillMaxWidth().padding(vertical = 36.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Icon(icon, null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(36.dp))
        Spacer(Modifier.height(12.dp))
        Text(title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
        Text(message, color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodyMedium)
    }
}

@Composable
private fun ListEditor(existing: Checklist?, onDismiss: () -> Unit, onSave: (String, String, Int) -> Unit) {
    var name by remember { mutableStateOf(existing?.name ?: "") }
    var description by remember { mutableStateOf(existing?.description ?: "") }
    var color by remember { mutableIntStateOf(existing?.color ?: Palette.first()) }
    AlertDialog(onDismissRequest = onDismiss, title = { Text(if (existing == null) "Nouvelle liste" else "Modifier la liste") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedTextField(name, { name = it }, label = { Text("Nom") }, singleLine = true)
                OutlinedTextField(description, { description = it }, label = { Text("Description (facultative)") })
                Text("Couleur", style = MaterialTheme.typography.labelLarge)
                Row(horizontalArrangement = Arrangement.spacedBy(9.dp)) {
                    Palette.forEach { value -> Box(Modifier.size(30.dp).clip(CircleShape).background(Color(value)).clickable { color = value }, contentAlignment = Alignment.Center) { if (color == value) Icon(Icons.Default.Check, null, tint = Color.White) } }
                }
            }
        },
        confirmButton = { TextButton(enabled = name.isNotBlank(), onClick = { onSave(name.trim(), description.trim(), color) }) { Text("Enregistrer") } },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Annuler") } })
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun TaskEditor(existing: TaskItem?, onDismiss: () -> Unit, onSave: (String, String, String, Int) -> Unit, onDelete: (() -> Unit)?) {
    var title by remember { mutableStateOf(existing?.title ?: "") }
    var note by remember { mutableStateOf(existing?.note ?: "") }
    var due by remember { mutableStateOf(existing?.dueDate ?: "") }
    var priority by remember { mutableIntStateOf(existing?.priority ?: 1) }
    AlertDialog(onDismissRequest = onDismiss, title = { Text(if (existing == null) "Nouvelle tâche" else "Modifier la tâche") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(title, { title = it }, label = { Text("Tâche") }, singleLine = true)
                OutlinedTextField(note, { note = it }, label = { Text("Note (facultative)") })
                OutlinedTextField(due, { due = it }, label = { Text("Échéance (AAAA-MM-JJ)") }, singleLine = true, placeholder = { Text("2026-12-31") })
                Text("Priorité", style = MaterialTheme.typography.labelLarge)
                SingleChoiceSegmentedButtonRow {
                    listOf("Basse", "Normale", "Haute").forEachIndexed { index, label ->
                        SegmentedButton(selected = priority == index, onClick = { priority = index }, shape = SegmentedButtonDefaults.itemShape(index, 3)) { Text(label) }
                    }
                }
                if (onDelete != null) TextButton(onClick = onDelete) { Icon(Icons.Default.DeleteOutline, null); Text("Supprimer la tâche") }
            }
        },
        confirmButton = { TextButton(enabled = title.isNotBlank(), onClick = { onSave(title.trim(), note.trim(), due.trim(), priority) }) { Text("Enregistrer") } },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Annuler") } })
}
