# hamster-import

Import Clockify CSV exports into Hamster SQLite database.

## Installation

```bash
npm install
npm run build
```

## Usage

```bash
hamster-import -d /path/to/hamster.db -f clockify-export.csv

# Dry run (validate without importing)
hamster-import -d /path/to/hamster.db -f clockify-export.csv --dry-run

# Verbose output
hamster-import -d /path/to/hamster.db -f clockify-export.csv --verbose
```

## CLI Options

| Option | Description |
|--------|-------------|
| `-d, --database <path>` | Path to Hamster SQLite database file (required) |
| `-f, --file <path>` | Path to Clockify CSV export file (required) |
| `-n, --dry-run` | Parse and validate CSV without importing data |
| `-v, --verbose` | Enable verbose output |

## Field Mapping

| Clockify              | Hamster            | Notes                                             |
|-----------------------|--------------------|---------------------------------------------------|
| Project               | category.name      | Created if not exists                             |
| Description           | facts.description  |                                                   |
| Task                  | activity.name      | If empty, use Project name; Created if not exists |
| Start Date/Start Time | facts.start_time   | Combined to datetime                              |
| End Date/End time     | facts.end_time     | Combined to datetime                              |
| Tags                  | fact_tags via tags | Parsed from comma-separated values                |

**Special Case**: If Clockify entry has Project but no Task:

- Activity is created with Project name
- Category is set to "Unsorted"

## Database Location

Hamster database locations vary by installation:

- Linux: `~/.local/share/hamster-time-tracker/hamster.db` or `~/.var/app/org.gnome.Hamster/hamster/hamster.db`
- macOS: `~/Library/Application Support/hamster/hamster.db`

## Development

```bash
# Build TypeScript to JavaScript
npm run build

# Run tests
npm test

# Type check
npm run typecheck
```
