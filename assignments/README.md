# Assignments (JSON)

Each file in this folder is one assignment/test. Admins can add or edit files; the app loads published assignments from here (and mirrors metadata in the database when Supabase is configured).

## Document shape

See `_schema.example.json` for all supported question types.

| `type` | Description | UI |
| --- | --- | --- |
| `single_choice` | One correct option | Radio buttons |
| `multiple_choice` | Several correct options | Checkboxes |
| `short_text` | Short written answer | Text input |
| `essay` | Long explanation | Textarea |

## Fields

- `id` — unique slug (filename without `.json` recommended)
- `title`, `description`, `durationMinutes`
- `sections[]` — `{ id, title, description? }`
- `questions[]` — each question references `sectionId` and includes type-specific grading fields

After adding a file, register it in the app (admin UI) or run SQL seed so students can see it.